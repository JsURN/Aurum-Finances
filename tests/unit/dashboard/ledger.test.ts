import { describe, expect, it } from "vitest";

import {
  accountBalancesAt,
  accountEffects,
  cardDebtAt,
  consolidatedBalanceAt,
  flowTotals,
  netWorthAt,
  openingDate,
} from "@/features/dashboard/lib/ledger";
import { subtractCents } from "@/lib/money";

import {
  accountExpense,
  cardExpense,
  createDataset,
  income,
  invoicePayment,
  transfer,
} from "./fixtures";

/*
 * Janeiro/2026 no conjunto mínimo (cartão fecha dia 10, vence dia 17):
 * salário 3.000, aluguel 1.000 pela conta, mercado 200 no cartão (dia 8), compra de
 * 50 no dia do fechamento (dia 10, vai para a fatura de fevereiro), aporte de 500 na
 * poupança e pagamento da fatura de janeiro (200). Fevereiro: só o pagamento da
 * fatura de fevereiro (50).
 */
const dataset = createDataset({
  transactions: [
    income("salary", "2026-01-05", 300_000),
    accountExpense("rent", "2026-01-07", 100_000, "housing"),
    cardExpense("groceries", "2026-01-08", 20_000),
    cardExpense("closing-day", "2026-01-10", 5_000),
    transfer("to-savings", "2026-01-12", 50_000),
    invoicePayment("pay-jan", "2026-01-17", 20_000, "2026-01-17"),
    invoicePayment("pay-feb", "2026-02-17", 5_000, "2026-02-17"),
  ],
});

const JANUARY = { start: "2026-01-01", end: "2026-01-31" } as const;
const FEBRUARY = { start: "2026-02-01", end: "2026-02-28" } as const;
const MARCH = { start: "2026-03-01", end: "2026-03-15" } as const;

describe("accountEffects", () => {
  it("aplica o sentido de cada tipo de lançamento", () => {
    expect(accountEffects(income("i", "2026-01-05", 100))).toEqual([
      { accountId: "checking", deltaCents: 100 },
    ]);
    expect(accountEffects(accountExpense("e", "2026-01-05", 100))).toEqual([
      { accountId: "checking", deltaCents: -100 },
    ]);
    expect(accountEffects(transfer("t", "2026-01-05", 100))).toEqual([
      { accountId: "checking", deltaCents: -100 },
      { accountId: "savings", deltaCents: 100 },
    ]);
    expect(accountEffects(invoicePayment("p", "2026-01-17", 100, "2026-01-17"))).toEqual([
      { accountId: "checking", deltaCents: -100 },
    ]);
  });

  it("a compra no cartão não mexe no saldo das contas", () => {
    expect(accountEffects(cardExpense("c", "2026-01-05", 100))).toEqual([]);
  });

  it("rejeita valores zerados, negativos ou não inteiros", () => {
    expect(() => accountEffects(income("i", "2026-01-05", 0))).toThrow(RangeError);
    expect(() => accountEffects(income("i", "2026-01-05", -100))).toThrow(RangeError);
    expect(() => accountEffects(income("i", "2026-01-05", 10.5))).toThrow(TypeError);
  });

  it("rejeita transferência para a própria conta", () => {
    expect(() => accountEffects(transfer("t", "2026-01-05", 100, "checking", "checking"))).toThrow(
      Error,
    );
  });
});

describe("flowTotals", () => {
  it("agrega receitas e despesas, com a compra no cartão na data da compra", () => {
    expect(flowTotals(dataset.transactions, JANUARY)).toEqual({
      incomeCents: 300_000,
      expenseCents: 125_000,
      expensePaidByAccountCents: 100_000,
      expensePaidByCardCents: 25_000,
      invoicePaymentCents: 20_000,
      transferCents: 50_000,
      resultCents: 175_000,
    });
  });

  it("não conta transferências nem pagamentos de fatura como receita ou despesa", () => {
    const february = flowTotals(dataset.transactions, FEBRUARY);
    expect(february.incomeCents).toBe(0);
    expect(february.expenseCents).toBe(0);
    // A compra de 50 do dia 10/01 já foi contada em janeiro: o pagamento não a repete.
    expect(february.invoicePaymentCents).toBe(5_000);
    expect(february.resultCents).toBe(0);
  });

  it("devolve zeros para períodos sem lançamentos ou sem intervalo", () => {
    expect(flowTotals(dataset.transactions, MARCH)).toEqual(flowTotals([], MARCH));
    expect(flowTotals(dataset.transactions, null).expenseCents).toBe(0);
    expect(flowTotals([], JANUARY).resultCents).toBe(0);
  });

  it("inclui os dois extremos do intervalo", () => {
    expect(
      flowTotals(dataset.transactions, { start: "2026-01-05", end: "2026-01-05" }),
    ).toMatchObject({ incomeCents: 300_000, expenseCents: 0 });
  });

  it("protege a soma contra overflow", () => {
    const huge = [income("a", "2026-01-05", Number.MAX_SAFE_INTEGER), income("b", "2026-01-06", 1)];
    expect(() => flowTotals(huge, JANUARY)).toThrow(RangeError);
  });
});

