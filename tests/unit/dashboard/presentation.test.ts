import { describe, expect, it } from "vitest";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import {
  ACCOUNT_KIND_LABELS,
  RESULT_LABELS,
  TRANSACTION_KIND_LABELS,
  describeAttention,
  describeCashFlowMonth,
  describeComparison,
  describeDue,
  describeGoalStatus,
  describePeriodStatus,
  describeTransactionAccount,
  describeWindow,
  resultTone,
} from "@/features/dashboard/lib/presentation";
import { buildDashboard } from "@/features/dashboard/selectors/build-dashboard";
import type {
  Attention,
  AttentionGroup,
  CashFlowMonth,
  RecentTransaction,
  UpcomingItem,
} from "@/features/dashboard/types/dashboard";

/*
 * Textos de interface derivados do DTO (ADR-014). Eles não calculam números, só
 * escolhem palavras; por isso nunca podem conter valores monetários.
 */

const dataset = getDemoDataset();
const november = buildDashboard(dataset, "2026-11");
const october = buildDashboard(dataset, "2026-10");
const december = buildDashboard(dataset, "2026-12");

describe("situação do período", () => {
  it("descreve passado, atual e futuro", () => {
    expect(describePeriodStatus(october.period)).toBe("Mês encerrado");
    expect(describePeriodStatus(november.period)).toBe("Mês atual, realizado até 26/11");
    expect(describePeriodStatus(december.period)).toBe("Mês futuro: só compromissos previstos");
  });
});

describe("comparação com o mês anterior", () => {
  it("mês atual: mesmo intervalo de dias, despesa em queda é favorável", () => {
    const view = describeComparison(november.summary.expenses.comparison, "expense");
    expect(view).toEqual({
      kind: "change",
      trend: "down",
      favorable: true,
      changeText: "−5%",
      windowText: "01/10 a 26/10",
    });
  });

  it("variação zero é estável e neutra", () => {
    expect(describeComparison(november.summary.income.comparison, "income")).toMatchObject({
      trend: "flat",
      favorable: null,
      changeText: "Estável",
    });
  });

  it("mês encerrado compara com o mês anterior inteiro, por extenso", () => {
    expect(describeComparison(october.summary.income.comparison, "income")).toMatchObject({
      kind: "change",
      windowText: "Setembro de 2026",
    });
  });

  it("receita em alta é favorável; despesa em alta, não", () => {
    const available = {
      status: "available",
      window: { start: "2026-01-01", end: "2026-01-31" },
      previousCents: 100,
      changePercent: 12,
    } as const;
    expect(describeComparison(available, "income")).toMatchObject({
      favorable: true,
      changeText: "+12%",
    });
    expect(describeComparison(available, "expense")).toMatchObject({ favorable: false });
  });

  it("sem base, sem histórico e mês futuro viram mensagens, nunca 0%", () => {
    const window = { start: "2026-01-01", end: "2026-01-15" } as const;
    expect(describeComparison({ status: "no-base", window }, "income")).toEqual({
      kind: "message",
      text: "Sem base de comparação: nada recebido de 01/01 a 15/01",
    });
    expect(describeComparison({ status: "unavailable", reason: "no-history" }, "expense")).toEqual({
      kind: "message",
      text: "Sem histórico do mês anterior para comparar",
    });
    expect(describeComparison(december.summary.expenses.comparison, "expense")).toEqual({
      kind: "message",
      text: "A comparação começa quando o mês começar",
    });
  });

  it("o primeiro mês do histórico não tem comparação", () => {
    const first = buildDashboard(dataset, "2025-12");
    expect(describeComparison(first.summary.income.comparison, "income").kind).toBe("message");
  });

  it("o intervalo é por extenso só quando cobre o mês inteiro", () => {
    expect(describeWindow({ start: "2026-02-01", end: "2026-02-28" })).toBe("Fevereiro de 2026");
    expect(describeWindow({ start: "2026-02-01", end: "2026-02-27" })).toBe("01/02 a 27/02");
  });
});

describe("resultado do mês", () => {
  it("classifica o sinal", () => {
    expect(resultTone(249_500)).toBe("positive");
    expect(resultTone(-38_753)).toBe("negative");
    expect(resultTone(0)).toBe("neutral");
    expect(RESULT_LABELS[resultTone(november.summary.result.cents)]).toBe("Resultado positivo");
    const july = buildDashboard(dataset, "2026-07");
    expect(RESULT_LABELS[resultTone(july.summary.result.cents)]).toBe("Resultado negativo");
  });
});

