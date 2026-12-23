import { createRequire } from "node:module";
import {
  checkGrants,
  checkPasswords,
  checkSession,
  databases,
  ensure,
  managed,
  roles,
  settingsSql,
} from "./migration-policy.mjs";
import { privateFile } from "./test-service.mjs";

const driver = createRequire(import.meta.resolve("@prisma/adapter-mariadb"))("mariadb");

export function testPasswords() {
  const passwords = Object.fromEntries(
    [...managed, "app"].map((name) => [name, privateFile(".local/db/test/" + name)]),
  );
  checkPasswords(Object.values(passwords));
  return passwords;
}

// Só após a prova da CLI. Autenticar pelo driver antes dela aqueceria o cache.
export async function verifyRole(service, role, passwords) {
  ensure([...managed, "app"].includes(role));
  const [database, user] = roles[role];
  let session;
  try {
    session = await driver.createConnection({
      host: "127.0.0.1",
      port: 3307,
      user,
      password: passwords[role],
      database: role === "writer" ? undefined : database,
      cachingRsaPublicKey: service.pem,
      allowPublicKeyRetrieval: false,
      connectTimeout: 5000,
      multipleStatements: false,
      charset: "utf8mb4",
      rowsAsArray: true,
    });
    const [settings] = await session.query(settingsSql);
    checkSession(settings, service.uuid, role);
    const grants = await session.query("SHOW GRANTS");
    checkGrants(
      role,
      grants.map((row) => row[0]),
    );
    if (role !== "writer") {
      const [[charset, collation]] = await session.query(
        "SELECT @@character_set_database,@@collation_database",
      );
      ensure(charset === "utf8mb4" && collation === "utf8mb4_0900_ai_ci");
      ensure((await session.query("SHOW FULL TABLES")).length === 0);
    }
    for (const other of databases) {
      if (role !== "writer" && other === database) continue;
      const denied = await session.query("USE `" + other + "`").then(
        () => false,
        (error) => error.errno === 1044,
      );
      ensure(denied);
    }
  } catch {
    throw new Error("Identidade, parâmetros ou isolamento incompatíveis.");
  } finally {
    await session?.end();
  }
}
