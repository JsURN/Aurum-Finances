import { expect, test, type Locator, type Page } from "@playwright/test";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { buildDashboard } from "@/features/dashboard/selectors/build-dashboard";
import type { DashboardData } from "@/features/dashboard/types/dashboard";
import type { YearMonth } from "@/lib/dates";
import { formatCurrencyFromCents, formatMonthYear, formatPercent } from "@/lib/format";

import { KEYS, WIDTHS, collectErrors, expectNoHorizontalScroll, seedStorage } from "./helpers";

/*
 * Dashboard, etapa 03-C (ADR-015): gráficos, faixa de atenção, vencimentos
 * expansíveis e privacidade nos gráficos. Como em dashboard.spec.ts, os valores
 * esperados saem do mesmo motor que o servidor usa, nunca digitados à mão.
 */

const dataset = getDemoDataset();
const dashboardOf = (month: YearMonth): DashboardData => buildDashboard(dataset, month);
const money = (cents: number, signDisplay?: "always") =>
  formatCurrencyFromCents(cents, signDisplay ? { signDisplay } : undefined);

/** Valor monetário em texto, inclusive o compacto dos eixos ("R$ 5 mil"). */
const MONEY_PATTERN = /R\$\s?\d/;

const region = (page: Page, name: string): Locator =>
  page.getByRole("region", { name, exact: true });

async function openDashboard(page: Page, month?: YearMonth) {
  await page.goto(month ? `/dashboard?period=${month}` : "/dashboard");
  const label = formatMonthYear(month ?? "2026-11");
  await expect(page.getByRole("combobox", { name: "Período" })).toHaveText(label);
  await expect(page.locator("[data-period-content]")).toHaveAttribute("aria-busy", "false");
}

const barChart = (page: Page) => page.getByTestId("cash-flow-chart");
const barSurface = (page: Page) =>
  barChart(page).getByRole("application", { name: /Gráfico de barras/ });
const categoryChart = (page: Page) => page.getByTestId("category-chart");
/** Tooltip de cada gráfico (os dois podem estar no DOM ao mesmo tempo). */
const barTooltip = (page: Page) => barChart(page).getByTestId("chart-tooltip");
const pieTooltip = (page: Page) => categoryChart(page).getByTestId("chart-tooltip");

/** Abre o tooltip do mês `index` (0 = o mais antigo) pelo teclado. */
async function tooltipAt(page: Page, index: number): Promise<Locator> {
  await barSurface(page).focus();
  // O foco ativa um mês; as setas andam entre eles. Volta ao primeiro e avança.
  for (let step = 0; step < 6; step++) await page.keyboard.press("ArrowLeft");
  for (let step = 0; step < index; step++) await page.keyboard.press("ArrowRight");
  return barTooltip(page);
}

/** Textos de SVG visíveis (exibidos) dentro de um contêiner. */
async function visibleSvgTexts(container: Locator): Promise<string[]> {
  return container.evaluate((element) =>
    [...element.querySelectorAll("svg text")]
      .filter((text) => getComputedStyle(text).display !== "none")
      .map((text) => text.textContent ?? ""),
  );
}

/** Põe o ponteiro sobre o anel da rosca, logo à direita do topo (primeira fatia). */
async function hoverFirstSlice(page: Page) {
  const chart = categoryChart(page);
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator(".recharts-pie-sector").first()).toBeVisible();
  await page.waitForTimeout(700); // fim da animação de entrada
  const box = await chart.boundingBox();
  if (!box) throw new Error("Rosca sem caixa.");
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + 8);
}

/* Gráfico de fluxo ------------------------------------------------------------ */

