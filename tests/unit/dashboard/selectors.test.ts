import { describe, expect, it } from "vitest";

import { selectCashFlow } from "@/features/dashboard/selectors/cash-flow";
import { selectCategoryBreakdown } from "@/features/dashboard/selectors/categories";
import {
  buildDashboard,
  resolveDashboardPeriod,
} from "@/features/dashboard/selectors/build-dashboard";
import { selectPosition } from "@/features/dashboard/selectors/position";
import { selectSummary } from "@/features/dashboard/selectors/summary";
import {
  compareRecentFirst,
  selectRecentTransactions,
} from "@/features/dashboard/selectors/transactions";
import { compareUpcoming, selectUpcoming } from "@/features/dashboard/selectors/upcoming";
import type { UpcomingItem } from "@/features/dashboard/types/dashboard";

import {
  accountExpense,
  cardExpense,
  commitment,
  contextFor,
  createDataset,
  income,
  transfer,
} from "./fixtures";

/*
 * Conjunto mínimo com referência em 15/03/2026 (cartão fecha dia 10 e vence dia 17).
 * - Jan e fev: salário 3.000 e aluguel 1.000.
 * - Março até o dia 15: salário 3.300, aluguel 1.000, compras no cartão em 6
 *   categorias até o dia 9 (fatura que fecha em 10/03) e mais uma no dia 12 (fatura
 *   aberta), além de um aporte de 200 na poupança.
 * - Compromissos: aluguel de março (quitado), água de fevereiro (vencida), energia,
 *   bônus (receita) e aluguel de abril.
 */
const dataset = createDataset({
  transactions: [
    income("jan-salary", "2026-01-05", 300_000),
    accountExpense("jan-rent", "2026-01-07", 100_000, "housing"),
    income("feb-salary", "2026-02-05", 300_000),
    accountExpense("feb-rent", "2026-02-07", 100_000, "housing"),
    cardExpense("mar-food", "2026-03-02", 40_000, "food"),
    cardExpense("mar-transport", "2026-03-03", 15_000, "transport"),
    cardExpense("mar-health", "2026-03-04", 12_000, "health"),
    income("mar-salary", "2026-03-05", 330_000),
    cardExpense("mar-leisure", "2026-03-06", 9_000, "leisure"),
    accountExpense("mar-rent", "2026-03-07", 100_000, "housing"),
    cardExpense("mar-shopping", "2026-03-08", 9_000, "shopping"),
    cardExpense("mar-education", "2026-03-09", 3_000, "education"),
    transfer("mar-savings", "2026-03-09", 20_000),
    cardExpense("mar-food-late", "2026-03-12", 5_000, "food"),
  ],
  commitments: [
    commitment("rent-2026-03", "2026-03-07", 100_000, { settledByTransactionId: "mar-rent" }),
    commitment("water-2026-02", "2026-02-20", 8_000),
    commitment("energy-2026-03", "2026-03-24", 12_000),
    commitment("bonus-2026-03", "2026-03-28", 50_000, { flow: "income", categoryId: "salary" }),
    commitment("rent-2026-04", "2026-04-07", 100_000),
  ],
  goals: [
    {
      id: "goal",
      name: "Meta de teste",
      targetCents: 100_000,
      deadline: "2026-12",
      accountId: "savings",
    },
  ],
});

const march = contextFor(dataset, "2026-03");

