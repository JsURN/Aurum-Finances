import { randomBytes } from "node:crypto";
import { existsSync, lstatSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { databaseConfig } from "../../src/lib/db/config.ts";
import {
  account,
  checkEnvironment,
  checkGrants,
  checkPasswords,
  databases,
  ensure,
  grant,
  managed,
  roles,
  sqlMode,
} from "./migration-policy.mjs";
import { privateFile, run, testService } from "./test-service.mjs";

// SQL somente em stdin. A senha administrativa nunca sai do serviço pelo Docker.
function admin(service, sql) {
  const script = `set -eu
    mysql --defaults-file=/dev/fd/3 --no-login-paths --protocol=socket --raw --batch --skip-column-names \
      3< <(printf '[client]\\nuser=root\\npassword=%s\\n' "$(< /run/aurum/root)")`;
  // O cliente em batch interrompe a execução no primeiro erro. Revalidar na
  // própria sessão antes do SQL administrativo, inclusive após um reinício.
  const guard = `SELECT IF(@@server_uuid='${service.uuid}' AND CURRENT_USER()='root@localhost'
    AND @@sql_mode='${sqlMode}' AND @@partial_revokes=0
    AND @@global.general_log=0 AND @@global.slow_query_log=0,
    @@server_uuid, (SELECT 1 UNION ALL SELECT 2))`;
  const [uuid, ...rows] = run("docker", ["exec", "-i", service.id, "bash", "-c", script], {
    input: `${guard}; SET SESSION sql_log_bin=0; ${sql}\n`,
  }).split("\n");
  ensure(uuid === service.uuid);
  return rows;
}

function credentials(existing) {
  const dir = ".local/db/test";
  for (const folder of [".local", ".local/db", dir]) {
    const info = lstatSync(folder);
    ensure(info.isDirectory() && info.uid === process.getuid() && !(info.mode & 0o077));
  }
  const paths = managed.map((name) => dir + "/" + name);
  for (const path of paths) run("git", ["check-ignore", "-q", "--", path]);
  const fresh = !paths.some(existsSync);
  ensure(!fresh || !existing);
  const passwords = paths.map((path) =>
    fresh ? randomBytes(32).toString("hex") : privateFile(path),
  );
  const local = ["app", "root", "probe"].map((name) => privateFile(dir + "/" + name));
  const peer = ["app", "root", "probe"]
    .map((name) => ".local/db/dev/" + name)
    .filter(existsSync)
    .map(privateFile);
  checkPasswords([...passwords, ...local, ...peer]);
  ensure(databaseConfig("test", parseEnv(privateFile(".env.test.local"))).password === local[0]);
  if (fresh)
    paths.forEach((path, i) => writeFileSync(path, passwords[i], { flag: "wx", mode: 0o600 }));
  return Object.fromEntries(managed.map((role, i) => [role, passwords[i]]));
}

function inventory(service) {
  const dbs = databases.map((db) => "'" + db + "'").join(",");
  const users = Object.values(roles)
    .map(([, user]) => "'" + user + "'")
    .join(",");
  const [safety, ...schemas] = admin(
    service,
    `
    SELECT @@global.general_log, @@global.slow_query_log, @@partial_revokes, @@performance_schema,
      (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema IN (${dbs})),
      (SELECT COUNT(*) FROM mysql.role_edges WHERE TO_USER IN (${users}));
    SELECT schema_name, default_character_set_name, default_collation_name
      FROM information_schema.schemata WHERE schema_name IN (${dbs});`,
  );
  ensure(safety === "0\t0\t0\t1\t0\t0");
  const present = schemas.map((row) => row.split("\t")[0]);
  ensure(
    present.includes("aurum_test") &&
      schemas.every((row) => row.endsWith("\tutf8mb4\tutf8mb4_0900_ai_ci")),
  );
  const accounts = admin(
    service,
    `SELECT User,Host,plugin,account_locked FROM mysql.user WHERE User IN (${users});`,
  );
  const found = [];
  for (const row of accounts) {
    const [user] = row.split("\t");
    const role = Object.keys(roles).find((key) => roles[key][1] === user);
    const host = role === "probe" ? "127.0.0.1" : "%";
    ensure(
      row === user + "\t" + host + "\tcaching_sha2_password\tN" && present.includes(roles[role][0]),
    );
    checkGrants(role, admin(service, "SHOW GRANTS FOR " + account(role)));
    found.push(role);
  }
  ensure(found.includes("app") && found.includes("probe"));
  return { found, present };
}

let step = "ambiente";
try {
  ensure(process.argv.length === 2);
  checkEnvironment(process.env);
  step = "serviço";
  const service = testService();
  console.log("Antes (KiB)", service.used);
  step = "inventário";
  const { found, present } = inventory(service);
  step = "credenciais privadas";
  const passwords = credentials(found.some((role) => managed.includes(role)));
  step = "provisionamento";
  const statements = [];
  for (const database of databases) {
    if (!present.includes(database))
      statements.push(
        "CREATE DATABASE `" + database + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci",
      );
  }
  const pending = managed.filter((role) => !found.includes(role));
  if (pending.length) {
    statements.push(
      "CREATE USER " +
        pending
          .map(
            (role) =>
              account(role) + " IDENTIFIED WITH caching_sha2_password BY '" + passwords[role] + "'",
          )
          .join(", "),
    );
    statements.push(...pending.map(grant).filter(Boolean));
  }
  if (statements.length) admin(service, statements.join(";\n") + ";");
  step = "conferência";
  const result = inventory(service);
  ensure(result.found.length === 6 && result.present.length === 3);
  const end = testService();
  ensure(service.id === end.id && service.uuid === end.uuid);
  console.log("Depois (KiB)", end.used, "| Instruções de provisionamento", statements.length);
  for (const role of ["author", "shadow", "deploy"]) {
    const [count] = admin(
      service,
      `SELECT COALESCE(SUM(TOTAL_CONNECTIONS),0) FROM performance_schema.accounts WHERE USER='${roles[role][1]}'`,
    );
    ensure(/^\d+$/.test(count));
    console.log("Conexões registradas", role, Number(count));
  }
} catch {
  console.error("Provisionamento recusado na etapa de", step, "| Consulte docs/DATABASE.md.");
  process.exitCode = 1;
}