test.describe("Gráfico de fluxo financeiro", () => {
  test("cada mês do gráfico mostra exatamente o DTO no tooltip", async ({ page }) => {
    const errors = collectErrors(page);
    const data = dashboardOf("2026-11");
    await openDashboard(page);
    await expect(barSurface(page)).toBeVisible();

    for (const [index, month] of data.cashFlow.months.entries()) {
      const box = await tooltipAt(page, index);
      await expect(box).toContainText(formatMonthYear(month.month));
      if (month.status === "complete" || month.status === "partial") {
        await expect(box).toContainText(money(month.incomeCents));
        await expect(box).toContainText(money(month.expenseCents));
        await expect(box).toContainText(money(month.resultCents, "always"));
      }
      await page.keyboard.press("Escape");
    }
    // Uma barra por série em cada mês com dados.
    await expect(barChart(page).locator(".recharts-bar-rectangle")).toHaveCount(12);
    expect(errors).toEqual([]);
  });

  test("o mês parcial é identificado no eixo e no tooltip", async ({ page }) => {
    await openDashboard(page);
    expect(await visibleSvgTexts(barChart(page))).toContain("até 26/11");
    const box = await tooltipAt(page, 5);
    await expect(box).toContainText("Novembro de 2026");
    await expect(box).toContainText("Mês parcial: realizado até 26/11/2026");
  });

  test("o mês selecionado tem destaque e acompanha a troca de período", async ({ page }) => {
    await openDashboard(page);
    const selectedTick = barChart(page).locator("text.font-semibold");
    await expect(selectedTick).toHaveText("Nov");
    await expect(barChart(page).locator(".recharts-reference-area")).toHaveCount(1);

    await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).click();
    await openDashboard(page, "2026-10");
    await expect(selectedTick).toHaveText("Out");
    // Outubro está fechado: nenhuma nota de mês parcial no eixo.
    expect(await visibleSvgTexts(barChart(page))).not.toContain("até 26/11");
    const box = await tooltipAt(page, 5);
    await expect(box).toContainText(money(dashboardOf("2026-10").summary.expenses.realizedCents));
  });

  test("mês futuro: sem barras, identificado como futuro", async ({ page }) => {
    await openDashboard(page, "2026-12");
    expect(await visibleSvgTexts(barChart(page))).toContain("futuro");
    await expect(barChart(page).locator(".recharts-bar-rectangle")).toHaveCount(10);
    const box = await tooltipAt(page, 5);
    await expect(box).toContainText("Dezembro de 2026");
    await expect(box).toContainText("Mês futuro: nada realizado");
    await expect(box).not.toContainText("R$");
  });

  test("meses sem histórico não viram zero", async ({ page }) => {
    await openDashboard(page, "2026-02");
    const texts = await visibleSvgTexts(barChart(page));
    expect(texts.filter((text) => text === "sem dados")).toHaveLength(3);
    // Só os 3 meses com histórico têm barras.
    await expect(barChart(page).locator(".recharts-bar-rectangle")).toHaveCount(6);
    const box = await tooltipAt(page, 0);
    await expect(box).toContainText("Sem histórico neste mês");
    await expect(box).not.toContainText("R$ 0,00");
  });

  test("despesas com textura, legenda clara e cores dos tokens", async ({ page }) => {
    await openDashboard(page);
    const expenseFills = await barChart(page)
      .locator(".recharts-bar")
      .nth(1)
      .locator("path")
      .evaluateAll((paths) => paths.map((path) => path.getAttribute("fill")));
    expect(expenseFills.length).toBeGreaterThan(0);
    for (const fill of expenseFills) expect(fill).toMatch(/^url\(#expense-texture-/);
    await expect(barChart(page).locator("pattern line")).toHaveCount(1);

    const legend = region(page, "Fluxo financeiro").getByRole("list").first();
    await expect(legend).toHaveText(/Receitas\s*Despesas\s*Mês selecionado/);

    const incomeFill = barChart(page).locator(".recharts-bar").first().locator("path").first();
    await expect(incomeFill).toHaveCSS("fill", "rgb(69, 181, 126)"); // --chart-income escuro
  });

  test("valores do eixo em pt-BR, compactos", async ({ page }) => {
    await openDashboard(page);
    const texts = await visibleSvgTexts(barChart(page));
    // O Intl usa espaço não separável (\s também o reconhece).
    expect(texts.some((text) => /^R\$\s0$/.test(text))).toBe(true);
    expect(texts.some((text) => /^R\$\s\d+(,\d)?\smil$/.test(text))).toBe(true);
  });

  test("a alternativa textual troca com o gráfico e mostra os mesmos valores", async ({ page }) => {
    const data = dashboardOf("2026-11");
    await openDashboard(page);
    const section = region(page, "Fluxo financeiro");
    const toggle = section.getByRole("button", { name: "Ver dados em tabela" });
    await toggle.click();

    const table = section.getByRole("table");
    await expect(table).toBeVisible();
    await expect(barChart(page)).toBeHidden();
    await expect(section.getByRole("button", { name: "Ver gráfico" })).toBeFocused();
    for (const month of data.cashFlow.months) {
      if (month.status !== "complete" && month.status !== "partial") continue;
      await expect(table).toContainText(money(month.incomeCents));
      await expect(table).toContainText(money(month.resultCents, "always"));
    }
    await expect(table).toContainText("até 26/11");

    await section.getByRole("button", { name: "Ver gráfico" }).click();
    await expect(barChart(page)).toBeVisible();
    await expect(table).toBeHidden();
  });

  test("no celular, a alternativa textual não depende de rolagem horizontal", async ({ page }) => {
    const data = dashboardOf("2026-11");
    await page.setViewportSize({ width: 360, height: 780 });
    await openDashboard(page);
    const section = region(page, "Fluxo financeiro");
    await section.getByRole("button", { name: "Ver dados em tabela" }).click();

    const stack = section.getByRole("list", { name: /Fluxo financeiro mês a mês/ });
    await expect(stack).toBeVisible();
    await expect(section.getByRole("table")).toBeHidden();
    await expect(stack.getByRole("listitem")).toHaveCount(6);
    const last = data.cashFlow.months.at(-1);
    if (last?.status !== "partial") throw new Error("Novembro deveria ser parcial.");
    await expect(stack.getByRole("listitem").last()).toContainText(
      money(last.resultCents, "always"),
    );
    const overflow = await stack.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expectNoHorizontalScroll(page);
  });
});

/* Rosca de categorias -------------------------------------------------------- */

test.describe("Gráfico de despesas por categoria", () => {
  test("fatias, legenda e centro correspondem ao DTO", async ({ page }) => {
    const { categories } = dashboardOf("2026-11");
    await openDashboard(page);
    const chart = page.getByTestId("category-chart");
    await expect(chart.locator(".recharts-pie-sector")).toHaveCount(categories.slices.length);
    await expect(page.getByTestId("category-center")).toContainText("Total de despesas");
    await expect(page.getByTestId("category-center")).toContainText(money(categories.totalCents));

    const legend = page.getByRole("list", { name: "Categorias, do maior para o menor valor" });
    const buttons = legend.getByRole("button");
    await expect(buttons).toHaveCount(categories.slices.length);
    for (const [index, slice] of categories.slices.entries()) {
      await expect(buttons.nth(index)).toContainText(slice.name);
      await expect(buttons.nth(index)).toContainText(money(slice.amountCents));
      await expect(buttons.nth(index)).toContainText(formatPercent(slice.percent));
    }
  });

  test("passar o mouse na fatia abre o tooltip e destaca a categoria", async ({ page }) => {
    const first = dashboardOf("2026-11").categories.slices[0];
    if (!first) throw new Error("Sem categorias.");
    await openDashboard(page);
    await hoverFirstSlice(page);
    await expect(pieTooltip(page)).toContainText(first.name);
    await expect(pieTooltip(page)).toContainText(money(first.amountCents));
    await expect(pieTooltip(page)).toContainText(formatPercent(first.percent));
    await expect(page.getByTestId("category-center")).toContainText(first.name);
  });

  test("teclado: foco destaca, Enter fixa, Esc desfaz", async ({ page }) => {
    const slices = dashboardOf("2026-11").categories.slices;
    const second = slices[1];
    if (!second) throw new Error("Sem segunda categoria.");
    await openDashboard(page);
    const buttons = page
      .getByRole("list", { name: "Categorias, do maior para o menor valor" })
      .getByRole("button");
    const center = page.getByTestId("category-center");

    await buttons.nth(0).focus();
    await page.keyboard.press("Tab");
    await expect(buttons.nth(1)).toBeFocused();
    await expect(center).toContainText(second.name);
    await expect(center).toContainText(formatPercent(second.percent));
    // As outras fatias ficam esmaecidas.
    await expect
      .poll(() =>
        categoryChart(page)
          .locator(".recharts-pie-sector path")
          .evaluateAll((paths) => paths.map((path) => path.getAttribute("fill-opacity"))),
      )
      .toEqual(slices.map((_, index) => (index === 1 ? "1" : "0.3")));

    await page.keyboard.press("Enter");
    await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "true");
    // Fixado: o destaque continua mesmo sem foco na legenda.
    await buttons.nth(1).evaluate((element) => (element as HTMLElement).blur());
    await expect(center).toContainText(second.name);
    // Esc (com o foco na legenda) desfaz; sem foco nem fixação, volta o total.
    await buttons.nth(1).focus();
    await page.keyboard.press("Escape");
    await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "false");
    await buttons.nth(1).evaluate((element) => (element as HTMLElement).blur());
    await expect(center).toContainText("Total de despesas");
  });

  test("sem despesas: estado vazio, sem rosca", async ({ page }) => {
    await openDashboard(page, "2026-12");
    await expect(page.getByTestId("category-chart")).toHaveCount(0);
    await expect(region(page, "Despesas por categoria")).toContainText("O mês ainda não começou");
  });
});

