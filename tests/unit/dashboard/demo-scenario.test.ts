import { describe, expect, it } from "vitest";

import { isDateWithin, listMonths, type YearMonth } from "@/lib/dates";
import { subtractCents, sumCents } from "@/lib/money";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { flowTotals, netWorthAt } from "@/features/dashboard/lib/ledger";
import { previousMonthEnd, realizedRange } from "@/features/dashboard/lib/period";
import {
  buildDashboard,
  resolveDashboardPeriod,
} from "@/features/dashboard/selectors/build-dashboard";
import type { DashboardData } from "@/features/dashboard/types/dashboard";

/*
 * O cenário demonstrativo de ponta a ponta: valores concretos de alguns meses e as
 * verificações cruzadas entre indicadores, em todos os 13 meses navegáveis.
 * Os valores esperados foram conferidos à mão a partir das tabelas de `scenario.ts`.
 */

const dataset = getDemoDataset();
const months = listMonths(dataset.coverage);
const dashboards = new Map(months.map((month) => [month, buildDashboard(dataset, month)]));

function dashboardOf(month: YearMonth): DashboardData {
  const data = dashboards.get(month);
  if (!data) throw new Error(month);
  return data;
}

describe("verificações cruzadas (todos os meses)", () => {
  it.each(months)("%s: soma das contas = saldo consolidado", (month) => {
    const data = dashboardOf(month);
    const accounts = sumCents(data.position.accounts.map((account) => account.balanceCents));
    expect(accounts).toBe(data.summary.balance.cents);
    expect(data.position.accountsTotalCents).toBe(data.summary.balance.cents);
    expect(data.summary.netWorth.assetsCents).toBe(data.summary.balance.cents);
  });

  it.each(months)("%s: despesas do card = total da rosca = barra do mês", (month) => {
    const data = dashboardOf(month);
    const bar = data.cashFlow.months.at(-1);
    expect(data.categories.totalCents).toBe(data.summary.expenses.realizedCents);
    expect(sumCents(data.categories.slices.map((slice) => slice.amountCents))).toBe(
      data.categories.totalCents,
    );
    expect(bar).toMatchObject({
      month,
      incomeCents: data.summary.income.realizedCents,
      expenseCents: data.summary.expenses.realizedCents,
      resultCents: data.summary.result.cents,
    });
  });

  it.each(months)("%s: resultado = receitas − despesas; despesas = conta + cartão", (month) => {
    const { summary } = dashboardOf(month);
    expect(summary.result.cents).toBe(
      subtractCents(summary.income.realizedCents, summary.expenses.realizedCents),
    );
    expect(summary.expenses.realizedCents).toBe(
      summary.expenses.paidByAccountCents + summary.expenses.paidByCardCents,
    );
  });

  it.each(months)("%s: percentuais das categorias somam 100 (ou não há fatias)", (month) => {
    const { categories } = dashboardOf(month);
    const total = categories.slices.reduce((sum, slice) => sum + slice.percent, 0);
    expect(categories.slices.length === 0 ? 0 : total).toBe(categories.totalCents === 0 ? 0 : 100);
  });

  it.each(months)("%s: variação do saldo = receitas − despesas na conta − faturas", (month) => {
    const data = dashboardOf(month);
    const variation = data.summary.balance.variation;
    if (data.period.status === "future") {
      expect(variation).toBeNull();
      return;
    }
    const totals = flowTotals(
      dataset.transactions,
      realizedRange(data.period, dataset.historyStart),
    );
    expect(variation?.cents).toBe(
      totals.incomeCents - totals.expensePaidByAccountCents - totals.invoicePaymentCents,
    );
  });

  it.each(months)("%s: variação do patrimônio líquido = resultado do mês", (month) => {
    const data = dashboardOf(month);
    if (data.period.status === "future") return;
    const before = netWorthAt(dataset, previousMonthEnd(data.period));
    expect(subtractCents(data.summary.netWorth.cents, before.netWorthCents)).toBe(
      data.summary.result.cents,
    );
  });

  it.each(months)("%s: patrimônio = saldo − limite utilizado dos cartões", (month) => {
    const { summary, position } = dashboardOf(month);
    const used = sumCents(position.cards.map((card) => card.usedCents));
    expect(summary.netWorth.cardDebtCents).toBe(used);
    expect(summary.netWorth.cents).toBe(subtractCents(summary.balance.cents, used));
  });

  it.each(months)("%s: a próxima fatura tem o mesmo valor no card e na lista", (month) => {
    const { summary, upcoming, position } = dashboardOf(month);
    const next = summary.nextInvoice;
    if (next === null) return;
    const listed = upcoming.items.find((item) => item.id === next.id);
    if (listed) expect(listed.amountCents).toBe(next.remainingCents);
    const card = position.cards.find((each) => each.id === next.cardId);
    expect(card?.nextInvoice).toEqual(next);
  });

  it.each(months)("%s: o previsto do mês está todo na lista de vencimentos", (month) => {
    const { summary, upcoming, period } = dashboardOf(month);
    const inMonth = upcoming.items.filter(
      (item) => item.kind === "commitment" && isDateWithin(item.dueDate, period),
    );
    const byFlow = (flow: "income" | "expense") =>
      sumCents(
        inMonth
          .filter((item) => item.kind === "commitment" && item.flow === flow)
          .map((i) => i.amountCents),
      );
    expect(byFlow("income")).toBe(summary.income.forecastCents);
    expect(byFlow("expense")).toBe(summary.expenses.forecastCents);
  });

  it.each(months)("%s: as barras do gráfico batem com os cards de cada mês", (month) => {
    for (const bar of dashboardOf(month).cashFlow.months) {
      const other = dashboards.get(bar.month);
      if (bar.status === "no-history" || bar.status === "future" || !other) continue;
      expect(bar.incomeCents).toBe(other.summary.income.realizedCents);
      expect(bar.expenseCents).toBe(other.summary.expenses.realizedCents);
    }
  });
});