describe("selectSummary", () => {
  it("separa saldo, patrimônio, resultado e previsto (mês atual)", () => {
    const summary = selectSummary(march);
    // Conta: 1.000 + 3.000 − 1.000 + 3.000 − 1.000 + 3.300 − 1.000 − 200 = 7.100; poupança: 700.
    expect(summary.balance).toEqual({
      cents: 780_000,
      accountCount: 2,
      date: "2026-03-15",
      variation: { cents: 230_000, since: "2026-02-28" },
    });
    expect(summary.netWorth).toEqual({
      cents: 687_000,
      assetsCents: 780_000,
      cardDebtCents: 93_000,
      date: "2026-03-15",
    });
    expect(summary.income).toEqual({
      realizedCents: 330_000,
      forecastCents: 50_000,
      comparison: {
        status: "available",
        window: { start: "2026-02-01", end: "2026-02-15" },
        previousCents: 300_000,
        changePercent: 10,
      },
    });
    expect(summary.expenses).toMatchObject({
      realizedCents: 193_000,
      forecastCents: 12_000,
      paidByAccountCents: 100_000,
      paidByCardCents: 93_000,
      comparison: { status: "available", previousCents: 100_000, changePercent: 93 },
    });
    expect(summary.result).toEqual({ cents: 137_000 });
    expect(summary.nextInvoice).toMatchObject({
      id: "card:2026-03-17",
      cardName: "Cartão de teste",
      status: "closed",
      totalCents: 88_000,
      remainingCents: 88_000,
    });
  });

  it("mês passado: compara com o mês anterior inteiro", () => {
    const summary = selectSummary(contextFor(dataset, "2026-02"));
    expect(summary.balance.date).toBe("2026-02-28");
    expect(summary.income.comparison).toMatchObject({ status: "available", changePercent: 0 });
    expect(summary.expenses.comparison).toMatchObject({
      status: "available",
      window: { start: "2026-01-01", end: "2026-01-31" },
    });
    // A água venceu em fevereiro e não foi paga até o fim do mês.
    expect(summary.expenses.forecastCents).toBe(8_000);
    expect(summary.nextInvoice).toBeNull();
  });

  it("primeiro mês do histórico: sem comparação, mas com variação do saldo", () => {
    const summary = selectSummary(contextFor(dataset, "2026-01"));
    expect(summary.income.comparison).toEqual({ status: "unavailable", reason: "no-history" });
    expect(summary.balance.variation).toEqual({ cents: 200_000, since: "2025-12-31" });
  });

  it("mês futuro: nada realizado, só o previsto, e o saldo de hoje", () => {
    const summary = selectSummary(contextFor(dataset, "2026-04"));
    expect(summary.income.realizedCents).toBe(0);
    expect(summary.expenses.realizedCents).toBe(0);
    expect(summary.expenses.forecastCents).toBe(100_000);
    expect(summary.result.cents).toBe(0);
    expect(summary.balance).toMatchObject({ cents: 780_000, date: "2026-03-15", variation: null });
    expect(summary.expenses.comparison).toEqual({
      status: "unavailable",
      reason: "future-period",
    });
  });

  it("anterior zerado: sem base de comparação", () => {
    const noJanuaryExpenses = createDataset({
      transactions: [
        income("jan", "2026-01-05", 100_000),
        accountExpense("feb", "2026-02-07", 5_000),
      ],
    });
    expect(selectSummary(contextFor(noJanuaryExpenses, "2026-02")).expenses.comparison).toEqual({
      status: "no-base",
      window: { start: "2026-01-01", end: "2026-01-31" },
    });
  });
});

describe("selectCashFlow", () => {
  it("seis meses até o selecionado, sem inventar valores antes do histórico", () => {
    expect(selectCashFlow(march).months).toEqual([
      { month: "2025-10", status: "no-history" },
      { month: "2025-11", status: "no-history" },
      { month: "2025-12", status: "no-history" },
      {
        month: "2026-01",
        status: "complete",
        incomeCents: 300_000,
        expenseCents: 100_000,
        resultCents: 200_000,
      },
      {
        month: "2026-02",
        status: "complete",
        incomeCents: 300_000,
        expenseCents: 100_000,
        resultCents: 200_000,
      },
      {
        month: "2026-03",
        status: "partial",
        incomeCents: 330_000,
        expenseCents: 193_000,
        resultCents: 137_000,
      },
    ]);
  });

  it("atravessa a virada do ano e marca o mês futuro", () => {
    const months = selectCashFlow(contextFor(dataset, "2026-04")).months;
    expect(months.map((month) => [month.month, month.status])).toEqual([
      ["2025-11", "no-history"],
      ["2025-12", "no-history"],
      ["2026-01", "complete"],
      ["2026-02", "complete"],
      ["2026-03", "partial"],
      ["2026-04", "future"],
    ]);
    expect(months.at(-1)).toMatchObject({ incomeCents: 0, expenseCents: 0 });
  });
});