/* Faixa de atenção ----------------------------------------------------------- */

test.describe("Faixa de atenção financeira", () => {
  const strip = (page: Page) => page.getByTestId("attention-strip");

  test("mês atual: vencidos e próximos sete dias com os valores do DTO", async ({ page }) => {
    const { attention } = dashboardOf("2026-11");
    await openDashboard(page);
    await expect(strip(page)).toContainText("Hoje, 26/11/2026");
    const overdue = strip(page).locator('[data-attention="overdue"]');
    await expect(overdue).toContainText("1 compromisso vencido");
    await expect(overdue).toContainText(money(attention.overdue.payableCents));
    const soon = strip(page).locator('[data-attention="due-soon"]');
    await expect(soon).toContainText("2 vencimentos nos próximos 7 dias (até 03/12)");
    await expect(soon).toContainText(money(attention.dueSoon.payableCents));
    await expect(strip(page).getByText("Histórico")).toHaveCount(0);
    // Ícone + texto: a cor não é o único sinal.
    await expect(overdue.locator("svg")).toHaveCount(1);
  });

  // Celulares pequenos e comuns (largura x altura útil) e um notebook.
  for (const [width, height] of [
    [360, 640],
    [360, 780],
    [390, 664],
    [390, 844],
    [1280, 720],
  ] as const) {
    test(`${width}x${height}: inteira na primeira tela, antes dos indicadores`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openDashboard(page);
      const box = await strip(page).boundingBox();
      expect(box, "a faixa precisa ter caixa").not.toBeNull();
      // Inteira na primeira tela, sem rolar.
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height);
      await expect(strip(page)).toBeInViewport({ ratio: 1 });
      // Antes dos indicadores no DOM (leitura e teclado) e na tela.
      const order = await page.evaluate(() => {
        const stripElement = document.querySelector('[data-testid="attention-strip"]');
        const indicators = document.getElementById("indicators-heading")?.closest("section");
        if (!stripElement || !indicators) return null;
        return stripElement.compareDocumentPosition(indicators) & Node.DOCUMENT_POSITION_FOLLOWING;
      });
      expect(order).toBeTruthy();
      const indicatorsTop = await page
        .locator("#indicators-heading")
        .evaluate((element) => element.closest("section")?.getBoundingClientRect().top ?? 0);
      expect(indicatorsTop).toBeGreaterThan((box?.y ?? 0) + (box?.height ?? 0));
    });
  }

  test("é o primeiro ponto de foco depois do filtro de período", async ({ page }) => {
    await openDashboard(page);
    await page.getByRole("button", { name: "Próximo mês: Dezembro de 2026" }).focus();
    await page.keyboard.press("Tab");
    await expect(strip(page).getByRole("link", { name: "Ver vencimentos" })).toBeFocused();
  });

  test("mês passado: retrato do último dia, marcado como histórico", async ({ page }) => {
    await openDashboard(page, "2026-10");
    await expect(strip(page)).toContainText("Histórico");
    await expect(strip(page)).toContainText("Em 31/10/2026, último dia de Outubro de 2026");
    await expect(strip(page)).toContainText("2 vencimentos nos 7 dias seguintes (até 07/11)");
    await expect(strip(page).locator('[data-attention="overdue"]')).toHaveCount(0);
  });

  test("mês futuro: avaliado hoje, sem confundir previsto com vencido", async ({ page }) => {
    await openDashboard(page, "2026-12");
    await expect(strip(page)).toContainText("Hoje, 26/11/2026. Dezembro de 2026 ainda não começou");
    await expect(strip(page).locator('[data-attention="overdue"]')).toContainText(
      "1 compromisso vencido",
    );
    await expect(strip(page)).not.toContainText("Histórico");
  });

  test("o link leva aos vencimentos e move o foco para a seção", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDashboard(page);
    await strip(page).getByRole("link", { name: "Ver vencimentos" }).click();
    await expect(page).toHaveURL(/#proximos-vencimentos$/);
    const section = region(page, "Próximos vencimentos");
    await expect(section).toBeFocused();
    await expect(section).toBeInViewport();
  });
});

