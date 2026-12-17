import "server-only";

import { createClient } from "./create-client";

const local = globalThis as typeof globalThis & {
  aurumPrisma?: ReturnType<typeof createClient>;
};

// O dashboard demonstrativo não chama esta função. A 04-A não configura produção.
export function getPrisma() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("A conexão local do Aurum só está disponível em desenvolvimento.");
  }
  return (local.aurumPrisma ??= createClient("dev"));
}