describe("lançamentos", () => {
  const base: RecentTransaction = {
    id: "t",
    date: "2026-11-01",
    description: "x",
    kind: "expense",
    flow: "expense",
    amountCents: 1,
    categoryName: "Alimentação",
    from: "Carteira",
    to: null,
  };

  it("mostra a origem da despesa, o destino da receita e os dois lados dos movimentos", () => {
    expect(describeTransactionAccount(base)).toBe("Carteira");
    expect(describeTransactionAccount({ ...base, from: null, to: "Conta corrente" })).toBe(
      "Conta corrente",
    );
    expect(
      describeTransactionAccount({ ...base, from: "Conta corrente", to: "Cartão principal" }),
    ).toBe("Conta corrente → Cartão principal");
  });

  it("todo tipo de lançamento do cenário tem rótulo", () => {
    for (const transaction of dataset.transactions) {
      expect(TRANSACTION_KIND_LABELS[transaction.kind]).toBeTruthy();
    }
    expect(TRANSACTION_KIND_LABELS["invoice-payment"]).toBe("Pagamento de fatura");
    for (const account of dataset.accounts) {
      expect(ACCOUNT_KIND_LABELS[account.kind]).toBeTruthy();
    }
  });
});

describe("vencimentos", () => {
  const byId = (id: string): UpcomingItem => {
    const item = november.upcoming.items.find((each) => each.id === id);
    if (!item) throw new Error(id);
    return item;
  };

  it("usa a data de referência do cenário (26/11/2026)", () => {
    expect(describeDue(byId("commitment-electricity-2026-11"))).toEqual({
      badge: "Vencido",
      tone: "danger",
      relative: "Vencido há 2 dias",
    });
    expect(describeDue(byId("commitment-internet-2026-11"))).toEqual({
      badge: "Em breve",
      tone: "gold",
      relative: "Vence em 2 dias",
    });
    expect(describeDue(byId("commitment-freelance-2026-11"))).toEqual({
      badge: "Em breve",
      tone: "gold",
      relative: "Previsto em 4 dias",
    });
    expect(describeDue(byId("card-main:2026-12-05"))).toEqual({
      badge: "Previsto",
      tone: "outline",
      relative: "Vence em 9 dias",
    });
  });

  it("trata hoje, amanhã, singular e receitas atrasadas", () => {
    const item = byId("commitment-freelance-2026-11");
    expect(describeDue({ ...item, status: "due-today", daysUntilDue: 0 }).relative).toBe(
      "Previsto para hoje",
    );
    expect(describeDue({ ...item, status: "due-soon", daysUntilDue: 1 }).relative).toBe(
      "Previsto amanhã",
    );
    expect(describeDue({ ...item, status: "overdue", daysUntilDue: -1 })).toEqual({
      badge: "Atrasado",
      tone: "danger",
      relative: "Atrasado há 1 dia",
    });
    const bill = byId("commitment-internet-2026-11");
    expect(describeDue({ ...bill, status: "due-today", daysUntilDue: 0 }).relative).toBe(
      "Vence hoje",
    );
  });
});

describe("metas", () => {
  it("descreve cada situação do progresso", () => {
    expect(describeGoalStatus("complete").label).toBe("Concluída");
    expect(describeGoalStatus("exceeded").label).toBe("Concluída e superada");
    expect(describeGoalStatus("in-progress").label).toBe("Em andamento");
    expect(describeGoalStatus("empty").label).toBe("Não iniciada");
    expect(describeGoalStatus("no-target").label).toBe("Sem valor-alvo");
  });

  it("a reserva de emergência do cenário aparece como concluída", () => {
    const statuses = november.position.goals.map((goal) =>
      describeGoalStatus(goal.progress.status),
    );
    expect(statuses.map((status) => status.label)).toEqual([
      "Concluída e superada",
      "Em andamento",
    ]);
  });
});

