import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import { checkEnvironment, managed, publicUrl } from "../../scripts/db/migration-policy.mjs";
import { testService } from "../../scripts/db/test-service.mjs";
import { testPasswords, verifyRole } from "../../scripts/db/verify-migrations.mjs";

it("confere CLI, serviço e leituras antes de abrir conexões adicionais", () => {
  const result = spawnSync(process.execPath, ["scripts/db/check-migrations.mjs"], {
    encoding: "utf8",
    timeout: 25000,
  });
  expect(result.status).toBe(0);
  expect(result.stderr.length).toBe(0);
  expect(result.stdout.match(/Leitura pela CLI confirmada/g)).toHaveLength(3);
  expect(result.stdout).not.toMatch(/mysql:\/\/|[a-f0-9]{64}/i);
});

it("bloqueia SQL livre antes de consultar Docker ou carregar credenciais", () => {
  const url = publicUrl("deploy");
  const result = spawnSync(
    process.execPath,
    ["scripts/db/read-engine.mjs", "--datasource", JSON.stringify({ url })],
    {
      encoding: "utf8",
      env: { NODE_ENV: "test", AURUM_ROLE: "deploy", PATH: "" },
      input:
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "dbExecute",
          params: {
            script: "SELECT 'MARCADOR_PRIVADO'",
            datasourceType: { tag: "url", url },
          },
        }) + "\n",
    },
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Falha na prova restrita");
  expect(result.stdout + result.stderr).not.toContain("MARCADOR_PRIVADO");
});

it.each([...managed, "app"])(
  "confere grants efetivos e recusa USE cruzado para %s",
  async (role) => {
    checkEnvironment(process.env);
    const service = testService();
    await verifyRole(service, role, testPasswords());
  },
);

it("omite valores herdados dos erros, da saída e dos logs", () => {
  const marker = "VALOR_SIMULADO_PRIVADO";
  for (const file of ["check-migrations", "provision"]) {
    const result = spawnSync(process.execPath, ["scripts/db/" + file + ".mjs"], {
      encoding: "utf8",
      env: { NODE_ENV: "test", DATABASE_URL: marker, PATH: "" },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("ambiente");
    expect(result.stderr + result.stdout).not.toContain(marker);
  }
});
