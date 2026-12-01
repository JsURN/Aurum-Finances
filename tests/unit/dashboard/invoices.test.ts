import { describe, expect, it } from "vitest";

import { addDays, addMonths, isDateWithin, type CalendarDate } from "@/lib/dates";
import { sumCents } from "@/lib/money";

import {
  assertCardSchedule,
  cardInvoicesAt,
  closingDateOf,
  dueDateOf,
  invoiceAt,
  invoiceMonthOf,
  invoicePeriod,
  unpaidInvoicesAt,
} from "@/features/dashboard/lib/invoices";
import { cardDebtAt } from "@/features/dashboard/lib/ledger";
import type { CreditCard } from "@/features/dashboard/types/finance";

import { CARD, cardExpense, createDataset, invoicePayment } from "./fixtures";

const card = (
  closingDay: number,
  dueDay: number,
  id = `card-${closingDay}-${dueDay}`,
): CreditCard => ({
  id,
  name: id,
  limitCents: 500_000,
  closingDay,
  dueDay,
  paymentAccountId: "checking",
});

describe("fechamento e vencimento", () => {
  it("vence no mesmo mês quando o dia de vencimento vem depois do fechamento", () => {
    expect(closingDateOf(CARD, "2026-01")).toBe("2026-01-10");
    expect(dueDateOf(CARD, "2026-01")).toBe("2026-01-17");
  });

  it("vence no mês seguinte quando o dia de vencimento vem antes, virando o ano", () => {
    const main = card(27, 5);
    expect(closingDateOf(main, "2026-11")).toBe("2026-11-27");
    expect(dueDateOf(main, "2026-11")).toBe("2026-12-05");
    expect(dueDateOf(main, "2025-12")).toBe("2026-01-05");
  });

  it("limita o fechamento no dia 31 ao fim de fevereiro", () => {
    const endOfMonth = card(31, 10);
    expect(closingDateOf(endOfMonth, "2026-02")).toBe("2026-02-28");
    expect(closingDateOf(endOfMonth, "2024-02")).toBe("2024-02-29");
    expect(dueDateOf(endOfMonth, "2026-02")).toBe("2026-03-10");
  });

  it("mesmo dia de fechamento e vencimento → vence no mês seguinte", () => {
    expect(dueDateOf(card(10, 10), "2026-01")).toBe("2026-02-10");
  });

  it("rejeita dias de ciclo e limites inválidos", () => {
    expect(() => assertCardSchedule(card(0, 5))).toThrow(RangeError);
    expect(() => assertCardSchedule(card(10, 32))).toThrow(RangeError);
    expect(() => assertCardSchedule({ ...CARD, limitCents: -1 })).toThrow(RangeError);
    expect(() => assertCardSchedule({ ...CARD, limitCents: 10.5 })).toThrow(TypeError);
  });
});

describe("em qual fatura cai cada compra", () => {
  it("a véspera do fechamento fica na fatura atual; o dia do fechamento vai para a seguinte", () => {
    expect(invoiceMonthOf(CARD, "2026-01-09")).toBe("2026-01");
    expect(invoiceMonthOf(CARD, "2026-01-10")).toBe("2026-02");
    expect(invoiceMonthOf(CARD, "2026-01-31")).toBe("2026-02");
  });

  it("vira o ano", () => {
    expect(invoiceMonthOf(card(27, 5), "2025-12-28")).toBe("2026-01");
    expect(invoiceMonthOf(card(27, 5), "2025-12-26")).toBe("2025-12");
  });

  it("trata o fechamento no dia 31 em fevereiro", () => {
    const endOfMonth = card(31, 10);
    expect(invoiceMonthOf(endOfMonth, "2026-02-27")).toBe("2026-02");
    expect(invoiceMonthOf(endOfMonth, "2026-02-28")).toBe("2026-03");
    expect(invoiceMonthOf(endOfMonth, "2026-01-31")).toBe("2026-02");
    expect(invoicePeriod(endOfMonth, "2026-02")).toEqual({
      start: "2026-01-31",
      end: "2026-02-27",
    });
    expect(invoicePeriod(endOfMonth, "2026-03")).toEqual({
      start: "2026-02-28",
      end: "2026-03-30",
    });
  });

  it("os ciclos cobrem todos os dias, sem buracos nem sobreposição", () => {
    for (const schedule of [card(10, 17), card(27, 5), card(31, 10), card(1, 8), card(29, 7)]) {
      let previousMonth = invoiceMonthOf(schedule, "2023-12-31");
      for (let date: CalendarDate = "2024-01-01"; date <= "2026-12-31"; date = addDays(date, 1)) {
        const month = invoiceMonthOf(schedule, date);
        expect(isDateWithin(date, invoicePeriod(schedule, month))).toBe(true);
        // De um dia para o outro, a fatura é a mesma ou a seguinte, nunca outra.
        expect([previousMonth, addMonths(previousMonth, 1)]).toContain(month);
        previousMonth = month;
      }
    }
  });
});

