import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

import { createClient } from "@/lib/db/create-client";
import { verifyIdentity } from "../integration/database/identity";

async function uuid(target: "dev" | "test") {
  const client = createClient(target);
  try {
    return await verifyIdentity(client, target);
  } finally {
    await client.$disconnect();
  }
}

// A execução comum do Vitest nunca deve reiniciar serviços. Este ensaio
// operacional explícito interrompe dev e descarta o tmpfs de testes.
it("DB-19/20 conserva o diretório de dev e renova o de testes", async () => {
  if (process.env.AURUM_VERIFY_RESTART !== "1") throw new Error("Reinício não autorizado.");
  const dev = await uuid("dev");
  const test = await uuid("test");
  for (const action of ["db:down", "db:up", "db:test:down", "db:test:up"]) {
    execFileSync("npm", ["run", action], { stdio: "inherit", timeout: 180_000 });
  }
  expect(await uuid("dev")).toBe(dev);
  expect(await uuid("test")).not.toBe(test);
}, 480_000);
