import {
  addMonths,
  assertCalendarDate,
  compareDates,
  dateInMonth,
  firstDayOfMonth,
  isDateWithin,
  lastDayOfMonth,
  listMonths,
  type CalendarDate,
} from "@/lib/dates";

import type { Commitment, FinanceDataset, Transaction } from "../types/finance";
import { dueDateOf, invoiceAt, invoiceMonthOf } from "../lib/invoices";
import { assertMonthRange } from "../lib/period";
import { DEMO_CONFIG, type DemoConfig } from "./config";
import {
  DEMO_ACCOUNTS,
  DEMO_CARDS,
  DEMO_CATEGORIES,
  DEMO_GOALS,
  DEMO_ONE_OFF_COMMITMENTS,
  DEMO_ONE_OFF_TRANSACTIONS,
  DEMO_RULES,
  SCENARIO_MONTH_COUNT,
  type DemoRule,
} from "./scenario";

/*
 * Gera o conjunto de dados demonstrativo a partir do cenário (ADR-011). Função pura
 * e determinística: a mesma configuração produz sempre o mesmo resultado.
 *
 * 1. Regras mensais → lançamentos com data até a referência. Regras agendadas
 *    também geram um compromisso por mês, quitado pelo lançamento quando ele existe.
 * 2. Lançamentos e compromissos avulsos.
 * 3. Pagamentos de fatura: cada fatura com vencimento até a referência é paga no
 *    vencimento, pela conta do cartão, com exatamente o total calculado pelo motor
 *    de faturas (`invoiceAt`). Por isso fatura e pagamento nunca divergem.
 */

function assertDemoConfig(config: DemoConfig): void {
  assertCalendarDate(config.referenceDate);
  assertCalendarDate(config.historyStart);
  assertMonthRange(config.navigableRange);
  if (compareDates(config.historyStart, firstDayOfMonth(config.navigableRange.start)) !== 0) {
    throw new RangeError(
      "O histórico da demo deve começar no primeiro dia do intervalo navegável.",
    );
  }
  const coverage = { start: config.historyStart, end: lastDayOfMonth(config.navigableRange.end) };
  if (!isDateWithin(config.referenceDate, coverage)) {
    throw new RangeError("A data de referência da demo está fora do intervalo navegável.");
  }
  if (listMonths(config.navigableRange).length !== SCENARIO_MONTH_COUNT) {
    throw new RangeError("O intervalo navegável não corresponde às tabelas do cenário.");
  }
}

function ruleTransaction(
  rule: DemoRule,
  id: string,
  date: CalendarDate,
  amountCents: number,
): Transaction {
  const base = { id, date, description: rule.description, amountCents };
  switch (rule.kind) {
    case "income":
      return { ...base, kind: "income", categoryId: rule.categoryId, accountId: rule.accountId };
    case "expense":
      return { ...base, kind: "expense", categoryId: rule.categoryId, payment: rule.payment };
    case "transfer":
      return {
        ...base,
        kind: "transfer",
        fromAccountId: rule.fromAccountId,
        toAccountId: rule.toAccountId,
      };
  }
}

function ruleCommitment(
  rule: DemoRule,
  id: string,
  dueDate: CalendarDate,
  amountCents: number,
  settledByTransactionId: string | null,
): Commitment | null {
  if (rule.kind === "transfer" || !rule.scheduled) return null;
  return {
    id: `commitment-${id}`,
    description: rule.description,
    dueDate,
    amountCents,
    flow: rule.kind,
    categoryId: rule.categoryId,
    accountId: rule.kind === "income" ? rule.accountId : paymentAccountOf(rule),
    settledByTransactionId,
  };
}

function paymentAccountOf(rule: Extract<DemoRule, { kind: "expense" }>): string {
  if (rule.payment.method !== "account") {
    throw new Error(`A regra agendada ${rule.id} precisa ser paga por uma conta.`);
  }
  return rule.payment.accountId;
}

function invoicePayments(
  transactions: readonly Transaction[],
  referenceDate: CalendarDate,
  historyStart: CalendarDate,
): Transaction[] {
  const payments: Transaction[] = [];
  for (const card of DEMO_CARDS) {
    for (
      let month = invoiceMonthOf(card, historyStart);
      compareDates(dueDateOf(card, month), referenceDate) <= 0;
      month = addMonths(month, 1)
    ) {
      const dueDate = dueDateOf(card, month);
      const invoice = invoiceAt(card, month, transactions, dueDate);
      if (invoice.totalCents === 0) continue;
      payments.push({
        kind: "invoice-payment",
        id: `invoice-payment-${card.id}-${dueDate}`,
        date: dueDate,
        description: `Pagamento da fatura do ${card.name}`,
        amountCents: invoice.totalCents,
        fromAccountId: card.paymentAccountId,
        cardId: card.id,
        invoiceDueDate: dueDate,
      });
    }
  }
  return payments;
}

function byDateThenId<T extends { id: string }>(dateOf: (item: T) => CalendarDate) {
  return (a: T, b: T) => compareDates(dateOf(a), dateOf(b)) || (a.id < b.id ? -1 : 1);
}

export function buildDemoDataset(config: DemoConfig = DEMO_CONFIG): FinanceDataset {
  assertDemoConfig(config);
  const { referenceDate, historyStart, navigableRange } = config;
  const isRealized = (date: CalendarDate) =>
    isDateWithin(date, { start: historyStart, end: referenceDate });

  const transactions: Transaction[] = [];
  const commitments: Commitment[] = [];

  listMonths(navigableRange).forEach((month, index) => {
    for (const rule of DEMO_RULES) {
      if (rule.amounts.length !== SCENARIO_MONTH_COUNT) {
        throw new RangeError(`A regra ${rule.id} não tem um valor para cada mês do cenário.`);
      }
      const amountCents = rule.amounts[index];
      if (amountCents === null || amountCents === undefined) continue;

      const id = `${rule.id}-${month}`;
      const date = dateInMonth(month, rule.day);
      const unpaid = rule.kind === "expense" && (rule.unpaidMonths ?? []).includes(month);
      const happened = isRealized(date) && !unpaid;
      if (happened) transactions.push(ruleTransaction(rule, id, date, amountCents));

      const commitment = ruleCommitment(rule, id, date, amountCents, happened ? id : null);
      if (commitment) commitments.push(commitment);
    }
  });

  transactions.push(...DEMO_ONE_OFF_TRANSACTIONS.filter((t) => isRealized(t.date)));
  commitments.push(...DEMO_ONE_OFF_COMMITMENTS);
  transactions.push(...invoicePayments(transactions, referenceDate, historyStart));

  return {
    source: "demo",
    asOf: referenceDate,
    historyStart,
    coverage: navigableRange,
    accounts: DEMO_ACCOUNTS,
    cards: DEMO_CARDS,
    categories: DEMO_CATEGORIES,
    transactions: transactions.sort(byDateThenId((t) => t.date)),
    commitments: commitments.sort(byDateThenId((c) => c.dueDate)),
    goals: DEMO_GOALS,
  };
}

let demoDataset: FinanceDataset | undefined;

/** O conjunto de dados da demonstração, gerado uma vez por processo. */
export function getDemoDataset(): FinanceDataset {
  demoDataset ??= buildDemoDataset();
  return demoDataset;
}
