import { expect, test, type Locator, type Page } from "@playwright/test";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { buildDashboard } from "@/features/dashboard/selectors/build-dashboard";
import type { DashboardData } from "@/features/dashboard/types/dashboard";
import type { YearMonth } from "@/lib/dates";
import { formatCurrencyFromCents, formatMonthYear, formatPercent } from "@/lib/format";

import { KEYS, WIDTHS, collectErrors, expectNoHorizontalScroll, seedStorage } from "./helpers";

/*
 * Dashboard (Fase 3, etapas 03-B e 03-C; os gráficos, a faixa de atenção e os
 * vencimentos expansíveis estão em dashboard-charts.spec.ts). Os valores
 * esperados não são digitados à mão:
 * saem do mesmo motor que o servidor usa (`buildDashboard` sobre o cenário
 * demonstrativo). Assim, o teste prova que a tela mostra exatamente o DTO, sem
 * recalcular nem arredondar nada no caminho.
 */

const dataset = getDemoDataset();
const dashboardOf = (month: YearMonth): DashboardData => buildDashboard(dataset, month);
const money = (cents: number, signDisplay?: "always") =>
  formatCurrencyFromCents(cents, signDisplay ? { signDisplay } : undefined);

/** Valor monetário em texto: "R$ 1.234,56", "−R$ 9,90", "+R$ 0,00"… */
const MONEY_PATTERN = /R\$\s?\d/;

const region = (page: Page, name: string): Locator =>
  page.getByRole("region", { name, exact: true });

async function expectPeriod(page: Page, month: YearMonth) {
  const label = formatMonthYear(month);
  await expect(page.getByRole("combobox", { name: "Período" })).toHaveText(label);
  await expect(region(page, `Indicadores de ${label}`)).toBeVisible();
  await expect(page.locator("[data-period-content]")).toHaveAttribute("aria-busy", "false");
}

async function expectIndicators(page: Page, data: DashboardData) {
  const { summary, period } = data;
  await expect(region(page, "Saldo consolidado")).toContainText(money(summary.balance.cents));
  if (period.status === "future") {
    await expect(region(page, "Receitas realizadas")).toContainText("Nada realizado");
    await expect(region(page, "Despesas realizadas")).toContainText("Nada realizado");
  } else {
    await expect(region(page, "Receitas realizadas")).toContainText(
      money(summary.income.realizedCents),
    );
    await expect(region(page, "Despesas realizadas")).toContainText(
      money(summary.expenses.realizedCents),
    );
    await expect(region(page, "Resultado do mês")).toContainText(
      money(summary.result.cents, "always"),
    );
  }
  if (summary.nextInvoice) {
    await expect(region(page, "Próxima fatura")).toContainText(
      money(summary.nextInvoice.remainingCents),
    );
  }
  await expect(region(page, "Posição financeira")).toContainText(money(summary.netWorth.cents));
}

