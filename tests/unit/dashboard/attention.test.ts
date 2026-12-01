import { describe, expect, it } from "vitest";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { selectAttention } from "@/features/dashboard/selectors/attention";
import { buildDashboard } from "@/features/dashboard/selectors/build-dashboard";
import { selectUpcoming } from "@/features/dashboard/selectors/upcoming";

import { accountExpense, commitment, contextFor, createDataset, income } from "./fixtures";

/*
 * Faixa de atenção (ADR-015). Referência em 15/03/2026, cartão sem compras (sem
 * faturas a pagar), compromissos espalhados em volta da data de corte:
 * - 20/02 água (vencida, a pagar) e 01/03 freela (atrasado, a receber);
 * - 15/03 internet (vence hoje), 22/03 energia (dia 7: ainda "em breve"),
 *   23/03 seguro (dia 8: fora da janela);
 * - 10/03 aluguel, quitado em 10/03 (não aparece em março; em fevereiro, sim).
 */
const dataset = createDataset({
  transactions: [
    income("salary", "2026-03-05", 300_000),
    accountExpense("rent-paid", "2026-03-10", 100_000, "housing"),
  ],
  commitments: [
    commitment("water", "2026-02-20", 8_000),
    commitment("freelance", "2026-03-01", 40_000, { flow: "income", categoryId: "salary" }),
    commitment("internet", "2026-03-15", 10_000),
    commitment("energy", "2026-03-22", 12_000),
    commitment("insurance", "2026-03-23", 30_000),
    commitment("rent", "2026-03-10", 100_000, { settledByTransactionId: "rent-paid" }),
    commitment("april-rent", "2026-04-10", 100_000),
  ],
});

function attentionFor(month: "2026-02" | "2026-03" | "2026-04") {
  const context = contextFor(dataset, month);
  return selectAttention(selectUpcoming(context), context.period);
}

describe("selectAttention", () => {
  it("mês atual: conta vencidos e os próximos sete dias, separando a pagar e a receber", () => {
    expect(attentionFor("2026-03")).toEqual({
      date: "2026-03-15",
      soonUntil: "2026-03-22",
      overdue: {
        count: 2,
        payableCount: 1,
        receivableCount: 1,
        payableCents: 8_000,
        receivableCents: 40_000,
      },
      dueSoon: {
        count: 2,
        payableCount: 2,
        receivableCount: 0,
        payableCents: 22_000,
        receivableCents: 0,
      },
    });
  });

  it("o sétimo dia entra na janela; o oitavo, não (mesma regra de dueStatusAt)", () => {
    const context = contextFor(dataset, "2026-03");
    const upcoming = selectUpcoming(context);
    const soonIds = upcoming.items
      .filter((item) => item.status === "due-soon" || item.status === "due-today")
      .map((item) => item.id);
    expect(soonIds).toEqual(["internet", "energy"]);
    expect(selectAttention(upcoming, context.period).dueSoon.count).toBe(soonIds.length);
  });

  it("mês passado: retrato do último dia do mês, não do dia de hoje", () => {
    const attention = attentionFor("2026-02");
    expect(attention.date).toBe("2026-02-28");
    expect(attention.soonUntil).toBe("2026-03-07");
    // Em 28/02 só a água estava vencida; o freela (01/03) ainda não tinha vencido.
    expect(attention.overdue.count).toBe(1);
    expect(attention.overdue.payableCents).toBe(8_000);
    expect(attention.dueSoon).toMatchObject({ count: 1, receivableCount: 1 });
  });

  it("mês futuro: avalia na data de referência, sem tratar o previsto como vencido", () => {
    const attention = attentionFor("2026-04");
    expect(attention.date).toBe("2026-03-15");
    // Os vencidos são os de hoje; o aluguel de abril é só previsto (fora da janela).
    expect(attention.overdue.count).toBe(2);
    expect(attention.dueSoon.count).toBe(2);
  });

  it("sem pendências: grupos zerados", () => {
    const empty = createDataset({ commitments: [] });
    const context = contextFor(empty, "2026-03");
    const attention = selectAttention(selectUpcoming(context), context.period);
    const zero = {
      count: 0,
      payableCount: 0,
      receivableCount: 0,
      payableCents: 0,
      receivableCents: 0,
    };
    expect(attention.overdue).toEqual(zero);
    expect(attention.dueSoon).toEqual(zero);
  });

  it("no cenário demonstrativo, bate com a lista de vencimentos de cada mês", () => {
    const demo = getDemoDataset();
    for (const month of ["2026-07", "2026-10", "2026-11", "2026-12"] as const) {
      const data = buildDashboard(demo, month);
      const { items } = data.upcoming;
      const overdue = items.filter((item) => item.status === "overdue");
      expect(data.attention.overdue.count).toBe(overdue.length);
      expect(data.attention.date).toBe(data.period.cutoff);
      expect(data.attention.overdue.count + data.attention.dueSoon.count).toBeLessThanOrEqual(
        items.length,
      );
    }
    // Novembro: um vencido e dois nos próximos sete dias.
    const november = buildDashboard(demo, "2026-11").attention;
    expect(november.overdue.count).toBe(1);
    expect(november.dueSoon.count).toBe(2);
  });
});