describe("estado da fatura", () => {
  const purchase = cardExpense("groceries", "2026-01-08", 20_000);

  it("fica aberta até a véspera do fechamento", () => {
    expect(invoiceAt(CARD, "2026-01", [purchase], "2026-01-09")).toMatchObject({
      id: "card:2026-01-17",
      status: "open",
      totalCents: 20_000,
      remainingCents: 20_000,
      period: { start: "2025-12-10", end: "2026-01-09" },
    });
  });

  it("fecha no dia do fechamento e vence depois do vencimento", () => {
    expect(invoiceAt(CARD, "2026-01", [purchase], "2026-01-10").status).toBe("closed");
    expect(invoiceAt(CARD, "2026-01", [purchase], "2026-01-17").status).toBe("closed");
    expect(invoiceAt(CARD, "2026-01", [purchase], "2026-01-18").status).toBe("overdue");
  });

  it("fica paga quando o pagamento cobre o total", () => {
    const paid = [purchase, invoicePayment("pay", "2026-01-17", 20_000, "2026-01-17")];
    expect(invoiceAt(CARD, "2026-01", paid, "2026-01-16").status).toBe("closed");
    expect(invoiceAt(CARD, "2026-01", paid, "2026-01-17")).toMatchObject({
      status: "paid",
      paidCents: 20_000,
      remainingCents: 0,
    });
  });

  it("pagamento parcial deixa o restante em aberto", () => {
    const partial = [purchase, invoicePayment("pay", "2026-01-15", 5_000, "2026-01-17")];
    expect(invoiceAt(CARD, "2026-01", partial, "2026-01-20")).toMatchObject({
      status: "overdue",
      paidCents: 5_000,
      remainingCents: 15_000,
    });
  });

  it("pagamento a mais não vira crédito", () => {
    const over = [purchase, invoicePayment("pay", "2026-01-17", 25_000, "2026-01-17")];
    expect(invoiceAt(CARD, "2026-01", over, "2026-01-17")).toMatchObject({
      status: "paid",
      paidCents: 25_000,
      remainingCents: 0,
    });
  });

  it("pagamento de outra fatura não quita esta", () => {
    const wrong = [purchase, invoicePayment("pay", "2026-01-17", 20_000, "2026-02-17")];
    expect(invoiceAt(CARD, "2026-01", wrong, "2026-01-17").remainingCents).toBe(20_000);
  });

  it("a fatura aberta só soma as compras até a data consultada", () => {
    const purchases = [
      cardExpense("closing-day", "2026-01-10", 5_000),
      cardExpense("later", "2026-02-05", 3_000),
    ];
    expect(invoiceAt(CARD, "2026-02", purchases, "2026-01-31").totalCents).toBe(5_000);
    expect(invoiceAt(CARD, "2026-02", purchases, "2026-02-09").totalCents).toBe(8_000);
  });

  it("fatura sem compras, depois de fechada, conta como paga", () => {
    expect(invoiceAt(CARD, "2026-01", [], "2026-01-09").status).toBe("open");
    expect(invoiceAt(CARD, "2026-01", [], "2026-01-20")).toMatchObject({
      status: "paid",
      totalCents: 0,
    });
  });
});

describe("faturas de um conjunto de dados", () => {
  const virtual = { ...card(27, 5, "virtual"), name: "Virtual" };
  const dataset = createDataset({
    cards: [CARD, virtual],
    transactions: [
      cardExpense("jan", "2026-01-08", 20_000),
      invoicePayment("pay-jan", "2026-01-17", 20_000, "2026-01-17"),
      cardExpense("feb", "2026-02-03", 7_000),
      cardExpense("mar", "2026-03-12", 4_000),
      // Depois do fechamento de fevereiro (27): fatura que fecha em 27/03 e vence em 05/04.
      cardExpense("virtual-feb", "2026-02-28", 9_000, "food", "virtual"),
    ],
  });

  it("lista as faturas do início do histórico até a fatura aberta", () => {
    const invoices = cardInvoicesAt(dataset, CARD, "2026-03-15");
    expect(invoices.map((invoice) => invoice.closingMonth)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
    ]);
    expect(invoices.map((invoice) => invoice.status)).toEqual(["paid", "overdue", "paid", "open"]);
  });

  it("lista as não pagas pelo vencimento mais próximo, incluindo a aberta", () => {
    const unpaid = unpaidInvoicesAt(dataset, "2026-03-15");
    expect(unpaid.map((invoice) => [invoice.id, invoice.status, invoice.remainingCents])).toEqual([
      ["card:2026-02-17", "overdue", 7_000],
      ["virtual:2026-04-05", "open", 9_000],
      ["card:2026-04-17", "open", 4_000],
    ]);
  });

  it("a dívida do cartão é a soma do que está em aberto nas faturas", () => {
    for (const date of ["2026-01-09", "2026-01-31", "2026-02-20", "2026-03-15"] as const) {
      for (const each of [CARD, virtual]) {
        const remaining = sumCents(
          cardInvoicesAt(dataset, each, date).map((i) => i.remainingCents),
        );
        expect(remaining).toBe(cardDebtAt(dataset, each.id, date));
      }
    }
  });
});
