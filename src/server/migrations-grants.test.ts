import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

function readAllMigrationsSql(): string {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  return files
    .map((file) => readFileSync(join(MIGRATIONS_DIR, file), "utf8"))
    .join("\n\n");
}

function extractPublicTables(sql: string): string[] {
  const regex =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z0-9_]+)/gi;
  const tables = new Set<string>();
  for (const match of sql.matchAll(regex)) {
    if (match[1]) {
      tables.add(match[1].toLowerCase());
    }
  }
  return [...tables].sort();
}

function extractGrantedPrivilegesForTable(
  sql: string,
  table: string,
  role: string,
): Set<string> {
  const privileges = new Set<string>();
  const stmtRegex =
    /grant\s+([^;]+?)\s+on\s+(?:table\s+)?([^;]+?)\s+to\s+([^;]+);/gi;
  for (const match of sql.matchAll(stmtRegex)) {
    const rawPrivs = (match[1] ?? "").toLowerCase();
    const rawTargets = (match[2] ?? "").toLowerCase();
    const rawRoles = (match[3] ?? "").toLowerCase();

    const roles = rawRoles.split(",").map((item) => item.trim());
    if (!roles.includes(role.toLowerCase())) {
      continue;
    }

    const targets = rawTargets.split(",").map((item) => item.trim());
    if (!targets.includes(`public.${table.toLowerCase()}`)) {
      continue;
    }

    for (const priv of rawPrivs.split(",").map((item) => item.trim())) {
      if (priv === "all" || priv === "all privileges") {
        privileges.add("select");
        privileges.add("insert");
        privileges.add("update");
        privileges.add("delete");
      } else {
        privileges.add(priv);
      }
    }
  }
  return privileges;
}

describe("Regressão · Grants explícitos nas migrações Supabase (RLS + Data API)", () => {
  it("concede DML explícito a authenticated e service_role em todas as tabelas public", () => {
    const sql = readAllMigrationsSql();
    const tables = extractPublicTables(sql);

    expect(tables.length).toBeGreaterThanOrEqual(11);

    for (const table of tables) {
      const serviceRolePrivs = extractGrantedPrivilegesForTable(
        sql,
        table,
        "service_role",
      );
      expect(
        [...serviceRolePrivs].sort(),
        `service_role deve possuir DML em public.${table}`,
      ).toEqual(
        expect.arrayContaining(["delete", "insert", "select", "update"]),
      );

      const authenticatedPrivs = extractGrantedPrivilegesForTable(
        sql,
        table,
        "authenticated",
      );
      if (table === "household_members") {
        // Inserção em household_members acontece apenas via RPCs security definer
        expect(
          [...authenticatedPrivs].sort(),
          "authenticated deve possuir select e delete em public.household_members",
        ).toEqual(expect.arrayContaining(["delete", "select"]));
      } else {
        expect(
          [...authenticatedPrivs].sort(),
          `authenticated deve possuir DML em public.${table}`,
        ).toEqual(
          expect.arrayContaining(["delete", "insert", "select", "update"]),
        );
      }
    }
  });

  it("revoga privilégios diretos do role anon em todas as tabelas public", () => {
    const sql = readAllMigrationsSql().toLowerCase();
    const tables = extractPublicTables(sql);

    for (const table of tables) {
      const revoked = new RegExp(
        `revoke\\s+all(?:\\s+privileges)?\\s+on\\s+(?:table\\s+)?[^;]*public\\.${table}\\b[^;]*from\\s+[^;]*\\banon\\b`,
        "i",
      );
      expect(
        revoked.test(sql),
        `anon não deve ter privilégios diretos em public.${table}`,
      ).toBe(true);
    }
  });
});
