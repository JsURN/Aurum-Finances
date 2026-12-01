import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Testes unitários em ambiente Node (sem DOM real).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // .tsx: renderização estática (react-dom/server) de estados que o cenário
    // demonstrativo não tem, como "sem pendências" e categoria única.
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
