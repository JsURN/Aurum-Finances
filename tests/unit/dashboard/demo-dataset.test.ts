import { describe, expect, it } from "vitest";

import { compareDates, isCalendarDate, isDateWithin, listMonths, yearMonthOf } from "@/lib/dates";

import { DEMO_CONFIG } from "@/features/dashboard/demo/config";
import { buildDemoDataset, getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { DEMO_RULES, SCENARIO_MONTH_COUNT } from "@/features/dashboard/demo/scenario";
import { cardInvoicesAt, invoiceAt } from "@/features/dashboard/lib/invoices";
import { accountBalancesAt, cardDebtAt } from "@/features/dashboard/lib/ledger";
import { indexById } from "@/features/dashboard/lib/lookup";
import type { FinanceDataset, Transaction } from "@/features/dashboard/types/finance";

const dataset = getDemoDataset();
const transactionsById = indexById(dataset.transactions);

function referencedAccounts(transaction: Transaction): string[] {
  switch (transaction.kind) {
    case "income":
      return [transaction.accountId];
    case "expense":
      return transaction.payment.method === "account" ? [transaction.payment.accountId] : [];
    case "transfer":
      return [transaction.fromAccountId, transaction.toAccountId];
    case "invoice-payment":
      return [transaction.fromAccountId];
  }
}

function distinctDates(data: FinanceDataset) {
  return [...new Set(data.transactions.map((transaction) => transaction.date))];
}

describe("determinismo", () => {
  it("a mesma configuração produz sempre o mesmo conjunto de dados", () => {
    expect(buildDemoDataset()).toEqual(buildDemoDataset());
    expect(JSON.stringify(buildDemoDataset())).toBe(JSON.stringify(dataset));
    expect(getDemoDataset()).toBe(dataset);
  });

  it("tem o tamanho esperado do cenário", () => {
    expect(dataset.transactions).toHaveLength(360);
    expect(dataset.commitments).toHaveLength(90);
    expect(dataset.source).toBe("demo");
  });

  it("a data de referência vem da configuração exclusiva da demo", () => {
    expect(dataset.asOf).toBe(DEMO_CONFIG.referenceDate);
    expect(dataset.coverage).toEqual(DEMO_CONFIG.navigableRange);
    expect(listMonths(dataset.coverage)).toHaveLength(SCENARIO_MONTH_COUNT);
    for (const rule of DEMO_RULES) expect(rule.amounts, rule.id).toHaveLength(SCENARIO_MONTH_COUNT);
  });
});

describe("integridade", () => {
  it("ids únicos e valores em centavos inteiros positivos", () => {
    const ids = [...dataset.transactions, ...dataset.commitments].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of [...dataset.transactions, ...dataset.commitments]) {
      expect(Number.isSafeInteger(item.amountCents) && item.amountCents > 0, item.id).toBe(true);
    }
  });

  it("todas as referências existem e as categorias combinam com o tipo", () => {
    const accounts = indexById(dataset.accounts);
    const cards = indexById(dataset.cards);
    const categories = indexById(dataset.categories);
    for (const transaction of dataset.transactions) {
      for (const accountId of referencedAccounts(transaction)) {
        expect(accounts.has(accountId), transaction.id).toBe(true);
      }
      if (transaction.kind === "income" || transaction.kind === "expense") {
        expect(categories.get(transaction.categoryId)?.flow, transaction.id).toBe(transaction.kind);
      }
      if (transaction.kind === "expense" && transaction.payment.method === "card") {
        expect(cards.has(transaction.payment.cardId), transaction.id).toBe(true);
      }
      if (transaction.kind === "invoice-payment") {
        expect(cards.has(transaction.cardId), transaction.id).toBe(true);
      }
    }
    for (const commitment of dataset.commitments) {
      expect(categories.get(commitment.categoryId)?.flow, commitment.id).toBe(commitment.flow);
      expect(accounts.has(commitment.accountId), commitment.id).toBe(true);
    }
    for (const goal of dataset.goals) expect(accounts.has(goal.accountId), goal.id).toBe(true);
  });

  it("só há lançamentos realizados entre o início do histórico e a referência", () => {
    const realized = { start: dataset.historyStart, end: dataset.asOf };
    for (const transaction of dataset.transactions) {
      expect(isCalendarDate(transaction.date)).toBe(true);
      expect(isDateWithin(transaction.date, realized), transaction.id).toBe(true);
    }
    expect(dataset.transactions.some((t) => yearMonthOf(t.date) === "2026-12")).toBe(false);
    expect(dataset.commitments.some((c) => yearMonthOf(c.dueDate) === "2026-12")).toBe(true);
  });

  it("está ordenado por data e depois por id", () => {
    const sorted = [...dataset.transactions].sort(
      (a, b) => compareDates(a.date, b.date) || (a.id < b.id ? -1 : 1),
    );
    expect(dataset.transactions).toEqual(sorted);
  });
});