describe("novembro de 2026 (mês atual, corte em 26/11)", () => {
  const data = dashboardOf("2026-11");

  it("abre por padrão no mês da data de referência", () => {
    expect(resolveDashboardPeriod(dataset, undefined)).toBe("2026-11");
    expect(data.period).toMatchObject({ status: "current", cutoff: "2026-11-26" });
    expect(data.navigation).toMatchObject({ previous: "2026-10", next: "2026-12" });
  });

  it("indicadores", () => {
    expect(data.summary.balance).toEqual({
      cents: 4_765_415,
      accountCount: 4,
      date: "2026-11-26",
      variation: { cents: 267_635, since: "2026-10-31" },
    });
    expect(data.summary.netWorth).toMatchObject({ cents: 4_525_180, cardDebtCents: 240_235 });
    // Salário de 05/11. A renda extra de 30/11 ainda é só prevista.
    expect(data.summary.income).toEqual({
      realizedCents: 830_000,
      forecastCents: 110_000,
      comparison: {
        status: "available",
        window: { start: "2026-10-01", end: "2026-10-26" },
        previousCents: 830_000,
        changePercent: 0,
      },
    });
    // Previsto: energia (vencida em 24/11, não paga) + internet (28/11).
    expect(data.summary.expenses).toEqual({
      realizedCents: 580_500,
      forecastCents: 35_680,
      paidByAccountCents: 344_600,
      paidByCardCents: 235_900,
      comparison: {
        status: "available",
        window: { start: "2026-10-01", end: "2026-10-26" },
        previousCents: 612_345,
        changePercent: -5,
      },
    });
    expect(data.summary.result.cents).toBe(249_500);
    expect(data.summary.nextInvoice).toMatchObject({
      id: "card-main:2026-12-05",
      cardName: "Cartão principal",
      status: "open",
      closingDate: "2026-11-27",
      remainingCents: 237_055,
    });
  });

  it("despesas por categoria", () => {
    expect(data.categories.totalCents).toBe(580_500);
    expect(data.categories.slices.map((s) => [s.name, s.amountCents, s.percent])).toEqual([
      ["Moradia", 258_000, 44],
      ["Alimentação", 154_210, 27],
      ["Compras", 45_990, 8],
      ["Saúde", 45_880, 8],
      ["Educação", 29_000, 5],
      ["Outros", 47_420, 8],
    ]);
    // Energia não paga e internet ainda não vencida: "Contas da casa" não aparece.
    expect(data.categories.slices.at(-1)?.categoryIds).toEqual([
      "cat-transport",
      "cat-leisure",
      "cat-subscriptions",
    ]);
  });

  it("fluxo dos seis meses", () => {
    expect(data.cashFlow.months.map((m) => [m.month, m.status])).toEqual([
      ["2026-06", "complete"],
      ["2026-07", "complete"],
      ["2026-08", "complete"],
      ["2026-09", "complete"],
      ["2026-10", "complete"],
      ["2026-11", "partial"],
    ]);
    // Julho fecha negativo por causa do notebook comprado no cartão.
    expect(data.cashFlow.months[1]).toMatchObject({ expenseCents: 880_845, resultCents: -38_753 });
  });

  it("transações recentes", () => {
    expect(data.recentTransactions.totalInPeriod).toBe(27);
    expect(data.recentTransactions.items.map((t) => [t.date, t.description, t.from])).toEqual([
      ["2026-11-25", "Sacolão da Esquina", "Cartão principal"],
      ["2026-11-23", "Feira livre", "Carteira"],
      ["2026-11-22", "Delivery Bom Prato", "Cartão principal"],
      ["2026-11-21", "Tênis de corrida", "Cartão principal"],
      ["2026-11-20", "Armazenamento em nuvem", "Cartão virtual"],
      ["2026-11-20", "Curso de idiomas", "Conta corrente"],
    ]);
  });

  it("próximos vencimentos", () => {
    expect(data.upcoming.horizon).toBe("2026-12-26");
    expect(data.upcoming.items.slice(0, 5).map((i) => [i.id, i.status, i.daysUntilDue])).toEqual([
      ["commitment-electricity-2026-11", "overdue", -2],
      ["commitment-internet-2026-11", "due-soon", 2],
      ["commitment-freelance-2026-11", "due-soon", 4],
      ["commitment-salary-2026-12", "scheduled", 9],
      ["card-main:2026-12-05", "scheduled", 9],
    ]);
    expect(data.upcoming.items).toHaveLength(11);
    expect(data.upcoming.payableCents).toBe(626_685);
    expect(data.upcoming.expectedIncomeCents).toBe(940_000);
  });

  it("contas, cartões e metas", () => {
    expect(data.position.accounts.map((a) => [a.name, a.balanceCents])).toEqual([
      ["Conta corrente", 1_964_680],
      ["Carteira", 33_600],
      ["Reserva de emergência", 2_287_135],
      ["Viagem", 480_000],
    ]);
    expect(data.position.cards.map((c) => [c.name, c.usedCents, c.utilization.percent])).toEqual([
      ["Cartão principal", 237_055, 29],
      ["Cartão virtual", 3_180, 2],
    ]);
    expect(data.position.goals.map((g) => [g.name, g.progress.status, g.progress.percent])).toEqual(
      [
        ["Reserva de emergência", "exceeded", 103],
        ["Viagem de férias", "in-progress", 80],
      ],
    );
  });
});