/* Vencimentos ---------------------------------------------------------------- */

test.describe("Próximos vencimentos expansíveis", () => {
  test("mostra cinco, expande, recolhe e cuida do foco", async ({ page }) => {
    const { upcoming } = dashboardOf("2026-11");
    await openDashboard(page);
    const section = region(page, "Próximos vencimentos");
    const items = section.getByRole("listitem");
    const more = section.getByRole("button", {
      name: `Ver mais ${upcoming.items.length - 5} vencimentos`,
    });

    await expect(items).toHaveCount(5);
    await expect(more).toHaveAttribute("aria-expanded", "false");
    // A ordem é a do motor: o vencido vem primeiro.
    await expect(items.first()).toContainText("Vencido há 2 dias");

    await more.focus();
    await page.keyboard.press("Enter");
    await expect(items).toHaveCount(upcoming.items.length);
    await expect(items.nth(5)).toBeFocused();
    const less = section.getByRole("button", { name: "Mostrar menos" });
    await expect(less).toHaveAttribute("aria-expanded", "true");
    for (const [index, item] of upcoming.items.entries()) {
      await expect(items.nth(index)).toContainText(money(item.amountCents).replace("+", ""));
    }

    await less.click();
    await expect(items).toHaveCount(5);
    await expect(more).toBeFocused();
    // Nenhuma ação de pagamento: o único botão é o de expandir.
    await expect(section.getByRole("button")).toHaveCount(1);
  });

  test("a troca de período volta a lista ao estado recolhido", async ({ page }) => {
    await openDashboard(page);
    const section = region(page, "Próximos vencimentos");
    await section.getByRole("button", { name: /^Ver mais/ }).click();
    await expect(section.getByRole("button", { name: "Mostrar menos" })).toBeVisible();

    await page.getByRole("button", { name: "Próximo mês: Dezembro de 2026" }).click();
    await openDashboard(page, "2026-12");
    const december = dashboardOf("2026-12").upcoming.items.length;
    await expect(section.getByRole("listitem")).toHaveCount(5);
    await expect(
      section.getByRole("button", { name: `Ver mais ${december - 5} vencimentos` }),
    ).toHaveAttribute("aria-expanded", "false");
  });
});