test.describe("Dashboard: período e URL", () => {
  test("abre no mês da data de referência, sem redirecionar", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Visão geral");
    await expect(page.getByText("Dados demonstrativos")).toBeVisible();
    await expect(page.getByText("Data de referência: 26/11/2026")).toBeVisible();
    await expectPeriod(page, "2026-11");
    await expect(page.getByTestId("period-status")).toHaveText("Mês atual, realizado até 26/11");
    await expectIndicators(page, dashboardOf("2026-11"));
    expect(errors).toEqual([]);
  });

  test("o Select troca o período, atualiza a URL e os indicadores", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("combobox", { name: "Período" }).click();
    await page.getByRole("option", { name: "Julho de 2026" }).click();
    await expect(page).toHaveURL(/\/dashboard\?period=2026-07$/);
    await expectPeriod(page, "2026-07");
    await expect(page.getByTestId("period-status")).toHaveText("Mês encerrado");
    await expectIndicators(page, dashboardOf("2026-07"));
    await expect(region(page, "Resultado do mês")).toContainText("Resultado negativo");
  });

  test("anterior, próximo, voltar, avançar e recarregar mantêm o mês certo", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Próximo mês: Dezembro de 2026" }).click();
    await expect(page).toHaveURL(/period=2026-12$/);
    await expectPeriod(page, "2026-12");

    await page.getByRole("button", { name: "Mês anterior: Novembro de 2026" }).click();
    await expect(page).toHaveURL(/period=2026-11$/);
    await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).click();
    await expect(page).toHaveURL(/period=2026-10$/);
    await expectPeriod(page, "2026-10");
    await expectIndicators(page, dashboardOf("2026-10"));

    await page.goBack();
    await expect(page).toHaveURL(/period=2026-11$/);
    await expectPeriod(page, "2026-11");
    await page.goBack();
    await expect(page).toHaveURL(/period=2026-12$/);
    await expectPeriod(page, "2026-12");
    await page.goForward();
    await expectPeriod(page, "2026-11");

    await page.reload();
    await expect(page).toHaveURL(/period=2026-11$/);
    await expectPeriod(page, "2026-11");
  });

  test("um endereço compartilhado abre direto no mês dele", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/dashboard?period=2026-03");
    await expectPeriod(page, "2026-03");
    await expectIndicators(page, dashboardOf("2026-03"));
    await context.close();
  });

  test("as pontas do intervalo desabilitam os botões", async ({ page }) => {
    await page.goto("/dashboard?period=2025-12");
    await expect(page.getByRole("button", { name: "Mês anterior", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: /^Próximo mês:/ })).toBeEnabled();
    await page.goto("/dashboard?period=2026-12");
    await expect(page.getByRole("button", { name: "Próximo mês", exact: true })).toBeDisabled();
  });

  for (const query of ["abc", "2030-01", "2025-11", "2026-13", "2026-11&period=2026-10", ""]) {
    test(`período inválido (${JSON.stringify(query)}) mostra o mês de referência e avisa`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      const response = await page.goto(`/dashboard?period=${query}`);
      expect(response?.status()).toBe(200);
      // Sem redirecionamento: o endereço continua o mesmo.
      await expect(page).toHaveURL(`/dashboard?period=${query}`);
      await expectPeriod(page, "2026-11");
      await expect(
        page.getByText("O período indicado no endereço não está disponível"),
      ).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("período válido não mostra o aviso", async ({ page }) => {
    await page.goto("/dashboard?period=2026-11");
    await expectPeriod(page, "2026-11");
    await expect(page.getByText("O período indicado no endereço não está disponível")).toHaveCount(
      0,
    );
  });

  test("a troca de mês dá retorno sem saltos de layout", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard");
    await expectPeriod(page, "2026-11");

    // Atrasa a resposta do servidor para o novo mês, para observar o estado pendente.
    let release: () => void = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(/period=2026-10/, async (route) => {
      await released;
      await route.continue();
    });

    const indicators = page.locator("[data-period-content] > section").first();
    const before = await indicators.boundingBox();
    await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).click();

    const content = page.locator("[data-period-content]");
    await expect(content).toHaveAttribute("aria-busy", "true");
    // O filtro já mostra o mês pedido; o conteúdo anterior continua no lugar.
    await expect(page.getByRole("combobox", { name: "Período" })).toHaveText("Outubro de 2026");
    await expect(
      page.getByRole("status").filter({ hasText: "Carregando Outubro de 2026" }),
    ).toHaveCount(1);
    expect(await indicators.boundingBox()).toEqual(before);

    release();
    await expectPeriod(page, "2026-10");
    expect((await indicators.boundingBox())?.y).toBe(before?.y);
  });
});

