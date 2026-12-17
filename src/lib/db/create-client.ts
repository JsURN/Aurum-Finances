import "server-only";

import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "@/generated/prisma/client";
import { databaseConfig, targets, type DbTarget } from "./config";

// A URL só fornece os cinco campos validados. Nenhuma opção do driver é
// controlada por parâmetros da URL. O alvo vem do chamador no servidor.
export function connectionOptions(target: DbTarget) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("O MySQL local do Aurum não está disponível em produção.");
  }
  const values = parseEnv(readFileSync(targets[target].file, "utf8"));
  const config = databaseConfig(target, values, process.env);
  return {
    ...config,
    connectionLimit: target === "dev" ? 5 : 2,
    minimumIdle: 0,
    connectTimeout: 5_000,
    acquireTimeout: 10_000,
    allowPublicKeyRetrieval: false,
    cachingRsaPublicKey: readFileSync(`.local/db/${target}/public.pem`, "utf8"),
    multipleStatements: false,
    charset: "utf8mb4",
  };
}

export function createClient(target: DbTarget) {
  const adapter = new PrismaMariaDb(connectionOptions(target));
  return new PrismaClient({ adapter, errorFormat: "minimal" });
}