/* Privacidade ---------------------------------------------------------------- */

test.describe("Gráficos com a ocultação de valores", () => {
  test("jornada completa: recarregar, trocar período, tooltips, teclado e tema", async ({
    page,
  }) => {
    await seedStorage(page, { [KEYS.values]: "hidden" });
    // Registra, a cada quadro, qualquer valor monetário que chegue a ser exibido
    // nos gráficos, tooltips, centro da rosca ou faixa de atenção.
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { __seen: string[] }).__seen = seen;
      const selectors = [
        '[data-testid="cash-flow-chart"]',
        '[data-testid="category-chart"]',
        '[data-testid="attention-strip"]',
      ].join(",");
      const check = () => {
        for (const element of document.querySelectorAll<HTMLElement>(selectors)) {
          // Só o que está de fato renderizado: enquanto o React monta o conteúdo
          // do <Suspense>, ele fica num contêiner oculto, e o innerText de um
          // elemento não renderizado devolve o textContent (valor e máscara).
          if (!element.checkVisibility()) continue;
          const svgTexts = [...element.querySelectorAll("svg text")]
            .filter((text) => text.checkVisibility())
            .map((text) => text.textContent ?? "");
          const text = [element.innerText, ...svgTexts].join(" ");
          const match = /R\$\s?\d[\d.,]*/.exec(text);
          if (match) seen.push(match[0]);
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
    const seen = () => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);

    await openDashboard(page);
    await expect(barSurface(page)).toBeVisible();
    expect(await seen()).toEqual([]);

    // Recarregar.
    await page.reload();
    await openDashboard(page);
    await expect(barSurface(page)).toBeVisible();
    expect(await seen()).toEqual([]);

    // Tooltip pelo teclado e pelo mouse.
    const box = await tooltipAt(page, 5);
    await expect(box).toBeVisible();
    expect(await box.ariaSnapshot()).toContain("Valor oculto");
    await hoverFirstSlice(page);
    await expect(pieTooltip(page)).toBeVisible();
    expect(await seen()).toEqual([]);

    // Legenda pelo teclado: o centro mostra a categoria, sem valor.
    const legendButton = page
      .getByRole("list", { name: "Categorias, do maior para o menor valor" })
      .getByRole("button")
      .first();
    await legendButton.focus();
    await page.keyboard.press("Enter");
    await expect(legendButton).toHaveAttribute("aria-pressed", "true");
    expect(await page.getByTestId("category-center").ariaSnapshot()).toContain("Valor oculto");

    // Troca de período pelo teclado.
    await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).focus();
    await page.keyboard.press("Enter");
    await openDashboard(page, "2026-10");
    await expect(barSurface(page)).toBeVisible();
    expect(await seen()).toEqual([]);

    // Alternância de tema.
    await page.getByRole("button", { name: "Tema da interface" }).click();
    await page.getByRole("menuitemradio", { name: "Claro" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await tooltipAt(page, 2);
    await expect(barTooltip(page)).toBeVisible();
    expect(await seen()).toEqual([]);
    expect(await page.locator("main").innerText()).not.toMatch(MONEY_PATTERN);
  });

  test("eixos, tooltips, centro, legenda e tabela não mostram valores", async ({ page }) => {
    await seedStorage(page, { [KEYS.values]: "hidden" });
    await openDashboard(page);

    const axis = await visibleSvgTexts(barChart(page));
    expect(axis.join(" ")).not.toMatch(MONEY_PATTERN);
    expect(axis).toContain("•••••");
    // Proporções e percentuais continuam (ADR-008).
    await expect(barChart(page).locator(".recharts-bar-rectangle")).toHaveCount(12);

    const box = await tooltipAt(page, 5);
    await expect(box).toBeVisible();
    expect(await box.innerText()).not.toMatch(MONEY_PATTERN);
    expect(await box.ariaSnapshot()).toContain("Valor oculto");
    await page.keyboard.press("Escape");

    expect(await page.getByTestId("category-center").innerText()).not.toMatch(MONEY_PATTERN);
    const legend = page.getByRole("list", { name: "Categorias, do maior para o menor valor" });
    expect(await legend.innerText()).not.toMatch(MONEY_PATTERN);
    expect(await legend.innerText()).toMatch(/\d+%/);
    expect(await legend.ariaSnapshot()).not.toMatch(MONEY_PATTERN);

    await hoverFirstSlice(page);
    await expect(pieTooltip(page)).toBeVisible();
    expect(await pieTooltip(page).innerText()).not.toMatch(MONEY_PATTERN);

    const section = region(page, "Fluxo financeiro");
    await section.getByRole("button", { name: "Ver dados em tabela" }).click();
    expect(await section.innerText()).not.toMatch(MONEY_PATTERN);
    expect(await section.ariaSnapshot()).not.toMatch(MONEY_PATTERN);

    expect(await page.getByTestId("attention-strip").innerText()).not.toMatch(MONEY_PATTERN);
  });

  for (const values of ["visible", "hidden"] as const) {
    test(`nenhum atributo nem título dos gráficos leva valores (${values})`, async ({ page }) => {
      await seedStorage(page, { [KEYS.values]: values });
      await openDashboard(page);
      await expect(barSurface(page)).toBeVisible();
      const found = await page.evaluate(
        (source) => {
          const pattern = new RegExp(source);
          const names = [
            "title",
            "aria-label",
            "aria-valuetext",
            "aria-description",
            "alt",
            "name",
          ];
          const hits: string[] = [];
          for (const element of document.querySelectorAll("main *")) {
            for (const name of names) {
              const value = element.getAttribute(name);
              if (value && pattern.test(value)) hits.push(`${element.tagName}[${name}]`);
            }
            if (
              ["title", "desc"].includes(element.tagName) &&
              pattern.test(element.textContent ?? "")
            ) {
              hits.push(`<${element.tagName}>`);
            }
          }
          return hits;
        },
        /R\$|\d+,\d{2}/.source,
      );
      expect(found).toEqual([]);
    });
  }

  test("alternar a ocultação não move o layout dos gráficos e persiste", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openDashboard(page);
    const flow = region(page, "Fluxo financeiro");
    const categories = region(page, "Despesas por categoria");
    const before = [await flow.boundingBox(), await categories.boundingBox()];

    await page.getByRole("button", { name: "Ocultar valores financeiros" }).first().click();
    await expect
      .poll(async () => (await visibleSvgTexts(barChart(page))).join(" "))
      .not.toMatch(MONEY_PATTERN);
    expect([await flow.boundingBox(), await categories.boundingBox()]).toEqual(before);

    // Recarregar e trocar de período mantêm a ocultação, sem flash de valores.
    await page.reload();
    await expect(barSurface(page)).toBeVisible();
    expect((await visibleSvgTexts(barChart(page))).join(" ")).not.toMatch(MONEY_PATTERN);
    await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).click();
    await openDashboard(page, "2026-10");
    expect((await visibleSvgTexts(barChart(page))).join(" ")).not.toMatch(MONEY_PATTERN);
    expect(await page.getByTestId("category-center").innerText()).not.toMatch(MONEY_PATTERN);
  });

  test("valores do SVG nunca aparecem na primeira pintura com a ocultação", async ({ page }) => {
    await seedStorage(page, { [KEYS.values]: "hidden" });
    // Registra todo texto de SVG com valor que chegue a ser exibido, desde o início.
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { __seen: string[] }).__seen = seen;
      const check = () => {
        for (const text of document.querySelectorAll("svg text")) {
          if (
            getComputedStyle(text).display !== "none" &&
            /R\$\s?\d/.test(text.textContent ?? "")
          ) {
            seen.push(text.textContent ?? "");
          }
        }
      };
      new MutationObserver(check).observe(document, { childList: true, subtree: true });
    });
    await openDashboard(page);
    await expect(barSurface(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen)).toEqual(
      [],
    );
  });
});

