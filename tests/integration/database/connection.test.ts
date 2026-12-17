import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { expect, it, vi } from "vitest";

import { createClient } from "@/lib/db/create-client";
import { verifyIdentity } from "./identity";

it("DB-05/06/08/09/21 conecta pelo Prisma e identifica o MySQL de testes", async () => {
  const client = createClient("test");
  try {
    await verifyIdentity(client, "test");
  } finally {
    await client.$disconnect();
  }
});

it("DB-18 limita o pool e encerra as conexões", async () => {
  const connect = vi.spyOn(PrismaMariaDb.prototype, "connect");
  const client = createClient("test");
  try {
    await Promise.all(Array.from({ length: 6 }, () => client.$queryRaw`SELECT 1`));
    expect(connect.mock.calls.length).toBe(1);
    const pool = (await connect.mock.results[0]?.value).underlyingDriver();
    expect(pool.totalConnections()).toBeGreaterThan(0);
    expect(pool.totalConnections()).toBeLessThanOrEqual(2);
    await client.$disconnect();
    await expect.poll(() => pool.totalConnections()).toBe(0);
  } finally {
    await client.$disconnect();
  }
});

it("DB-15 bloqueia destino herdado conflitante antes de abrir o pool", () => {
  const connect = vi.spyOn(PrismaMariaDb.prototype, "connect");
  vi.stubEnv("DATABASE_TEST_URL", "mysql://aurum_dev_app:exemplo@127.0.0.1:3306/aurum_dev");
  expect(() => createClient("test")).toThrow(/DATABASE_TEST_URL/);
  expect(connect).not.toHaveBeenCalled();
});

it("impede o uso direto da fábrica local em produção", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(() => createClient("dev")).toThrow(/produção/);
});
