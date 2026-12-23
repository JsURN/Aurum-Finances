// Política local da 04-B.3. Nenhum nome ou fragmento SQL vem do ambiente.
export const roles = {
  author: ["aurum_author", "aurum_author_ddl"],
  shadow: ["aurum_shadow", "aurum_shadow_ddl"],
  deploy: ["aurum_test", "aurum_test_deploy"],
  writer: ["aurum_test", "aurum_test_writer"],
  app: ["aurum_test", "aurum_test_app"],
  probe: ["aurum_test", "aurum_test_probe"],
};
export const managed = ["author", "shadow", "deploy", "writer"];
export const databases = ["aurum_author", "aurum_shadow", "aurum_test"];
const ddl = ["SELECT", "INSERT", "CREATE", "REFERENCES", "INDEX", "ALTER"];

export function ensure(condition) {
  if (!condition) throw new Error("Verificação de segurança do mysql-test recusada.");
}

export function checkEnvironment(env) {
  ensure([undefined, "test"].includes(env.NODE_ENV));
  for (const key of Object.keys(env)) {
    ensure(
      !/^(?:AURUM_|DOCKER_|COMPOSE_|MYSQL|MARIADB|PRISMA_|DB_|DATABASE|SHADOW_|DIRECT_URL|DEBUG$|NODE_OPTIONS|NODE_DEBUG|.*DATABASE_URL$)/i.test(
        key,
      ),
    );
  }
}

export function checkPasswords(passwords) {
  ensure(passwords.length >= 5 && passwords.every((p) => /^[a-f0-9]{64}$/.test(p)));
  ensure(new Set(passwords).size === passwords.length);
}

export function account(role) {
  const host = role === "probe" ? "127.0.0.1" : "%";
  return "`" + roles[role][1] + "`@`" + host + "`";
}

export function grant(role) {
  if (role === "writer") return null;
  const privileges = ["app", "probe"].includes(role)
    ? ["SELECT"]
    : role === "shadow"
      ? [...ddl, "DROP"]
      : ddl;
  const schema = roles[role][0].replace("_", "\\_");
  return "GRANT " + privileges.join(", ") + " ON `" + schema + "`.* TO " + account(role);
}

// Aplicação adiada até a revisão das sete tabelas na 04-B.4.
export function writerGrants(tables) {
  const expected = [
    "users",
    "financial_accounts",
    "credit_cards",
    "categories",
    "transactions",
    "commitments",
    "goals",
  ];
  ensure(tables.length === expected.length && expected.every((t) => tables.includes(t)));
  return expected.map(
    (t) =>
      "GRANT SELECT, INSERT, UPDATE, DELETE ON `aurum_test`.`" + t + "` TO " + account("writer"),
  );
}

export function checkGrants(role, grants) {
  const expected = ["GRANT USAGE ON *.* TO " + account(role), grant(role)].filter(Boolean);
  const normalize = (line) =>
    line.replace(/^GRANT ([A-Z, ]+) ON /, (_, list) => list.split(", ").sort().join(",") + " ON ");
  ensure(
    grants.length === expected.length &&
      expected.every((line) => grants.map(normalize).includes(normalize(line))),
  );
}

export function checkSpace(used, free) {
  ensure(Number.isInteger(used) && used > 0 && used + free === 524288 && free >= 131072);
}

export const sqlMode =
  "ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION";
export const settingsSql = `SELECT @@server_uuid, VERSION(), @@default_storage_engine, @@character_set_server,
  @@collation_server, @@session.time_zone, @@system_time_zone, TIMESTAMPDIFF(SECOND,UTC_TIMESTAMP(),NOW()),
  @@sql_mode, @@partial_revokes, CURRENT_ROLE(), DATABASE(), CURRENT_USER()`;

const serverId = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export function checkSession(values, uuid, role) {
  const [database, user] = roles[role];
  const expected = [
    uuid,
    "8.4.13",
    "InnoDB",
    "utf8mb4",
    "utf8mb4_0900_ai_ci",
    "SYSTEM",
    "UTC",
    "0",
    (role === "probe" ? "" : "IGNORE_SPACE,") + sqlMode,
    "0",
    "NONE",
    role === "writer" ? "null" : database,
    user + "@" + (role === "probe" ? "127.0.0.1" : "%"),
  ];
  ensure(serverId.test(uuid));
  ensure(values.length === expected.length && expected.every((v, i) => String(values[i]) === v));
}

export function publicUrl(role) {
  ensure(["author", "shadow", "deploy"].includes(role));
  const [database, user] = roles[role];
  return `mysql://${user}@127.0.0.1:3307/${database}`;
}

export function migrationSource(role, url, shadowDatabaseUrl) {
  ensure(url === publicUrl(role));
  if (role === "author") {
    ensure(shadowDatabaseUrl === publicUrl("shadow"));
    return { url, shadowDatabaseUrl };
  }
  ensure(shadowDatabaseUrl === undefined);
  return { url };
}

// A CLI recebe a URL pública. O motor nativo só recebe a URL privada por stdin.
export function readCommand(role, password, uuid, path) {
  ensure(["author", "shadow", "deploy"].includes(role) && serverId.test(uuid));
  ensure(
    /^[a-f0-9]{64}$/.test(password) && /^\/tmp\/aurum-[A-Za-z0-9]{6}\/mysql\.sock$/.test(path),
  );
  const [db, user] = roles[role];
  const url = `mysql://${user}:${password}@localhost/${db}?socket=${path}`;
  // O ramo de erro produz duas linhas para uma subconsulta escalar (1242).
  const script = `SELECT IF(DATABASE()='${db}' AND CURRENT_USER()='${user}@%' AND
      VERSION()='8.4.13' AND @@default_storage_engine='InnoDB' AND
      @@character_set_database='utf8mb4' AND @@collation_database='utf8mb4_0900_ai_ci' AND
      @@sql_mode='${sqlMode}' AND TIMESTAMPDIFF(SECOND,UTC_TIMESTAMP(),NOW())=0 AND
      CURRENT_ROLE()='NONE' AND @@partial_revokes=0 AND
      @@server_uuid='${uuid}' AND SUBSTRING_INDEX(USER(),'@',-1) IN ('localhost','127.0.0.1'),
      1,(SELECT 1 UNION ALL SELECT 2))`;
  const request = {
    jsonrpc: "2.0",
    id: 1,
    method: "dbExecute",
    params: { script, datasourceType: { tag: "url", url } },
  };
  return {
    binary: "node_modules/@prisma/engines/schema-engine-debian-openssl-3.0.x",
    args: ["--datasource", "{}"],
    input: JSON.stringify(request) + "\n",
  };
}