test("a página interna de estados-limite não existe em produção", async ({ page }) => {
  const response = await page.goto("/design-system/dashboard-states");
  expect(response?.status()).toBe(404);
});

/* Acessibilidade, temas, contraste e movimento ------------------------------ */

/** Contraste WCAG entre duas cores CSS rgb()/rgba() (a translúcida sobre a opaca). */
async function contrastOf(locator: Locator, property: "color" | "fill"): Promise<number> {
  return locator.evaluate((element, prop) => {
    // O navegador computa cores em rgb(), oklab() ou color-mix(); o canvas
    // converte qualquer uma para RGBA de 8 bits.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const parse = (value: string) => {
      if (!context || !value || value === "transparent" || value === "none") {
        return { r: 0, g: 0, b: 0, a: 0 };
      }
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: a / 255 };
    };
    // Fundo efetivo: compõe os fundos dos ancestrais, do mais externo para dentro.
    const layers: ReturnType<typeof parse>[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const background = parse(getComputedStyle(node).backgroundColor);
      if (background.a > 0) layers.unshift(background);
    }
    let base = { r: 255, g: 255, b: 255 };
    for (const layer of layers) {
      base = {
        r: layer.r * layer.a + base.r * (1 - layer.a),
        g: layer.g * layer.a + base.g * (1 - layer.a),
        b: layer.b * layer.a + base.b * (1 - layer.a),
      };
    }
    const style = getComputedStyle(element);
    const fg = parse(prop === "fill" ? style.fill : style.color);
    const opacity = Number(style.opacity) * fg.a;
    const color = {
      r: fg.r * opacity + base.r * (1 - opacity),
      g: fg.g * opacity + base.g * (1 - opacity),
      b: fg.b * opacity + base.b * (1 - opacity),
    };
    const luminance = (c: { r: number; g: number; b: number }) => {
      const [r = 0, g = 0, b = 0] = [c.r, c.g, c.b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [luminance(color), luminance(base)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  }, property);
}

test.describe("Gráficos: acessibilidade, temas e movimento", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`tema ${theme}: contraste AA nos textos modificados`, async ({ page }) => {
      await seedStorage(page, { [KEYS.theme]: theme });
      await openDashboard(page);
      const checks: [string, Locator, "color" | "fill", number][] = [
        ["eixo X", barChart(page).locator("text.fill-muted-foreground").first(), "fill", 4.5],
        ["mês selecionado", barChart(page).locator("text.font-semibold"), "fill", 4.5],
        ["faixa: contexto", page.getByTestId("attention-strip").getByText(/^Hoje,/), "color", 4.5],
        ["faixa: link", page.getByRole("link", { name: "Ver vencimentos" }), "color", 4.5],
        [
          "vencimento: detalhe",
          region(page, "Próximos vencimentos")
            .getByText(/^A pagar · /)
            .first(),
          "color",
          4.5,
        ],
        [
          "transação: rótulo translúcido",
          region(page, "Transações recentes").getByText("Despesa", { exact: true }).first(),
          "color",
          4.5,
        ],
        [
          "legenda do fluxo",
          region(page, "Fluxo financeiro").getByRole("listitem").first(),
          "color",
          4.5,
        ],
        [
          "centro da rosca",
          page.getByTestId("category-center").locator("span").first(),
          "color",
          4.5,
        ],
      ];
      for (const [name, locator, property, minimum] of checks) {
        expect(await contrastOf(locator, property), name).toBeGreaterThanOrEqual(minimum);
      }

      // Tooltip (superfície elevada) e linha destacada da legenda (bg-highlight).
      const box = await tooltipAt(page, 5);
      expect(await contrastOf(box.getByText("Novembro de 2026"), "color")).toBeGreaterThanOrEqual(
        4.5,
      );
      await page.keyboard.press("Escape");
      const legendButton = page
        .getByRole("list", { name: "Categorias, do maior para o menor valor" })
        .getByRole("button")
        .first();
      await legendButton.focus();
      expect(await contrastOf(legendButton, "color")).toBeGreaterThanOrEqual(4.5);
    });
  }

  test("as cores dos gráficos trocam ao vivo com o tema", async ({ page }) => {
    await openDashboard(page);
    const income = barChart(page).locator(".recharts-bar").first().locator("path").first();
    const slice = page.getByTestId("category-chart").locator(".recharts-pie-sector path").first();
    await expect(income).toHaveCSS("fill", "rgb(69, 181, 126)");
    await expect(slice).toHaveCSS("fill", "rgb(148, 84, 138)");

    await page.getByRole("button", { name: "Tema da interface" }).click();
    await page.getByRole("menuitemradio", { name: "Claro" }).click();
    await expect(income).toHaveCSS("fill", "rgb(29, 115, 72)");
    await expect(slice).toHaveCSS("fill", "rgb(155, 69, 105)");
  });

  test("prefers-reduced-motion: os gráficos aparecem sem animação", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDashboard(page);
    const bar = barChart(page).locator(".recharts-bar").first().locator("path").first();
    await expect(bar).toBeVisible();
    const first = await bar.getAttribute("d");
    await page.waitForTimeout(700);
    expect(await bar.getAttribute("d")).toBe(first);
    const sector = page.getByTestId("category-chart").locator(".recharts-pie-sector path").first();
    const sectorFirst = await sector.getAttribute("d");
    await page.waitForTimeout(300);
    expect(await sector.getAttribute("d")).toBe(sectorFirst);
  });

  test("ordem de foco: período → gráfico → tabela → legenda das categorias", async ({ page }) => {
    await openDashboard(page);
    await page.getByRole("button", { name: "Próximo mês: Dezembro de 2026" }).focus();
    const order: string[] = [];
    for (let step = 0; step < 12; step++) {
      await page.keyboard.press("Tab");
      order.push(
        await page.evaluate(() => {
          const element = document.activeElement;
          return (
            element?.getAttribute("aria-label") ??
            element?.querySelector("title")?.textContent ??
            element?.textContent?.trim().slice(0, 24) ??
            ""
          );
        }),
      );
    }
    const chartIndex = order.findIndex((label) => label.startsWith("Gráfico de barras"));
    const tableIndex = order.findIndex((label) => label.startsWith("Ver dados em tabela"));
    const legendIndex = order.findIndex((label) => label.startsWith("Moradia"));
    const vencimentosIndex = order.findIndex((label) => label.startsWith("Ver vencimentos"));
    expect(vencimentosIndex).toBeGreaterThanOrEqual(0);
    expect(vencimentosIndex).toBeLessThan(tableIndex);
    expect(tableIndex).toBeLessThan(chartIndex);
    expect(chartIndex).toBeLessThan(legendIndex);
  });
});

