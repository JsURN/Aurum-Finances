import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // No Next o marcador impede imports pelo navegador. Só o runner Node
      // de integração precisa reproduzir a resolução do servidor.
      "server-only": "next/dist/compiled/server-only/empty.js",
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts", "tests/operations/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 15_000,
    restoreMocks: true,
    unstubEnvs: true,
  },
});
