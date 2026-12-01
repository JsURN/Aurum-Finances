import { defineConfig, devices } from "@playwright/test";

/*
 * Validação de navegador (layout, temas, preferências, teclado, dashboard).
 * Como reproduzir: `npx playwright install chromium firefox webkit` (uma vez) e
 * `npm run test:browser`. Detalhes em docs/DESIGN_SYSTEM.md.
 *
 * Projetos: "production" e "development" rodam no Chromium (suíte completa);
 * "firefox" e "webkit" rodam só os cenários representativos de
 * `cross-browser.spec.ts` contra o servidor de produção.
 *
 * Dois servidores:
 * - production: `next build` + `next start` (o app como será publicado).
 * - development: `next dev` (porta 3000, reaproveitado se já estiver rodando),
 *   só para as páginas internas (/design-system e os estados-limite do
 *   dashboard), que não existem em produção. O `next dev` usa `.next/dev`,
 *   então roda junto com o build.
 *
 * Nada gerado aqui é versionado: `test-results/` e `playwright-report/`
 * estão no .gitignore.
 */

const PROD_PORT = 3100;
// Porta padrão do `next dev`: se já houver um servidor de desenvolvimento rodando,
// ele é reaproveitado (o Next 16 não permite dois `next dev` no mesmo diretório).
const DEV_PORT = 3000;
// Specs das páginas que só existem em `next dev`.
const DEV_ONLY_SPECS = /(design-system|dashboard-states)\.spec\.ts/;
// Cenários representativos para Firefox e WebKit (a suíte completa roda no Chromium).
const CROSS_BROWSER_SPEC = /cross-browser\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/browser",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "production",
      testIgnore: [DEV_ONLY_SPECS, CROSS_BROWSER_SPEC],
      use: { baseURL: `http://localhost:${PROD_PORT}` },
    },
    {
      name: "development",
      testMatch: DEV_ONLY_SPECS,
      use: { baseURL: `http://localhost:${DEV_PORT}` },
    },
    {
      name: "firefox",
      testMatch: CROSS_BROWSER_SPEC,
      use: { ...devices["Desktop Firefox"], baseURL: `http://localhost:${PROD_PORT}` },
    },
    {
      name: "webkit",
      testMatch: CROSS_BROWSER_SPEC,
      use: { ...devices["Desktop Safari"], baseURL: `http://localhost:${PROD_PORT}` },
    },
  ],
  webServer: [
    {
      command: `npm run build && npx next start -p ${PROD_PORT}`,
      url: `http://localhost:${PROD_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
    },
    {
      command: `npx next dev -p ${DEV_PORT}`,
      url: `http://localhost:${DEV_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