describe("atenção financeira", () => {
  const none: AttentionGroup = {
    count: 0,
    payableCount: 0,
    receivableCount: 0,
    payableCents: 0,
    receivableCents: 0,
  };
  const attention = (overrides: Partial<Attention> = {}): Attention => ({
    date: "2026-11-26",
    soonUntil: "2026-12-03",
    overdue: none,
    dueSoon: none,
    ...overrides,
  });

  it("mês atual: vencidos, atrasados e próximos sete dias, cada um com o seu valor", () => {
    const view = describeAttention(
      attention({
        overdue: {
          ...none,
          count: 3,
          payableCount: 2,
          receivableCount: 1,
          payableCents: 9_000,
          receivableCents: 5_000,
        },
        dueSoon: { ...none, count: 1, payableCount: 1, payableCents: 2_000 },
      }),
      november.period,
    );
    expect(view.context).toBe("Hoje, 26/11/2026");
    expect(view.historical).toBe(false);
    expect(view.lines).toEqual([
      {
        key: "overdue",
        tone: "danger",
        text: "2 compromissos vencidos",
        amount: { cents: 9_000, flow: "payable" },
      },
      {
        key: "late-income",
        tone: "gold",
        text: "1 recebimento atrasado",
        amount: { cents: 5_000, flow: "receivable" },
      },
      {
        key: "due-soon",
        tone: "gold",
        text: "1 vencimento nos próximos 7 dias (até 03/12)",
        amount: { cents: 2_000, flow: "payable" },
      },
    ]);
  });

  it("sem pendências: uma linha de tudo em dia, sem valor", () => {
    const view = describeAttention(attention(), november.period);
    expect(view.lines).toEqual([
      {
        key: "clear",
        tone: "success",
        text: "Nenhuma pendência: nada vencido e nada vence nos próximos 7 dias",
        amount: null,
      },
    ]);
  });

  it("mês passado: deixa claro que é o retrato do último dia", () => {
    const view = describeAttention(october.attention, october.period);
    expect(view.historical).toBe(true);
    expect(view.context).toBe("Em 31/10/2026, último dia de Outubro de 2026");
    expect(view.lines.map((line) => line.text)).toEqual([
      "2 vencimentos nos 7 dias seguintes (até 07/11)",
    ]);
  });

  it("mês futuro: avaliado hoje, dizendo que o mês ainda não começou", () => {
    const view = describeAttention(december.attention, december.period);
    expect(view.historical).toBe(false);
    expect(view.context).toBe("Hoje, 26/11/2026. Dezembro de 2026 ainda não começou");
    expect(view.lines[0]).toMatchObject({ key: "overdue", text: "1 compromisso vencido" });
  });

  it("vencimentos próximos só a receber mostram o valor a receber", () => {
    const view = describeAttention(
      attention({ dueSoon: { ...none, count: 1, receivableCount: 1, receivableCents: 7_000 } }),
      november.period,
    );
    expect(view.lines[0]?.amount).toEqual({ cents: 7_000, flow: "receivable" });
  });
});

describe("meses do gráfico de fluxo", () => {
  const month = (status: CashFlowMonth["status"], value: "2026-11" | "2025-12" = "2026-11") =>
    (status === "no-history"
      ? { month: value, status }
      : { month: value, status, incomeCents: 0, expenseCents: 0, resultCents: 0 }) as CashFlowMonth;

  it("distingue mês fechado, parcial, futuro e sem histórico", () => {
    expect(describeCashFlowMonth(month("complete"), "2026-11-26")).toEqual({
      label: "Nov/26",
      fullLabel: "Novembro de 2026",
      note: null,
      detail: "Mês encerrado",
    });
    expect(describeCashFlowMonth(month("partial"), "2026-11-26")).toMatchObject({
      note: "até 26/11",
      detail: "Mês parcial: realizado até 26/11/2026",
    });
    expect(describeCashFlowMonth(month("partial", "2025-12"), "2026-11-26")).toMatchObject({
      note: "parcial",
      detail: "Mês parcial: o histórico começa neste mês",
    });
    expect(describeCashFlowMonth(month("future"), "2026-10-31")).toMatchObject({
      note: "futuro",
    });
    expect(describeCashFlowMonth(month("no-history"), "2026-11-26")).toMatchObject({
      note: "sem dados",
      detail: "Sem histórico neste mês",
    });
  });

  it("o mês atual do cenário demonstrativo aparece como parcial até 26/11", () => {
    const current = november.cashFlow.months.at(-1);
    if (!current) throw new Error("Fluxo vazio.");
    expect(describeCashFlowMonth(current, november.asOf).note).toBe("até 26/11");
  });
});

describe("textos sem valores monetários", () => {
  it("nenhum rótulo derivado do DTO contém R$ (podem ir para atributos de acessibilidade)", () => {
    const texts = [
      describePeriodStatus(november.period),
      ...[november, october, december].flatMap((data) => [
        JSON.stringify(
          describeAttention(data.attention, data.period).lines.map((line) => line.text),
        ),
        describeAttention(data.attention, data.period).context,
        ...data.cashFlow.months.map((month) =>
          JSON.stringify(describeCashFlowMonth(month, data.asOf)),
        ),
      ]),
      ...november.upcoming.items.flatMap((item) => Object.values(describeDue(item))),
      ...[november, october, december].flatMap((data) => [
        JSON.stringify(describeComparison(data.summary.income.comparison, "income")),
        JSON.stringify(describeComparison(data.summary.expenses.comparison, "expense")),
      ]),
    ];
    for (const text of texts) expect(text).not.toMatch(/R\$|\d+,\d{2}/);
  });
});