test.describe("Dashboard: conteúdo e coerência com o DTO", () => {
  test("seções na ordem planejada, com um h1 e títulos h2", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "Atenção financeira",
      "Indicadores de Novembro de 2026",
      "Fluxo financeiro",
      "Despesas por categoria",
      "Resultado do mês",
      "Transações recentes",
      "Próximos vencimentos",
      "Contas bancárias",
      "Cartões de crédito",
      "Metas financeiras",
      "Posição financeira",
    ]);
  });

  test("listas, contas, cartões, metas e posição mostram exatamente o DTO", async ({ page }) => {
    const data = dashboardOf("2026-11");
    await page.goto("/dashboard");

    const categories = region(page, "Despesas por categoria");
    const slices = categories.getByRole("listitem");
    await expect(slices).toHaveCount(data.categories.slices.length);
    for (const [index, slice] of data.categories.slices.entries()) {
      await expect(slices.nth(index)).toContainText(slice.name);
      await expect(slices.nth(index)).toContainText(money(slice.amountCents));
      await expect(slices.nth(index)).toContainText(formatPercent(slice.percent));
    }

    const transactions = region(page, "Transações recentes").getByRole("listitem");
    await expect(transactions).toHaveCount(data.recentTransactions.items.length);
    for (const [index, item] of data.recentTransactions.items.entries()) {
      await expect(transactions.nth(index)).toContainText(item.description);
    }
    await expect(region(page, "Transações recentes")).toContainText(
      `6 de ${data.recentTransactions.totalInPeriod} lançamentos`,
    );

    const upcoming = region(page, "Próximos vencimentos");
    // Cinco visíveis; o resto atrás de "Ver mais" (ADR-015).
    await expect(upcoming.getByRole("listitem")).toHaveCount(5);
    await upcoming.getByRole("button", { name: /^Ver mais/ }).click();
    await expect(upcoming.getByRole("listitem")).toHaveCount(data.upcoming.items.length);
    await expect(upcoming.getByRole("listitem").first()).toContainText("Vencido há 2 dias");
    await expect(upcoming).toContainText(money(data.upcoming.payableCents));
    await expect(upcoming).toContainText(money(data.upcoming.expectedIncomeCents));
    // Nenhuma ação falsa de pagamento: o único botão é o de expandir/recolher.
    await expect(upcoming.getByRole("button")).toHaveText(["Mostrar menos"]);

    const accounts = region(page, "Contas bancárias");
    for (const account of data.position.accounts) {
      await expect(accounts).toContainText(account.name);
      await expect(accounts).toContainText(money(account.balanceCents));
    }
    await expect(accounts).toContainText("Banco Exemplo");
    await expect(accounts).toContainText(money(data.position.accountsTotalCents));

    const cards = region(page, "Cartões de crédito");
    for (const card of data.position.cards) {
      await expect(cards).toContainText(card.name);
      await expect(cards).toContainText(money(card.availableCents));
    }
    await expect(cards.getByRole("progressbar")).toHaveCount(data.position.cards.length);

    const goals = region(page, "Metas financeiras");
    await expect(goals.getByRole("progressbar")).toHaveCount(data.position.goals.length);
    await expect(goals).toContainText("Concluída e superada");

    const position = region(page, "Posição financeira");
    await expect(position).toContainText(money(data.summary.netWorth.assetsCents));
    await expect(position).toContainText(money(-data.summary.netWorth.cardDebtCents));
    await expect(position).toContainText("Cálculo simplificado");
  });

  test("o fluxo de seis meses distingue mês sem histórico de zero", async ({ page }) => {
    await page.goto("/dashboard?period=2026-02");
    const flow = region(page, "Fluxo financeiro");
    await flow.getByRole("button", { name: "Ver dados em tabela" }).click();
    // Set/25 a Nov/25 estão antes do histórico (que começa em dez/2025).
    await expect(flow.getByText("Sem histórico neste mês").filter({ visible: true })).toHaveCount(
      3,
    );
    for (const month of dashboardOf("2026-02").cashFlow.months) {
      if (month.status === "no-history") continue;
      if (month.status === "future") continue;
      await expect(flow).toContainText(money(month.expenseCents));
    }
  });

  test("mês futuro: nada realizado, sem zeros enganosos, com previsões", async ({ page }) => {
    const data = dashboardOf("2026-12");
    await page.goto("/dashboard?period=2026-12");
    await expect(page.getByTestId("period-status")).toHaveText(
      "Mês futuro: só compromissos previstos",
    );
    await expect(region(page, "Receitas realizadas")).not.toContainText("R$ 0,00");
    await expect(region(page, "Receitas realizadas")).toContainText(
      money(data.summary.income.forecastCents),
    );
    await expect(region(page, "Resultado do mês")).toContainText("O mês ainda não começou");
    await expect(region(page, "Transações recentes")).toContainText(
      "O mês ainda não começou: não há lançamentos realizados.",
    );
    await expect(region(page, "Despesas por categoria")).toContainText("O mês ainda não começou");
    const flow = region(page, "Fluxo financeiro");
    await flow.getByRole("button", { name: "Ver dados em tabela" }).click();
    await expect(flow.getByRole("table")).toContainText("Mês futuro: nada realizado");
    await expect(region(page, "Saldo consolidado")).toContainText("o mês ainda não começou");
  });

  test("o link de transações leva a /transactions", async ({ page }) => {
    await page.goto("/dashboard");
    await region(page, "Transações recentes").getByRole("link", { name: "Ver todas" }).click();
    await expect(page).toHaveURL("/transactions");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Transações");
  });
});

