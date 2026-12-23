import { resolve } from "node:path";
import { createRequire } from "node:module";
import { checkEnvironment, ensure, managed } from "./migration-policy.mjs";
import { testPasswords, verifyRole } from "./verify-migrations.mjs";
import { run, testService } from "./test-service.mjs";

let step = "ambiente";
try {
  ensure(process.argv.length === 2);
  checkEnvironment(process.env);
  step = "versão do Prisma";
  const require = createRequire(import.meta.url);
  ensure(require("prisma/package.json").version === "7.10.1");
  ensure(require("@prisma/engines/package.json").version === "7.10.1");
  step = "serviço";
  const service = testService();
  const { id, uuid } = service;
  step = "segredos locais";
  const passwords = testPasswords();
  for (const role of ["author", "shadow", "deploy"]) {
    step = "CLI / " + role;
    const output = run(
      process.execPath,
      [
        "node_modules/prisma/build/index.js",
        "db",
        "execute",
        "--stdin",
        "--config",
        "prisma.migrate.config.ts",
      ],
      {
        input: "SELECT 1",
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          AURUM_ROLE: role,
          AURUM_CONTAINER: id,
          AURUM_UUID: uuid,
          CHECKPOINT_DISABLE: "1",
          PRISMA_SCHEMA_ENGINE_BINARY: resolve("scripts/db/read-engine.mjs"),
        },
      },
    );
    ensure(output.includes("Script executed successfully."));
    console.log("Leitura pela CLI confirmada", role);
  }
  for (const role of [...managed, "app"]) {
    step = "isolamento / " + role;
    await verifyRole(service, role, passwords);
    console.log("Identidade, grants e recusas confirmados", role);
  }
  const end = testService();
  ensure(end.id === id && end.uuid === uuid);
  console.log("Uso final (KiB)", end.used);
} catch {
  console.error("Verificação recusada", step, "| Consulte docs/DATABASE.md.");
  process.exitCode = 1;
}