test.describe("Gráficos: responsividade", () => {
  for (const width of WIDTHS) {
    test(`${width}px: gráficos cabem, rótulos não se sobrepõem`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width, height: 900 });
      await openDashboard(page);
      await expect(barSurface(page)).toBeVisible();
      await expectNoHorizontalScroll(page);

      const chartBox = await barChart(page).boundingBox();
      const sectionBox = await region(page, "Fluxo financeiro").boundingBox();
      expect(chartBox && sectionBox && chartBox.width <= sectionBox.width).toBe(true);

      // Rótulos do eixo X (primeira linha de cada mês) sem sobreposição.
      const ticks = await barChart(page)
        .locator("text[data-month-label]")
        .evaluateAll((texts) =>
          texts.map((text) => {
            const box = text.getBoundingClientRect();
            return [box.left, box.right] as const;
          }),
        );
      expect(ticks).toHaveLength(6);
      for (let index = 1; index < ticks.length; index++) {
        expect(ticks[index]?.[0] ?? 0).toBeGreaterThanOrEqual(ticks[index - 1]?.[1] ?? 0);
      }

      const donut = await page.getByTestId("category-chart").boundingBox();
      const categories = await region(page, "Despesas por categoria").boundingBox();
      expect(donut && categories && donut.x + donut.width <= categories.x + categories.width).toBe(
        true,
      );
      expect(errors).toEqual([]);
    });
  }
});