test.describe("Dashboard: ocultação de valores", () => {
  /** Atributos que nunca podem levar valores monetários (ADR-008). */
  async function attributesWithMoney(page: Page): Promise<string[]> {
    return page.evaluate(
      (source) => {
        const pattern = new RegExp(source);
        const names = ["title", "aria-label", "aria-valuetext", "aria-description", "alt"];
        const found: string[] = [];
        for (const element of document.querySelectorAll("main *, [role=listbox] *")) {
          for (const name of names) {
            const value = element.getAttribute(name);
            if (value && pattern.test(value)) found.push(`${element.tagName}[${name}="${value}"]`);
          }
        }
        return found;
      },
      /R\$|\d+,\d{2}/.source,
    );
  }

  for (const period of ["2026-11", "2026-12", "2026-07"] as const) {
    test(`com a ocultação ativa, nenhum valor aparece (${period})`, async ({ page }) => {
      await seedStorage(page, { [KEYS.values]: "hidden" });
      await page.goto(`/dashboard?period=${period}`);
      await expectPeriod(page, period);

      const text = await page.locator("main").innerText();
      expect(text).not.toMatch(MONEY_PATTERN);
      expect(text).toContain("R$ •••••");
      // Percentuais continuam visíveis (ADR-008).
      expect(await attributesWithMoney(page)).toEqual([]);
      const ariaSnapshot = await page.locator("main").ariaSnapshot();
      expect(ariaSnapshot).not.toMatch(MONEY_PATTERN);
      expect(ariaSnapshot).toContain("Valor oculto");
    });
  }

  test("o botão do cabeçalho oculta e mostra tudo, sem recarregar", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.locator("main")).toContainText(
      money(dashboardOf("2026-11").summary.balance.cents),
    );
    await page.getByRole("button", { name: "Ocultar valores financeiros" }).first().click();
    await expect.poll(async () => page.locator("main").innerText()).not.toMatch(MONEY_PATTERN);
    expect(await attributesWithMoney(page)).toEqual([]);

    // A troca de período mantém a ocultação.
    await page.getByRole("button", { name: "Mês anterior: Outubro de 2026" }).click();
    await expectPeriod(page, "2026-10");
    expect(await page.locator("main").innerText()).not.toMatch(MONEY_PATTERN);

    await page.getByRole("button", { name: "Ocultar valores financeiros" }).first().click();
    await expect(page.locator("main")).toContainText(
      money(dashboardOf("2026-10").summary.balance.cents),
    );
  });

  test("mesmo com valores visíveis, nenhum atributo leva valores", async ({ page }) => {
    await page.goto("/dashboard");
    await expectPeriod(page, "2026-11");
    expect(await attributesWithMoney(page)).toEqual([]);
  });
});

test.describe("Dashboard: responsividade e temas", () => {
  for (const width of WIDTHS) {
    for (const theme of ["dark", "light"] as const) {
      test(`${width}px, tema ${theme}: sem scroll horizontal e sem estouros`, async ({ page }) => {
        const errors = collectErrors(page);
        await seedStorage(page, { [KEYS.theme]: theme });
        await page.setViewportSize({ width, height: 900 });

        for (const period of ["2026-11", "2026-12"] as const) {
          await page.goto(`/dashboard?period=${period}`);
          await expectPeriod(page, period);
          await expectNoHorizontalScroll(page);
          // Nenhum card corta o conteúdo (a tabela do fluxo rola dentro da própria região).
          const overflowing = await page
            .locator('main [data-slot="card"], main section')
            .evaluateAll((elements) =>
              elements
                .filter((element) => element.scrollWidth > element.clientWidth + 1)
                .map((element) => element.textContent?.slice(0, 40)),
            );
          expect(overflowing).toEqual([]);
        }
        expect(errors).toEqual([]);
      });
    }
  }

  // Regressão (03-D): em 360px o nome do mês era cortado no Select.
  for (const width of [360, 390] as const) {
    test(`${width}px: o Select mostra o nome completo de todos os meses, sem corte`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 780 });
      for (const month of dashboardOf("2026-11").navigation.options) {
        await page.goto(`/dashboard?period=${month}`);
        const select = page.getByRole("combobox", { name: "Período" });
        await expect(select).toHaveText(formatMonthYear(month));
        const clipped = await select
          .locator('[data-slot="select-value"]')
          .evaluate((value) => value.scrollWidth - value.clientWidth);
        expect(clipped, formatMonthYear(month)).toBeLessThanOrEqual(0);
        // Os botões continuam no lugar e com o nome completo do mês vizinho.
        await expect(page.getByRole("button", { name: /^Mês anterior/ })).toBeVisible();
        await expect(page.getByRole("button", { name: /^Próximo mês/ })).toBeVisible();
        await expectNoHorizontalScroll(page);
      }
    });
  }

  test("os cards usam os tokens de cada tema e trocam ao vivo", async ({ page }) => {
    await page.goto("/dashboard");
    const card = region(page, "Resultado do mês");
    const income = region(page, "Receitas realizadas").locator('[data-slot="money"]').first();

    await expect(card).toHaveCSS("background-color", "rgb(27, 27, 35)"); // --surface escuro
    await expect(income).toHaveCSS("color", "rgb(111, 207, 151)"); // --success escuro

    await page.getByRole("button", { name: "Tema da interface" }).click();
    await page.getByRole("menuitemradio", { name: "Claro" }).click();
    await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)"); // --surface claro
    await expect(income).toHaveCSS("color", "rgb(29, 115, 72)"); // --success claro
  });
});

