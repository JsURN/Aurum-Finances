import { expect } from "vitest";

import type { PrismaClient } from "@/generated/prisma/client";
import type { DbTarget } from "@/lib/db/config";

export async function verifyIdentity(client: PrismaClient, target: DbTarget) {
  const [row] = await client.$queryRaw<
    { ok: number | bigint; db: string; account: string; uuid: string }[]
  >`SELECT 1 AS ok, DATABASE() AS db, CURRENT_USER() AS account, @@server_uuid AS uuid`;
  if (!row) throw new Error("MySQL sem resposta de identificação.");
  expect(Number(row.ok)).toBe(1);
  expect(row.db).toBe(`aurum_${target}`);
  expect(row.account).toBe(`aurum_${target}_app@%`);
  expect(row.uuid).toMatch(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
  console.info(row.db, row.account, row.uuid);
  return row.uuid;
}
