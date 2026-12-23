import { resolve } from "node:path";
import { defineConfig } from "prisma/config";
import { ensure, migrationSource, publicUrl } from "./scripts/db/migration-policy.mjs";

// A CLI 7.10.1 serializa o datasource em argv. Aqui só entram endereços públicos.
// Até a revisão da 04-B.4 a única operação permitida é a prova de leitura.
const role = process.env.AURUM_ROLE;
const args = ["db", "execute", "--stdin", "--config", "prisma.migrate.config.ts"];
ensure(
  process.argv.length === args.length + 2 && args.every((arg, i) => process.argv[i + 2] === arg),
);
ensure(process.env.PRISMA_SCHEMA_ENGINE_BINARY === resolve("scripts/db/read-engine.mjs"));
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: migrationSource(
    role,
    publicUrl(role),
    role === "author" ? publicUrl("shadow") : undefined,
  ),
});