describe("selectCategoryBreakdown", () => {
  it("agrupa a partir da 6ª categoria em “Outros”, com percentuais que somam 100", () => {
    const breakdown = selectCategoryBreakdown(march);
    expect(breakdown.totalCents).toBe(193_000);
    expect(breakdown.slices.map((slice) => [slice.key, slice.amountCents, slice.percent])).toEqual([
      ["housing", 100_000, 52],
      ["food", 45_000, 23],
      ["transport", 15_000, 8],
      ["health", 12_000, 6],
      // Empate em 90,00: "Compras" vem antes de "Lazer" pelo nome.
      ["shopping", 9_000, 5],
      ["other", 12_000, 6],
    ]);
    expect(breakdown.slices.at(-1)).toMatchObject({
      kind: "other",
      name: "Outros",
      categoryIds: ["leisure", "education"],
    });
    expect(breakdown.slices.reduce((sum, slice) => sum + slice.percent, 0)).toBe(100);
  });

  it("até 6 categorias aparecem todas, sem “Outros”", () => {
    const breakdown = selectCategoryBreakdown(contextFor(dataset, "2026-02"));
    expect(breakdown.slices).toEqual([
      {
        key: "housing",
        kind: "category",
        name: "Moradia",
        amountCents: 100_000,
        percent: 100,
        categoryIds: ["housing"],
      },
    ]);
  });

  it("período sem despesas → vazio, sem fatias inventadas", () => {
    expect(selectCategoryBreakdown(contextFor(dataset, "2026-04"))).toEqual({
      totalCents: 0,
      slices: [],
    });
    expect(selectCategoryBreakdown(contextFor(createDataset(), "2026-03"))).toEqual({
      totalCents: 0,
      slices: [],
    });
  });
});

describe("selectRecentTransactions", () => {
  it("lista do mais recente para o mais antigo, desempatando pelo id", () => {
    const recent = selectRecentTransactions(march);
    expect(recent.totalInPeriod).toBe(10);
    expect(recent.items.map((item) => item.id)).toEqual([
      "mar-food-late",
      "mar-education",
      "mar-savings",
      "mar-shopping",
      "mar-rent",
      "mar-leisure",
    ]);
  });

  it("descreve tipo, categoria e contas de cada movimento", () => {
    const [late, , savings, , rent] = selectRecentTransactions(march).items;
    expect(late).toMatchObject({
      kind: "expense",
      flow: "expense",
      categoryName: "Alimentação",
      from: "Cartão de teste",
      to: null,
      amountCents: 5_000,
    });
    expect(savings).toMatchObject({
      kind: "transfer",
      flow: "transfer",
      categoryName: null,
      from: "Conta de teste",
      to: "Poupança de teste",
    });
    expect(rent).toMatchObject({ from: "Conta de teste", categoryName: "Moradia" });
  });

  it("mês sem lançamentos realizados → lista vazia", () => {
    expect(selectRecentTransactions(contextFor(dataset, "2026-04"))).toEqual({
      items: [],
      totalInPeriod: 0,
    });
  });

  it("ordena de forma estável", () => {
    const a = income("a", "2026-03-05", 1);
    const b = income("b", "2026-03-05", 1);
    const older = income("c", "2026-03-04", 1);
    expect([older, b, a].sort(compareRecentFirst).map((t) => t.id)).toEqual(["a", "b", "c"]);
  });
});

