import {
  addDays,
  compareDates,
  isDateWithin,
  type CalendarDate,
  type DateRange,
} from "@/lib/dates";
import { assertCents } from "@/lib/format";
import { assertPositiveCents, subtractCents, sumCents } from "@/lib/money";

import type { FinanceDataset, Transaction } from "../types/finance";

/*
 * Livro-razão do dashboard: como cada lançamento afeta saldos, receitas, despesas
 * e a dívida dos cartões (ADR-012).
 *
 * | Lançamento        | Saldo das contas     | Receita / despesa      | Dívida do cartão |
 * | ----------------- | -------------------- | ---------------------- | ---------------- |
 * | income            | + conta              | receita                | —                |
 * | expense (conta)   | − conta              | despesa                | —                |
 * | expense (cartão)  | —                    | despesa, na compra     | + cartão         |
 * | transfer          | − origem, + destino  | nenhuma                | —                |
 * | invoice-payment   | − conta pagadora     | nenhuma                | − cartão         |
 *
 * Consequências (cobertas em tests/unit/dashboard/ledger.test.ts):
 * - transferências não mudam o saldo consolidado nem o patrimônio líquido;
 * - o pagamento da fatura reduz o saldo, mas não é uma segunda despesa;
 * - variação do saldo = receitas − despesas pagas pela conta − pagamentos de fatura;
 * - variação do patrimônio líquido = receitas − despesas (o resultado do mês).
 *
 * Todas as somas passam por `sumCents` (BigInt, RangeError fora do intervalo seguro).
 */

export type AccountEffect = { accountId: string; deltaCents: number };

/** Valor de um lançamento, validado: centavos inteiros e maiores que zero. */
export function amountOf(transaction: Transaction): number {
  assertPositiveCents(transaction.amountCents);
  return transaction.amountCents;
}

export function accountEffects(transaction: Transaction): AccountEffect[] {
  const amount = amountOf(transaction);
  switch (transaction.kind) {
    case "income":
      return [{ accountId: transaction.accountId, deltaCents: amount }];
    case "expense":
      return transaction.payment.method === "account"
        ? [{ accountId: transaction.payment.accountId, deltaCents: -amount }]
        : [];
    case "transfer":
      if (transaction.fromAccountId === transaction.toAccountId) {
        throw new Error(`A transferência ${transaction.id} tem a mesma conta de origem e destino.`);
      }
      return [
        { accountId: transaction.fromAccountId, deltaCents: -amount },
        { accountId: transaction.toAccountId, deltaCents: amount },
      ];
    case "invoice-payment":
      return [{ accountId: transaction.fromAccountId, deltaCents: -amount }];
  }
}

/** Dia a que os saldos iniciais se referem: a véspera do início do histórico. */
export function openingDate(dataset: FinanceDataset): CalendarDate {
  return addDays(dataset.historyStart, -1);
}

function assertKnownDate(dataset: FinanceDataset, date: CalendarDate): void {
  if (compareDates(date, openingDate(dataset)) < 0) {
    throw new RangeError("Não há saldos conhecidos antes do início do histórico.");
  }
}

/** Saldo de cada conta ao fim do dia `date` (lançamentos com data ≤ `date`). */
export function accountBalancesAt(
  dataset: FinanceDataset,
  date: CalendarDate,
): ReadonlyMap<string, number> {
  assertKnownDate(dataset, date);
  const movements = new Map<string, number[]>();
  for (const account of dataset.accounts) {
    assertCents(account.openingBalanceCents);
    movements.set(account.id, [account.openingBalanceCents]);
  }
  for (const transaction of dataset.transactions) {
    if (compareDates(transaction.date, date) > 0) continue;
    for (const effect of accountEffects(transaction)) {
      const values = movements.get(effect.accountId);
      if (!values) throw new Error(`O lançamento ${transaction.id} usa uma conta inexistente.`);
      values.push(effect.deltaCents);
    }
  }
  return new Map([...movements].map(([accountId, values]) => [accountId, sumCents(values)]));
}

