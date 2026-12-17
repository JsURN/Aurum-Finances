import { expect, it, vi } from "vitest";

import { createClient } from "@/lib/db/create-client";
import { verifyIdentity } from "../integration/database/identity";

it("DB-04/06/07/09/21 identifica o servidor de desenvolvimento sem escrita", async () => {
  const client = createClient("dev");
  try {
    await verifyIdentity(client, "dev");
  } finally {
    await client.$disconnect();
  }
});

it("DB-24 preserva a instância na recarga do módulo em desenvolvimento", async () => {
  vi.stubEnv("NODE_ENV", "development");
  const { getPrisma } = await import("@/lib/db/prisma");
  const client = getPrisma();
  try {
    await verifyIdentity(client, "dev");
    vi.resetModules();
    const reloaded = await import("@/lib/db/prisma");
    expect(reloaded.getPrisma() === client).toBe(true);
  } finally {
    await client.$disconnect();
  }
});
