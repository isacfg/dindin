import { APIError } from "better-auth/api";

export function createAuthSecondaryStorage(db: D1Database) {
  return {
    async get(key: string) {
      return db.prepare("select value from auth_cache where key = ? and (expires_at is null or expires_at > unixepoch())")
        .bind(key).first<string>("value");
    },
    async set(key: string, value: string, ttl?: number) {
      const replayKey = key.startsWith("agent-auth:jti:");
      const { meta } = await db.prepare(
        `insert into auth_cache (key, value, expires_at) values (?, ?, unixepoch() + ?)
         on conflict(key) do update set value = excluded.value, expires_at = excluded.expires_at
         where ? = 0 or auth_cache.expires_at <= unixepoch()`,
      ).bind(key, value, ttl ?? null, Number(replayKey)).run();
      if (replayKey && meta.changes === 0) {
        throw new APIError("UNAUTHORIZED", { message: "Token de agente já utilizado." });
      }
    },
    async getAndDelete(key: string) {
      return db.prepare(
        "delete from auth_cache where key = ? and (expires_at is null or expires_at > unixepoch()) returning value",
      ).bind(key).first<string>("value");
    },
    async increment(key: string, ttl: number) {
      const value = await db.prepare(
        `insert into auth_cache (key, value, expires_at) values (?, '1', unixepoch() + ?)
         on conflict(key) do update set
           value = case when auth_cache.expires_at <= unixepoch() then '1' else cast(value as integer) + 1 end,
           expires_at = case when auth_cache.expires_at <= unixepoch() then excluded.expires_at else auth_cache.expires_at end
         returning value`,
      ).bind(key, ttl).first<string>("value");
      return Number(value);
    },
    async delete(key: string) {
      await db.prepare("delete from auth_cache where key = ?").bind(key).run();
    },
  };
}

export async function clearExpiredAuthCache(db: D1Database) {
  await db.prepare("delete from auth_cache where expires_at <= unixepoch()").run();
}