describe("selectUpcoming", () => {
  it("inclui vencidos, faturas em aberto e compromissos até o horizonte", () => {
    const upcoming = selectUpcoming(march);
    expect(upcoming.horizon).toBe("2026-04-14");
    expect(
      upcoming.items.map((item) => [
        item.id,
        item.kind,
        item.status,
        item.daysUntilDue,
        item.amountCents,
      ]),
    ).toEqual([
      ["water-2026-02", "commitment", "overdue", -23, 8_000],
      ["card:2026-03-17", "invoice", "due-soon", 2, 88_000],
      ["energy-2026-03", "commitment", "scheduled", 9, 12_000],
      ["bonus-2026-03", "commitment", "scheduled", 13, 50_000],
      ["rent-2026-04", "commitment", "scheduled", 23, 100_000],
      // A fatura aberta (5,00) vence em 17/04, depois do horizonte.
    ]);
    expect(upcoming.payableCents).toBe(208_000);
    expect(upcoming.expectedIncomeCents).toBe(50_000);
  });

  it("não lista o que já foi quitado", () => {
    expect(selectUpcoming(march).items.some((item) => item.id === "rent-2026-03")).toBe(false);
  });

  it("ordena por vencimento, depois pelo maior valor, depois pelo id", () => {
    const item = (
      id: string,
      dueDate: "2026-03-20" | "2026-03-21",
      amountCents: number,
    ): UpcomingItem => ({
      kind: "commitment",
      id,
      dueDate,
      amountCents,
      status: "scheduled",
      daysUntilDue: 5,
      flow: "expense",
      description: id,
      categoryName: "Moradia",
      accountName: "Conta",
    });
    const items = [
      item("late", "2026-03-21", 900),
      item("b", "2026-03-20", 100),
      item("a", "2026-03-20", 100),
      item("big", "2026-03-20", 500),
    ];
    expect(items.sort(compareUpcoming).map((i) => i.id)).toEqual(["big", "a", "b", "late"]);
  });
});

describe("selectPosition", () => {
  it("mostra contas, cartões e metas na data de corte", () => {
    const position = selectPosition(march);
    expect(position.accounts.map((account) => [account.id, account.balanceCents])).toEqual([
      ["checking", 710_000],
      ["savings", 70_000],
    ]);
    expect(position.accountsTotalCents).toBe(780_000);
    expect(position.cards[0]).toMatchObject({
      usedCents: 93_000,
      availableCents: 407_000,
      utilization: { status: "in-progress", percent: 18 },
      nextInvoice: { id: "card:2026-03-17" },
    });
    expect(position.goals[0]).toMatchObject({
      currentCents: 70_000,
      accountName: "Poupança de teste",
      progress: { status: "in-progress", percent: 70 },
    });
  });
});

describe("buildDashboard", () => {
  it("resolve o período pedido e cai no mês da referência quando ele é inválido", () => {
    expect(resolveDashboardPeriod(dataset, "2026-02")).toBe("2026-02");
    expect(resolveDashboardPeriod(dataset, "2027-01")).toBe("2026-03");
    expect(resolveDashboardPeriod(dataset, undefined)).toBe("2026-03");
  });

  it("todas as seções saem do mesmo período e da mesma data de corte", () => {
    const data = buildDashboard(dataset, "2026-03");
    expect(data.period.cutoff).toBe("2026-03-15");
    expect(data.navigation).toMatchObject({ previous: "2026-02", next: "2026-04" });
    expect(data.summary.balance.date).toBe(data.position.date);
    expect(data.summary.expenses.realizedCents).toBe(data.categories.totalCents);
    // O DTO atravessa a fronteira Server → Client sem perder nada.
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
  });

  it("rejeita períodos fora do intervalo e conjuntos de dados incoerentes", () => {
    expect(() => buildDashboard(dataset, "2026-05")).toThrow(RangeError);
    expect(() => buildDashboard({ ...dataset, asOf: "2025-12-31" }, "2026-01")).toThrow(RangeError);
    expect(() =>
      buildDashboard({ ...dataset, coverage: { start: "2025-12", end: "2026-04" } }, "2026-01"),
    ).toThrow(RangeError);
  });
});
