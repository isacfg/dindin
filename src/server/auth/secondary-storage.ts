import { APIError } from "better-auth/api";
import type { Pool } from "pg";

export function createAuthSecondaryStorage(pool: Pool) {
  return {
    async get(key: string): Promise<string | null> {
      const result = await pool.query<{ value: string }>(
        "select value from dindin_auth.cache where key = $1 and (expires_at is null or expires_at > now())",
        [key],
      );
      return result.rows[0]?.value ?? null;
    },
    async set(key: string, value: string, ttl?: number) {
      const replayKey = key.startsWith("agent-auth:jti:");
      const result = await pool.query(
        `with expired as (
          delete from dindin_auth.cache where expires_at <= now() and key <> $1
        )
        insert into dindin_auth.cache (key, value, expires_at)
        values ($1, $2, now() + make_interval(secs => $3))
        on conflict (key) do update set value = excluded.value, expires_at = excluded.expires_at
        where not $4 or cache.expires_at <= now()`,
        [key, value, ttl ?? null, replayKey],
      );
      if (replayKey && result.rowCount === 0) {
        throw new APIError("UNAUTHORIZED", { message: "Token de agente já utilizado." });
      }
    },
    async getAndDelete(key: string) {
      const result = await pool.query<{ value: string }>(
        "delete from dindin_auth.cache where key = $1 and (expires_at is null or expires_at > now()) returning value",
        [key],
      );
      return result.rows[0]?.value ?? null;
    },
    async increment(key: string, ttl: number) {
      const result = await pool.query<{ value: string }>(
        `insert into dindin_auth.cache (key, value, expires_at)
         values ($1, '1', now() + make_interval(secs => $2))
         on conflict (key) do update
         set value = case when cache.expires_at <= now() then '1' else (cache.value::bigint + 1)::text end,
             expires_at = case when cache.expires_at <= now() then excluded.expires_at else cache.expires_at end
         returning value`,
        [key, ttl],
      );
      return Number(result.rows[0]?.value);
    },
    async delete(key: string) {
      await pool.query("delete from dindin_auth.cache where key = $1", [key]);
    },
  };
}