describe("saldos", () => {
  it("parte do saldo inicial na véspera do histórico", () => {
    expect(openingDate(dataset)).toBe("2025-12-31");
    expect(consolidatedBalanceAt(dataset, "2025-12-31")).toBe(150_000);
    expect(() => consolidatedBalanceAt(dataset, "2025-12-30")).toThrow(RangeError);
  });

  it("calcula o saldo de cada conta ao fim do dia", () => {
    const balances = accountBalancesAt(dataset, "2026-01-31");
    // 1.000 + 3.000 − 1.000 (aluguel) − 500 (aporte) − 200 (fatura)
    expect(balances.get("checking")).toBe(230_000);
    expect(balances.get("savings")).toBe(100_000);
    expect(consolidatedBalanceAt(dataset, "2026-01-31")).toBe(330_000);
  });

  it("transferências entre contas próprias não mudam o saldo consolidado", () => {
    expect(consolidatedBalanceAt(dataset, "2026-01-12")).toBe(
      consolidatedBalanceAt(dataset, "2026-01-11"),
    );
  });

  it("o pagamento da fatura reduz o saldo da conta pagadora", () => {
    expect(
      subtractCents(
        consolidatedBalanceAt(dataset, "2026-02-17"),
        consolidatedBalanceAt(dataset, "2026-02-16"),
      ),
    ).toBe(-5_000);
  });

  it("variação do saldo = receitas − despesas pagas pela conta − pagamentos de fatura", () => {
    const totals = flowTotals(dataset.transactions, JANUARY);
    const variation = subtractCents(
      consolidatedBalanceAt(dataset, "2026-01-31"),
      consolidatedBalanceAt(dataset, "2025-12-31"),
    );
    expect(variation).toBe(
      totals.incomeCents - totals.expensePaidByAccountCents - totals.invoicePaymentCents,
    );
    expect(variation).toBe(180_000);
  });

  it("rejeita lançamentos com conta inexistente", () => {
    const broken = createDataset({ transactions: [income("x", "2026-01-05", 100, "ghost")] });
    expect(() => accountBalancesAt(broken, "2026-01-31")).toThrow(/conta inexistente/);
  });

  it("protege o saldo contra overflow", () => {
    const rich = createDataset({
      accounts: [
        {
          id: "checking",
          name: "Conta",
          kind: "checking",
          institution: null,
          openingBalanceCents: Number.MAX_SAFE_INTEGER,
        },
      ],
      transactions: [income("x", "2026-01-05", 1)],
    });
    expect(() => consolidatedBalanceAt(rich, "2026-01-31")).toThrow(RangeError);
  });
});

describe("dívida do cartão e patrimônio líquido", () => {
  it("a dívida soma as compras e desconta os pagamentos", () => {
    expect(cardDebtAt(dataset, "card", "2026-01-07")).toBe(0);
    expect(cardDebtAt(dataset, "card", "2026-01-09")).toBe(20_000);
    expect(cardDebtAt(dataset, "card", "2026-01-10")).toBe(25_000);
    expect(cardDebtAt(dataset, "card", "2026-01-17")).toBe(5_000);
    expect(cardDebtAt(dataset, "card", "2026-02-17")).toBe(0);
  });

  it("patrimônio líquido = saldos − dívida dos cartões", () => {
    expect(netWorthAt(dataset, "2026-01-31")).toEqual({
      netWorthCents: 325_000,
      assetsCents: 330_000,
      cardDebtCents: 5_000,
    });
  });

  it("variação do patrimônio líquido = resultado do mês", () => {
    const months = [
      { range: JANUARY, previousEnd: "2025-12-31" },
      { range: FEBRUARY, previousEnd: "2026-01-31" },
    ] as const;
    for (const { range, previousEnd } of months) {
      const variation = subtractCents(
        netWorthAt(dataset, range.end).netWorthCents,
        netWorthAt(dataset, previousEnd).netWorthCents,
      );
      expect(variation).toBe(flowTotals(dataset.transactions, range).resultCents);
    }
  });

  it("o pagamento da fatura não muda o patrimônio líquido", () => {
    expect(netWorthAt(dataset, "2026-02-17").netWorthCents).toBe(
      netWorthAt(dataset, "2026-02-16").netWorthCents,
    );
  });
});
