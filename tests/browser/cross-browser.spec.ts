import { expect, test, type Page } from "@playwright/test";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { buildDashboard } from "@/features/dashboard/selectors/build-dashboard";
import { formatCurrencyFromCents } from "@/lib/format";

import { KEYS, expectNoHorizontalScroll, seedStorage } from "./helpers";

/*
 * Compatibilidade (Fase 3, etapa 03-D): cenários representativos no Firefox e no
 * WebKit (projetos "firefox" e "webkit"). A suíte completa roda no Chromium; aqui
 * só o caminho principal, para não multiplicar os testes. WebKit no Playwright
 * não equivale a testar o Safari em aparelhos reais.
 */

const november = buildDashboard(getDemoDataset(), "2026-11");
const MONEY_PATTERN = /R\$\s?\d/;

async function openDashboard(page: Page, query = "") {
  await page.goto(`/dashboard${query}`);
  await expect(page.locator("[data-period-content]")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("cash-flow-chart").getByRole("application")).toBeVisible();
}

test("landing → dashboard pelo botão de acesso", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Acessar plataforma" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Visão geral");
});

test("filtro de período: botões e Select atualizam a URL e o conteúdo", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).click();
  await expect(page).toHaveURL(/period=2026-10$/);
  await expect(page.getByRole("combobox", { name: "Período" })).toHaveText("Outubro de 2026");

  await page.getByRole("combobox", { name: "Período" }).click();
  await page.getByRole("option", { name: "Dezembro de 2026" }).click();
  await expect(page).toHaveURL(/period=2026-12$/);
  await expect(page.getByTestId("period-status")).toHaveText(
    "Mês futuro: só compromissos previstos",
  );
});

test("gráficos, tooltips e alternativa textual", async ({ page }) => {
  await openDashboard(page);
  const bars = page.getByTestId("cash-flow-chart");
  await expect(bars.locator(".recharts-bar-rectangle")).toHaveCount(12);
  const pie = page.getByTestId("category-chart");
  await expect(pie.locator(".recharts-pie-sector")).toHaveCount(november.categories.slices.length);

  // Tooltip das barras pelo teclado.
  await bars.getByRole("application").focus();
  for (let step = 0; step < 6; step++) await page.keyboard.press("ArrowRight");
  await expect(bars.getByTestId("chart-tooltip")).toContainText("Novembro de 2026");

  // Tooltip da rosca pelo mouse.
  await pie.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const box = await pie.boundingBox();
  if (!box) throw new Error("Rosca sem caixa.");
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + 8);
  await expect(pie.getByTestId("chart-tooltip")).toContainText(
    november.categories.slices[0]?.name ?? "",
  );

  // Alternativa textual.
  const flow = page.getByRole("region", { name: "Fluxo financeiro", exact: true });
  await flow.getByRole("button", { name: "Ver dados em tabela" }).click();
  await expect(flow.getByRole("table")).toBeVisible();
  await expect(flow.getByRole("table")).toContainText(
    formatCurrencyFromCents(november.summary.income.realizedCents),
  );
});

test("ocultação de valores: persistida, também nos gráficos", async ({ page }) => {
  await seedStorage(page, { [KEYS.values]: "hidden" });
  await openDashboard(page);
  expect(await page.locator("main").innerText()).not.toMatch(MONEY_PATTERN);
  await page.reload();
  await openDashboard(page);
  expect(await page.locator("main").innerText()).not.toMatch(MONEY_PATTERN);

  await page.getByRole("button", { name: "Ocultar valores financeiros" }).first().click();
  await expect(page.locator("main")).toContainText(
    formatCurrencyFromCents(november.summary.balance.cents),
  );
});

test("alternância de tema", async ({ page }) => {
  await seedStorage(page, { [KEYS.theme]: "dark" });
  await openDashboard(page);
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Tema da interface" }).click();
  await page.getByRole("menuitemradio", { name: "Claro" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  const income = page.getByTestId("cash-flow-chart").locator(".recharts-bar path").first();
  await expect(income).toHaveCSS("fill", "rgb(29, 115, 72)");
});

for (const width of [360, 390, 1280] as const) {
  test(`${width}px: sem rolagem horizontal e faixa de atenção na primeira tela`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 780 });
    await openDashboard(page);
    await expectNoHorizontalScroll(page);
    await expect(page.getByTestId("attention-strip")).toBeInViewport({ ratio: 1 });
  });
}

test("teclado: filtro, vencimentos e lista expansível", async ({ page }) => {
  await openDashboard(page);
  const previous = page.getByRole("button", { name: "Mês anterior: Outubro de 2026" });
  await previous.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/period=2026-10$/);

  await page.getByRole("button", { name: "Próximo mês: Novembro de 2026" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/period=2026-11$/);

  const upcoming = page.getByRole("region", { name: "Próximos vencimentos", exact: true });
  const more = upcoming.getByRole("button", { name: /^Ver mais/ });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(upcoming.getByRole("listitem")).toHaveCount(november.upcoming.items.length);
  await expect(upcoming.getByRole("listitem").nth(5)).toBeFocused();
  await expect(upcoming.getByRole("button", { name: "Mostrar menos" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});
