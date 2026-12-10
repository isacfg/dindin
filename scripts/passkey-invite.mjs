import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const email = z.email().parse(process.argv[2]?.trim().toLowerCase());
const database = z.uuid().parse(process.env.DINDIN_D1_DATABASE_ID);
const origin = new URL(process.env.DINDIN_PUBLIC_URL);
if (origin.protocol !== "https:") throw new Error("Use a origem HTTPS do DinDin.");

const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
const literal = "'" + email.replaceAll("'", "''") + "'";
const sql = `insert into passkey_invites (token_hash, email, expires_at)
  values ('${hash}', ${literal}, unixepoch() + 1800)
  on conflict (email) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at`;
const cf = fileURLToPath(new URL("../node_modules/cf/bin/cf", import.meta.url));
const applied = spawnSync(process.execPath, [cf, "d1", "query", database, "--sql", sql], { encoding: "utf8" });
if (applied.error) throw applied.error;
if (applied.status !== 0) throw new Error(applied.stderr.trim() || "Não foi possível salvar o convite no D1.");

const url = new URL("/ativar-passkey", origin);
url.hash = new URLSearchParams({ convite: token }).toString();
console.log(url.href);