/** Saldo consolidado: a soma dos saldos de todas as contas. */
export function consolidatedBalanceAt(dataset: FinanceDataset, date: CalendarDate): number {
  return sumCents(accountBalancesAt(dataset, date).values());
}

/**
 * Dívida do cartão ao fim do dia `date`: compras feitas menos pagamentos de fatura.
 * Inclui a fatura aberta e as fechadas ainda não pagas. Fica negativa se o cartão
 * tiver sido pago a mais (crédito).
 */
export function cardDebtAt(dataset: FinanceDataset, cardId: string, date: CalendarDate): number {
  assertKnownDate(dataset, date);
  const purchases: number[] = [];
  const payments: number[] = [];
  for (const transaction of dataset.transactions) {
    if (compareDates(transaction.date, date) > 0) continue;
    if (
      transaction.kind === "expense" &&
      transaction.payment.method === "card" &&
      transaction.payment.cardId === cardId
    ) {
      purchases.push(amountOf(transaction));
    } else if (transaction.kind === "invoice-payment" && transaction.cardId === cardId) {
      payments.push(amountOf(transaction));
    }
  }
  return subtractCents(sumCents(purchases), sumCents(payments));
}

export type NetWorth = {
  netWorthCents: number;
  assetsCents: number;
  cardDebtCents: number;
};

/**
 * Patrimônio líquido: saldos das contas (ativos) menos a dívida dos cartões
 * (passivos). Compromissos futuros não entram: ainda não são dívida.
 */
export function netWorthAt(dataset: FinanceDataset, date: CalendarDate): NetWorth {
  const assetsCents = consolidatedBalanceAt(dataset, date);
  const cardDebtCents = sumCents(dataset.cards.map((card) => cardDebtAt(dataset, card.id, date)));
  return {
    netWorthCents: subtractCents(assetsCents, cardDebtCents),
    assetsCents,
    cardDebtCents,
  };
}

export type FlowTotals = {
  incomeCents: number;
  expenseCents: number;
  expensePaidByAccountCents: number;
  expensePaidByCardCents: number;
  invoicePaymentCents: number;
  transferCents: number;
  /** Receitas − despesas. */
  resultCents: number;
};

export const EMPTY_FLOW_TOTALS: FlowTotals = {
  incomeCents: 0,
  expenseCents: 0,
  expensePaidByAccountCents: 0,
  expensePaidByCardCents: 0,
  invoicePaymentCents: 0,
  transferCents: 0,
  resultCents: 0,
};

/**
 * Totais dos lançamentos com data dentro de `range` (inclusive). Compras no cartão
 * contam como despesa na data da compra. Transferências e pagamentos de fatura são
 * somados à parte e não entram em receitas nem despesas.
 */
export function flowTotals(
  transactions: readonly Transaction[],
  range: DateRange | null,
): FlowTotals {
  if (range === null) return EMPTY_FLOW_TOTALS;
  const income: number[] = [];
  const byAccount: number[] = [];
  const byCard: number[] = [];
  const invoicePayments: number[] = [];
  const transfers: number[] = [];

  for (const transaction of transactions) {
    if (!isDateWithin(transaction.date, range)) continue;
    const amount = amountOf(transaction);
    switch (transaction.kind) {
      case "income":
        income.push(amount);
        break;
      case "expense":
        (transaction.payment.method === "card" ? byCard : byAccount).push(amount);
        break;
      case "transfer":
        transfers.push(amount);
        break;
      case "invoice-payment":
        invoicePayments.push(amount);
        break;
    }
  }

  const incomeCents = sumCents(income);
  const expensePaidByAccountCents = sumCents(byAccount);
  const expensePaidByCardCents = sumCents(byCard);
  const expenseCents = sumCents([expensePaidByAccountCents, expensePaidByCardCents]);
  return {
    incomeCents,
    expenseCents,
    expensePaidByAccountCents,
    expensePaidByCardCents,
    invoicePaymentCents: sumCents(invoicePayments),
    transferCents: sumCents(transfers),
    resultCents: subtractCents(incomeCents, expenseCents),
  };
}
