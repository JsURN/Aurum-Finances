import { describe, expect, it } from "vitest";

import {
  dueStatusAt,
  forecastFor,
  isSettledAt,
  pendingCommitmentsAt,
  upcomingHorizon,
} from "@/features/dashboard/lib/commitments";
import { flowTotals } from "@/features/dashboard/lib/ledger";
import { indexById } from "@/features/dashboard/lib/lookup";
import { describePeriod } from "@/features/dashboard/lib/period";

import { accountExpense, commitment, income } from "./fixtures";

describe("dueStatusAt", () => {
  it("classifica pelo número de dias até o vencimento", () => {
    expect(dueStatusAt("2026-11-24", "2026-11-26")).toEqual({
      status: "overdue",
      daysUntilDue: -2,
    });
    expect(dueStatusAt("2026-11-26", "2026-11-26")).toEqual({
      status: "due-today",
      daysUntilDue: 0,
    });
    expect(dueStatusAt("2026-11-27", "2026-11-26").status).toBe("due-soon");
    expect(dueStatusAt("2026-12-03", "2026-11-26")).toEqual({
      status: "due-soon",
      daysUntilDue: 7,
    });
    expect(dueStatusAt("2026-12-04", "2026-11-26")).toEqual({
      status: "scheduled",
      daysUntilDue: 8,
    });
  });

  it("atravessa a virada do ano", () => {
    expect(dueStatusAt("2027-01-02", "2026-12-30")).toEqual({
      status: "due-soon",
      daysUntilDue: 3,
    });
  });
});

describe("quitação de compromissos", () => {
  const rentPaid = accountExpense("rent-paid", "2026-03-10", 100_000, "housing");
  const latePayment = accountExpense("water-paid", "2026-03-02", 8_000, "housing");
  const transactions = indexById([rentPaid, latePayment]);
  const rent = commitment("rent", "2026-03-10", 100_000, { settledByTransactionId: "rent-paid" });
  // Vence em fevereiro e só é paga em 02/03.
  const water = commitment("water", "2026-02-20", 8_000, { settledByTransactionId: "water-paid" });
  const energy = commitment("energy", "2026-03-24", 12_000);
  const bonus = commitment("bonus", "2026-03-28", 50_000, { flow: "income", categoryId: "salary" });

  it("só está quitado a partir da data do lançamento que o quita", () => {
    expect(isSettledAt(rent, transactions, "2026-03-09")).toBe(false);
    expect(isSettledAt(rent, transactions, "2026-03-10")).toBe(true);
    expect(isSettledAt(energy, transactions, "2026-12-31")).toBe(false);
  });

  it("rejeita referência a lançamento inexistente", () => {
    const broken = commitment("broken", "2026-03-10", 1, { settledByTransactionId: "ghost" });
    expect(() => isSettledAt(broken, transactions, "2026-03-10")).toThrow(/inexistente/);
  });

  it("uma conta paga com atraso aparece como pendente antes do pagamento", () => {
    expect(pendingCommitmentsAt([water], transactions, "2026-02-28")).toEqual([water]);
    expect(pendingCommitmentsAt([water], transactions, "2026-03-02")).toEqual([]);
  });

  it("previsto do mês: só o que vence no mês e continua pendente na data de corte", () => {
    const march = { start: "2026-03-01", end: "2026-03-31" } as const;
    const all = [rent, water, energy, bonus];
    expect(forecastFor(all, transactions, march, "2026-03-15")).toEqual({
      incomeCents: 50_000,
      expenseCents: 12_000,
    });
    // No fim de fevereiro, a conta de água ainda estava pendente.
    const february = { start: "2026-02-01", end: "2026-02-28" } as const;
    expect(forecastFor(all, transactions, february, "2026-02-28")).toEqual({
      incomeCents: 0,
      expenseCents: 8_000,
    });
  });

  it("previsto e realizado nunca se misturam", () => {
    const march = { start: "2026-03-01", end: "2026-03-31" } as const;
    const realizedIncome = income("salary", "2026-03-05", 300_000);
    // A receita prevista (bônus) não aparece nos totais realizados…
    expect(flowTotals([realizedIncome], march).incomeCents).toBe(300_000);
    // …e a despesa quitada (aluguel) não aparece no previsto.
    expect(forecastFor([rent], transactions, march, "2026-03-15").expenseCents).toBe(0);
  });

  it("rejeita compromissos com valor inválido", () => {
    const march = { start: "2026-03-01", end: "2026-03-31" } as const;
    expect(() =>
      forecastFor([commitment("zero", "2026-03-10", 0)], transactions, march, "2026-03-15"),
    ).toThrow(RangeError);
  });
});

describe("upcomingHorizon", () => {
  it("30 dias depois da data de corte ou o fim do mês, o que vier depois", () => {
    expect(upcomingHorizon(describePeriod("2026-11", "2026-11-26"))).toBe("2026-12-26");
    expect(upcomingHorizon(describePeriod("2026-10", "2026-11-26"))).toBe("2026-11-30");
    // Mês futuro: inclui todos os compromissos do mês.
    expect(upcomingHorizon(describePeriod("2026-12", "2026-11-26"))).toBe("2026-12-31");
  });
});