test.describe("Dashboard: teclado", () => {
  // Regressão (03-D, WCAG 2.2 — 2.4.11): voltando com Shift+Tab, botões da legenda
  // da rosca ficavam inteiros embaixo do cabeçalho fixo.
  for (const [width, height] of [
    [1280, 800],
    [360, 780],
  ] as const) {
    test(`${width}px: o foco nunca fica embaixo do cabeçalho fixo`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/dashboard");
      await expectPeriod(page, "2026-11");
      await page.waitForTimeout(700); // gráficos desenhados
      // Começa no último elemento focável e volta até o topo.
      await page.evaluate(() => {
        const focusable = document.querySelectorAll<HTMLElement>(
          "main a, main button, main [tabindex='0']",
        );
        focusable[focusable.length - 1]?.focus();
      });
      const obscured: string[] = [];
      let checked = 0;
      for (let step = 0; step < 70; step++) {
        await page.keyboard.press("Shift+Tab");
        const state = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element?.closest("main")) return null;
          const box = element.getBoundingClientRect();
          const header = document.querySelector("header")?.getBoundingClientRect();
          return {
            name: (element.getAttribute("aria-label") ?? element.textContent ?? "").slice(0, 30),
            top: box.top,
            headerBottom: header?.bottom ?? 0,
          };
        });
        if (!state) continue;
        checked++;
        if (state.top < state.headerBottom) obscured.push(`${state.name} (${state.top})`);
      }
      expect(checked).toBeGreaterThan(20);
      expect(obscured).toEqual([]);
    });
  }

  test("troca de mês pelos botões e pelo Select só com o teclado", async ({ page }) => {
    await page.goto("/dashboard");
    await expectPeriod(page, "2026-11");

    const previous = page.getByRole("button", { name: "Mês anterior: Outubro de 2026" });
    await previous.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/period=2026-10$/);
    await expectPeriod(page, "2026-10");

    // A ordem de foco segue a leitura: anterior → Select → próximo.
    await page.keyboard.press("Tab");
    const select = page.getByRole("combobox", { name: "Período" });
    await expect(select).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    // O Radix move o foco para a opção selecionada logo depois de abrir; uma
    // seta enviada antes disso se perde. Espera o foco, como uma pessoa faria.
    await expect(page.getByRole("option", { name: "Outubro de 2026" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("option", { name: "Novembro de 2026" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/period=2026-11$/);
    await expectPeriod(page, "2026-11");
    await expect(select).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Próximo mês: Dezembro de 2026" })).toBeFocused();
    const outline = await page.evaluate(
      () => getComputedStyle(document.activeElement as Element).outlineStyle,
    );
    expect(outline).not.toBe("none");
  });

  test("a alternativa textual do fluxo e o link de transações funcionam pelo teclado", async ({
    page,
  }) => {
    // Desde a 03-C, em 360px a tabela vira uma lista empilhada, sem rolagem
    // horizontal; no tablet e no desktop a tabela continua numa região focável.
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/dashboard");
    const flow = region(page, "Fluxo financeiro");
    const toggle = flow.getByRole("button", { name: "Ver dados em tabela" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(flow.getByRole("list", { name: /Fluxo financeiro mês a mês/ })).toBeVisible();

    await page.setViewportSize({ width: 768, height: 900 });
    const scroller = page.getByRole("region", { name: "Fluxo financeiro dos últimos seis meses" });
    await expect(scroller).toBeVisible();
    await scroller.focus();
    await expect(scroller).toBeFocused();

    const link = region(page, "Transações recentes").getByRole("link", { name: "Ver todas" });
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/transactions");
  });
});