describe("coerência financeira", () => {
  it("cada pagamento de fatura é exatamente o total da fatura, no vencimento", () => {
    const payments = dataset.transactions.filter((t) => t.kind === "invoice-payment");
    expect(payments.length).toBeGreaterThan(0);
    for (const payment of payments) {
      const card = dataset.cards.find((each) => each.id === payment.cardId);
      if (!card) throw new Error(payment.id);
      const invoice = cardInvoicesAt(dataset, card, payment.date).find(
        (each) => each.dueDate === payment.invoiceDueDate,
      );
      expect(payment.date).toBe(payment.invoiceDueDate);
      expect(invoice?.totalCents, payment.id).toBe(payment.amountCents);
      expect(invoice?.status, payment.id).toBe("paid");
    }
  });

  it("nenhuma fatura vencida até a referência ficou sem pagamento", () => {
    for (const card of dataset.cards) {
      for (const invoice of cardInvoicesAt(dataset, card, dataset.asOf)) {
        if (compareDates(invoice.dueDate, dataset.asOf) <= 0) {
          expect(invoice.status, invoice.id).toBe("paid");
        }
      }
    }
  });

  it("compromisso quitado → lançamento equivalente, pago no vencimento", () => {
    for (const commitment of dataset.commitments) {
      if (commitment.settledByTransactionId === null) continue;
      const transaction = transactionsById.get(commitment.settledByTransactionId);
      expect(transaction, commitment.id).toBeDefined();
      expect(transaction).toMatchObject({
        kind: commitment.flow,
        date: commitment.dueDate,
        amountCents: commitment.amountCents,
        categoryId: commitment.categoryId,
      });
    }
  });

  it("os únicos compromissos vencidos e pendentes são os casos de borda planejados", () => {
    const pending = dataset.commitments.filter(
      (c) => c.settledByTransactionId === null && compareDates(c.dueDate, dataset.asOf) <= 0,
    );
    expect(pending.map((c) => c.id)).toEqual(["commitment-electricity-2026-11"]);
    const futureUnsettled = dataset.commitments.filter(
      (c) => compareDates(c.dueDate, dataset.asOf) > 0,
    );
    expect(futureUnsettled.every((c) => c.settledByTransactionId === null)).toBe(true);
    expect(futureUnsettled.map((c) => c.id)).toContain("commitment-freelance-2026-11");
  });

  it("nenhuma conta fica negativa e nenhum cartão passa do limite", () => {
    for (const date of distinctDates(dataset)) {
      for (const [accountId, balance] of accountBalancesAt(dataset, date)) {
        expect(balance, `${accountId} em ${date}`).toBeGreaterThanOrEqual(0);
      }
      for (const card of dataset.cards) {
        const debt = cardDebtAt(dataset, card.id, date);
        expect(debt).toBeGreaterThanOrEqual(0);
        expect(debt, `${card.id} em ${date}`).toBeLessThanOrEqual(card.limitCents);
      }
    }
  });

  it("a compra no dia do fechamento vai para a fatura seguinte", () => {
    const card = dataset.cards.find((each) => each.id === "card-main");
    if (!card) throw new Error("card-main");
    // A corrida de 27/10 não entra na fatura que fechou em 27/10…
    const october = invoiceAt(card, "2026-10", dataset.transactions, dataset.asOf);
    expect(october.period).toEqual({ start: "2026-09-27", end: "2026-10-26" });
    // …e sim na que fecha em 27/11 (aberta na referência).
    const november = invoiceAt(card, "2026-11", dataset.transactions, dataset.asOf);
    expect(isDateWithin("2026-10-27", november.period)).toBe(true);
    expect(november.status).toBe("open");
  });
});

describe("independência da data de referência", () => {
  const june = buildDemoDataset({ ...DEMO_CONFIG, referenceDate: "2026-06-15" });

  it("outra data de referência gera um cenário coerente, sem nada depois dela", () => {
    expect(june.asOf).toBe("2026-06-15");
    expect(june.transactions.every((t) => compareDates(t.date, "2026-06-15") <= 0)).toBe(true);
    for (const commitment of june.commitments) {
      if (compareDates(commitment.dueDate, "2026-06-15") > 0) {
        expect(commitment.settledByTransactionId, commitment.id).toBeNull();
      }
    }
    for (const card of june.cards) {
      for (const invoice of cardInvoicesAt(june, card, june.asOf)) {
        if (compareDates(invoice.dueDate, june.asOf) <= 0) expect(invoice.status).toBe("paid");
      }
    }
  });

  it("rejeita configurações incoerentes", () => {
    expect(() => buildDemoDataset({ ...DEMO_CONFIG, referenceDate: "2027-01-01" })).toThrow(
      RangeError,
    );
    expect(() => buildDemoDataset({ ...DEMO_CONFIG, historyStart: "2025-12-02" })).toThrow(
      RangeError,
    );
    expect(() =>
      buildDemoDataset({
        ...DEMO_CONFIG,
        historyStart: "2026-01-01",
        navigableRange: { start: "2026-01", end: "2026-12" },
      }),
    ).toThrow(RangeError);
  });
});

describe("instituições das contas", () => {
  it("são fictícias e explícitas; dinheiro em espécie não tem instituição", () => {
    for (const account of getDemoDataset().accounts) {
      if (account.kind === "cash") {
        expect(account.institution, account.id).toBeNull();
      } else {
        expect(account.institution, account.id).toMatch(/ Exemplo$/);
      }
    }
  });
});
