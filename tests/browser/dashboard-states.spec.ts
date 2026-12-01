import { expect, test, type Locator, type Page } from "@playwright/test";

import { EDGE_CASE_MONTHS, getEdgeCaseDashboard } from "@/features/dashboard/demo/edge-cases";
import type { YearMonth } from "@/lib/dates";
import { formatCurrencyFromCents, formatMonthYear, formatPercent } from "@/lib/format";

import { KEYS, collectErrors, seedStorage } from "./helpers";

/*
 * Estados-limite do dashboard no navegador (ADR-015), com as fixtures isoladas
 * de `demo/edge-cases.ts`: mês sem despesas, categoria única e nenhum
 * compromisso. Roda contra `next dev` (projeto "development"), porque a página
 * /design-system/dashboard-states só existe em desenvolvimento. Os valores
 * esperados saem do mesmo motor, aplicado às fixtures.
 */

const PAGE = "/design-system/dashboard-states";
const MONEY_PATTERN = /R\$\s?\d/;
const money = (cents: number) => formatCurrencyFromCents(cents);
const region = (page: Page, name: string): Locator =>
  page.getByRole("region", { name, exact: true });

async function openMonth(page: Page, month: YearMonth) {
  await page.goto(`${PAGE}?period=${month}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Estados do dashboard");
  await expect(page.getByRole("combobox", { name: "Período" })).toHaveText(formatMonthYear(month));
  await expect(page.locator("[data-period-content]")).toHaveAttribute("aria-busy", "false");
}

test.describe("Estados-limite do dashboard (fixtures)", () => {
  test("nenhum compromisso: faixa sem pendências e lista de vencimentos vazia", async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const data = getEdgeCaseDashboard(EDGE_CASE_MONTHS.noCommitments);
    expect(data.upcoming.items).toHaveLength(0);
    await openMonth(page, EDGE_CASE_MONTHS.noCommitments);

    const strip = page.getByTestId("attention-strip");
    await expect(strip.locator('[data-attention="clear"]')).toHaveText(
      "Nenhuma pendência: nada vencido e nada vence nos próximos 7 dias",
    );
    await expect(strip.locator('[data-attention="overdue"]')).toHaveCount(0);
    await expect(strip).toContainText("Hoje, 15/03/2026");
    await expect(strip.locator("svg")).toHaveCount(2); // ícone de "em dia" + seta do link

    const upcoming = region(page, "Próximos vencimentos");
    await expect(upcoming).toContainText("Nenhum vencimento pendente até 14/04/2026.");
    await expect(upcoming.getByRole("listitem")).toHaveCount(0);
    await expect(upcoming.getByRole("button")).toHaveCount(0);

    await strip.getByRole("link", { name: "Ver vencimentos" }).click();
    await expect(upcoming).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("categoria única: anel inteiro, 100% e aviso por extenso", async ({ page }) => {
    const { categories } = getEdgeCaseDashboard(EDGE_CASE_MONTHS.singleCategory);
    const [only] = categories.slices;
    expect(categories.slices).toHaveLength(1);
    if (!only) throw new Error("Fixture sem categoria.");
    await openMonth(page, EDGE_CASE_MONTHS.singleCategory);

    const chart = page.getByTestId("category-chart");
    await expect(chart.locator(".recharts-pie-sector")).toHaveCount(1);
    const legend = page
      .getByRole("list", { name: "Categorias, do maior para o menor valor" })
      .getByRole("button");
    await expect(legend).toHaveCount(1);
    await expect(legend).toContainText(only.name);
    await expect(legend).toContainText(formatPercent(100));
    await expect(legend).toContainText(money(only.amountCents));
    await expect(region(page, "Despesas por categoria")).toContainText(
      "Todas as despesas do mês estão em uma única categoria.",
    );
    const center = page.getByTestId("category-center");
    await expect(center).toContainText(money(categories.totalCents));

    // Interação: foco destaca (100%), Enter fixa.
    await legend.focus();
    await expect(center).toContainText("100%");
    await page.keyboard.press("Enter");
    await expect(legend).toHaveAttribute("aria-pressed", "true");

    // Tooltip ao passar o mouse sobre o anel.
    await chart.scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    const box = await chart.boundingBox();
    if (!box) throw new Error("Rosca sem caixa.");
    await page.mouse.move(box.x + box.width / 2 + 20, box.y + 8);
    await expect(chart.getByTestId("chart-tooltip")).toContainText(only.name);
  });

  test("sem despesas: estado vazio da rosca e barra de despesa zerada, não ausente", async ({
    page,
  }) => {
    const data = getEdgeCaseDashboard(EDGE_CASE_MONTHS.noExpenses);
    expect(data.categories.slices).toHaveLength(0);
    await openMonth(page, EDGE_CASE_MONTHS.noExpenses);

    await expect(page.getByTestId("category-chart")).toHaveCount(0);
    await expect(region(page, "Despesas por categoria")).toContainText(
      "Nenhuma despesa realizada em Janeiro de 2026.",
    );

    // Janeiro é o 1º mês do histórico: os 5 anteriores são "sem dados"; janeiro
    // tem dados (R$ 0,00 de despesas), o que é diferente de não ter histórico.
    const chart = page.getByTestId("cash-flow-chart");
    const notes = await chart.evaluate((element) =>
      [...element.querySelectorAll("svg text")]
        .map((text) => text.textContent)
        .filter((text) => text === "sem dados"),
    );
    expect(notes).toHaveLength(5);
    await chart.getByRole("application").focus();
    for (let step = 0; step < 6; step++) await page.keyboard.press("ArrowRight");
    const tooltip = chart.getByTestId("chart-tooltip");
    await expect(tooltip).toContainText("Janeiro de 2026");
    await expect(tooltip).toContainText(money(0));
    await expect(tooltip).toContainText(money(300_000));
  });

  test("com a ocultação, os estados-limite também não mostram valores", async ({ page }) => {
    await seedStorage(page, { [KEYS.values]: "hidden" });
    for (const month of Object.values(EDGE_CASE_MONTHS)) {
      await openMonth(page, month);
      const text = await page.locator("main").innerText();
      expect(text, month).not.toMatch(MONEY_PATTERN);
      expect(await page.locator("main").ariaSnapshot(), month).not.toMatch(MONEY_PATTERN);
    }
    // Percentuais continuam visíveis na categoria única.
    await openMonth(page, EDGE_CASE_MONTHS.singleCategory);
    await expect(page.getByTestId("category-chart")).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Categorias, do maior para o menor valor" }),
    ).toContainText("100%");
  });
});