describe("outros meses do cenário", () => {
  it("dezembro de 2026 (futuro): nada realizado, só previsto, sem inventar valores", () => {
    const data = dashboardOf("2026-12");
    expect(data.period).toMatchObject({ status: "future", cutoff: "2026-11-26" });
    expect(data.summary.income).toMatchObject({ realizedCents: 0, forecastCents: 830_000 });
    expect(data.summary.expenses).toMatchObject({ realizedCents: 0, forecastCents: 362_760 });
    expect(data.summary.balance).toMatchObject({ cents: 4_765_415, variation: null });
    expect(data.categories.slices).toEqual([]);
    expect(data.recentTransactions.items).toEqual([]);
    expect(data.cashFlow.months.at(-1)).toMatchObject({ month: "2026-12", status: "future" });
    expect(data.upcoming.horizon).toBe("2026-12-31");
    expect(data.navigation.next).toBeNull();
  });

  it("outubro de 2026 (passado): mês fechado e os vencimentos vistos de 31/10", () => {
    const data = dashboardOf("2026-10");
    expect(data.period).toMatchObject({ status: "past", cutoff: "2026-10-31" });
    expect(data.summary.income.realizedCents).toBe(842_931);
    expect(data.summary.expenses.realizedCents).toBe(632_660);
    expect(data.summary.expenses.comparison).toMatchObject({ changePercent: 8 });
    expect(data.summary.nextInvoice).toMatchObject({
      id: "card-main:2026-11-05",
      status: "closed",
    });
    // A energia de novembro ainda não tinha vencido em 31/10.
    expect(
      data.upcoming.items.find((i) => i.id === "commitment-electricity-2026-11"),
    ).toMatchObject({ status: "scheduled" });
  });

  it("agosto de 2026: o saldo cai enquanto o resultado é positivo", () => {
    // A fatura do notebook (compra de julho) é paga em agosto: reduz o saldo, mas a
    // despesa já foi contada em julho. Saldo e resultado são grandezas diferentes.
    const data = dashboardOf("2026-08");
    expect(data.summary.result.cents).toBe(279_207);
    expect(data.summary.balance.variation?.cents).toBe(-41_973);
  });

  it("dezembro de 2025 (primeiro mês): sem comparação e com meses sem histórico no gráfico", () => {
    const data = dashboardOf("2025-12");
    expect(data.summary.income.comparison).toEqual({ status: "unavailable", reason: "no-history" });
    expect(data.summary.balance.variation).toEqual({ cents: 436_795, since: "2025-11-30" });
    expect(data.cashFlow.months.filter((m) => m.status === "no-history")).toHaveLength(5);
    expect(data.navigation.previous).toBeNull();
  });
});
