import {
  addDays,
  addMonths,
  compareDates,
  compareMonths,
  dateInMonth,
  isDateWithin,
  listMonths,
  yearMonthOf,
  type CalendarDate,
  type DateRange,
  type YearMonth,
} from "@/lib/dates";
import { assertCents } from "@/lib/format";
import { subtractCents, sumCents } from "@/lib/money";

import type { InvoiceStatus } from "../types/dashboard";
import type { CreditCard, FinanceDataset, Transaction } from "../types/finance";
import { amountOf, openingDate } from "./ledger";

/*
 * Faturas de cartão: REGRA PROVISÓRIA (ADR-013), a ser revista na Fase 7, quando
 * os cartões ganharem o módulo próprio, com parcelamento.
 *
 * - As faturas não são armazenadas: são calculadas a partir das compras.
 * - Cada fatura é identificada pelo mês de fechamento. Fechamento e vencimento
 *   usam o dia configurado, limitado ao fim do mês (dia 31 → 28/02).
 * - A fatura inclui as compras do fechamento anterior até a véspera do fechamento.
 *   A compra feita no dia do fechamento já vai para a fatura seguinte.
 * - O vencimento cai no mesmo mês do fechamento se o dia de vencimento vier
 *   depois do dia de fechamento; senão, no mês seguinte.
 * - Status numa data: aberta (antes do fechamento), paga (nada em aberto),
 *   vencida (depois do vencimento) ou fechada (aguardando pagamento).
 * - Pagamentos se ligam à fatura pelo cartão e pelo vencimento (`invoiceDueDate`).
 *   Pagamento a mais não vira crédito: o valor em aberto fica em zero.
 * - Fatura sem compras, depois de fechada, conta como paga (não há o que pagar).
 * - Os cartões começam o histórico sem saldo devedor.
 */

export type InvoiceState = {
  id: string;
  cardId: string;
  closingMonth: YearMonth;
  closingDate: CalendarDate;
  dueDate: CalendarDate;
  period: DateRange;
  /** Compras da fatura com data até a data consultada. */
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  status: InvoiceStatus;
};

export function assertCardSchedule(card: CreditCard): void {
  for (const day of [card.closingDay, card.dueDay]) {
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      throw new RangeError(`O cartão ${card.id} tem um dia de fechamento ou vencimento inválido.`);
    }
  }
  assertCents(card.limitCents);
  if (card.limitCents < 0) throw new RangeError(`O cartão ${card.id} tem limite negativo.`);
}

export function closingDateOf(card: CreditCard, closingMonth: YearMonth): CalendarDate {
  return dateInMonth(closingMonth, card.closingDay);
}

export function dueDateOf(card: CreditCard, closingMonth: YearMonth): CalendarDate {
  const dueMonth = card.dueDay > card.closingDay ? closingMonth : addMonths(closingMonth, 1);
  return dateInMonth(dueMonth, card.dueDay);
}

/** Compras de `closingDate(mês anterior)` até a véspera de `closingDate(mês)`. */
export function invoicePeriod(card: CreditCard, closingMonth: YearMonth): DateRange {
  return {
    start: closingDateOf(card, addMonths(closingMonth, -1)),
    end: addDays(closingDateOf(card, closingMonth), -1),
  };
}

/** Mês de fechamento da fatura em que cai uma compra feita em `purchaseDate`. */
export function invoiceMonthOf(card: CreditCard, purchaseDate: CalendarDate): YearMonth {
  const month = yearMonthOf(purchaseDate);
  return compareDates(purchaseDate, closingDateOf(card, month)) < 0 ? month : addMonths(month, 1);
}

/** Estado da fatura que fecha em `closingMonth`, ao fim do dia `date`. */
export function invoiceAt(
  card: CreditCard,
  closingMonth: YearMonth,
  transactions: readonly Transaction[],
  date: CalendarDate,
): InvoiceState {
  assertCardSchedule(card);
  const closingDate = closingDateOf(card, closingMonth);
  const dueDate = dueDateOf(card, closingMonth);
  const period = invoicePeriod(card, closingMonth);
  const charges: number[] = [];
  const payments: number[] = [];

  for (const transaction of transactions) {
    if (compareDates(transaction.date, date) > 0) continue;
    if (
      transaction.kind === "expense" &&
      transaction.payment.method === "card" &&
      transaction.payment.cardId === card.id &&
      isDateWithin(transaction.date, period)
    ) {
      charges.push(amountOf(transaction));
    } else if (
      transaction.kind === "invoice-payment" &&
      transaction.cardId === card.id &&
      transaction.invoiceDueDate === dueDate
    ) {
      payments.push(amountOf(transaction));
    }
  }

  const totalCents = sumCents(charges);
  const paidCents = sumCents(payments);
  const remainingCents = Math.max(0, subtractCents(totalCents, paidCents));
  let status: InvoiceStatus;
  if (compareDates(date, closingDate) < 0) status = "open";
  else if (remainingCents === 0) status = "paid";
  else if (compareDates(date, dueDate) > 0) status = "overdue";
  else status = "closed";

  return {
    id: `${card.id}:${dueDate}`,
    cardId: card.id,
    closingMonth,
    closingDate,
    dueDate,
    period,
    totalCents,
    paidCents,
    remainingCents,
    status,
  };
}

/**
 * Todas as faturas do cartão, do início do histórico até a fatura aberta em
 * `date`, em ordem de fechamento.
 */
export function cardInvoicesAt(
  dataset: FinanceDataset,
  card: CreditCard,
  date: CalendarDate,
): InvoiceState[] {
  if (compareDates(date, openingDate(dataset)) < 0) {
    throw new RangeError("Não há faturas conhecidas antes do início do histórico.");
  }
  const first = invoiceMonthOf(card, dataset.historyStart);
  const last = invoiceMonthOf(card, date);
  if (compareMonths(last, first) < 0) return [];
  return listMonths({ start: first, end: last }).map((month) =>
    invoiceAt(card, month, dataset.transactions, date),
  );
}

function byDueDate(a: InvoiceState, b: InvoiceState): number {
  return (
    compareDates(a.dueDate, b.dueDate) ||
    b.remainingCents - a.remainingCents ||
    (a.id < b.id ? -1 : 1)
  );
}

/**
 * Faturas com valor em aberto em `date` (fechadas, vencidas e a aberta com
 * compras), de todos os cartões, pelo vencimento mais próximo.
 */
export function unpaidInvoicesAt(dataset: FinanceDataset, date: CalendarDate): InvoiceState[] {
  return dataset.cards
    .flatMap((card) => cardInvoicesAt(dataset, card, date))
    .filter((invoice) => invoice.remainingCents > 0)
    .sort(byDueDate);
}
