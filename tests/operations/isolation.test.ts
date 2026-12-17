import { createRequire } from "node:module";
import { expect, it } from "vitest";

import { connectionOptions, createClient } from "@/lib/db/create-client";
import { verifyIdentity } from "../integration/database/identity";

it("DB-10 distingue servidores, chaves e senhas", async () => {
  const dev = connectionOptions("dev");
  const test = connectionOptions("test");
  expect(dev.password !== test.password).toBe(true);
  expect(dev.cachingRsaPublicKey !== test.cachingRsaPublicKey).toBe(true);
  const first = createClient("dev");
  const second = createClient("test");
  try {
    expect(await verifyIdentity(first, "dev")).not.toBe(await verifyIdentity(second, "test"));
  } finally {
    await Promise.all([first.$disconnect(), second.$disconnect()]);
  }
});

it.each(["dev", "test"] as const)(
  "DB-11/12 recusa a credencial do outro serviço em %s",
  async (target) => {
    const other = connectionOptions(target === "dev" ? "test" : "dev");
    // Uma conexão direta com o driver do adapter preserva o código do MySQL.
    // As tentativas automáticas do pool podem terminar em timeout genérico.
    const fromAdapter = createRequire(import.meta.resolve("@prisma/adapter-mariadb"));
    const driver: typeof import("mariadb") = fromAdapter("mariadb");
    const destination = connectionOptions(target);
    const code = await driver
      .createConnection({
        ...destination,
        // Uma conta inexistente pode receber o desafio sha256_password.
        rsaPublicKey: destination.cachingRsaPublicKey,
        user: other.user,
        password: other.password,
      })
      .then(
        async (session) => {
          await session.end();
          return 0;
        },
        (error) => error.errno,
      );
    expect(code).toBe(1045);
  },
);
