import { compareDates, isDateWithin } from "@/lib/dates";

import type { RecentTransaction, RecentTransactions } from "../types/dashboard";
import type { Transaction } from "../types/finance";
import { amountOf } from "../lib/ledger";
import { requireById } from "../lib/lookup";
import { realizedRange } from "../lib/period";
import type { SelectorContext } from "./context";

/*
 * Transações recentes: os lançamentos realizados do mês selecionado (até a data de
 * corte), do mais recente para o mais antigo; na mesma data, pela ordem do id.
 * Inclui transferências e pagamentos de fatura, que aparecem como movimentos (sem
 * categoria e sem sinal de receita ou despesa).
 */

export const RECENT_TRANSACTIONS_LIMIT = 6;

export function compareRecentFirst(a: Transaction, b: Transaction): number {
  return compareDates(b.date, a.date) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function toRecentTransaction(
  context: SelectorContext,
  transaction: Transaction,
): RecentTransaction {
  const accountName = (id: string) => requireById(context.accounts, id, "Conta").name;
  const cardName = (id: string) => requireById(context.cards, id, "Cartão").name;
  const categoryName = (id: string) => requireById(context.categories, id, "Categoria").name;
  const base = {
    id: transaction.id,
    date: transaction.date,
    description: transaction.description,
    kind: transaction.kind,
    amountCents: amountOf(transaction),
  };

  switch (transaction.kind) {
    case "income":
      return {
        ...base,
        flow: "income",
        categoryName: categoryName(transaction.categoryId),
        from: null,
        to: accountName(transaction.accountId),
      };
    case "expense":
      return {
        ...base,
        flow: "expense",
        categoryName: categoryName(transaction.categoryId),
        from:
          transaction.payment.method === "card"
            ? cardName(transaction.payment.cardId)
            : accountName(transaction.payment.accountId),
        to: null,
      };
    case "transfer":
      return {
        ...base,
        flow: "transfer",
        categoryName: null,
        from: accountName(transaction.fromAccountId),
        to: accountName(transaction.toAccountId),
      };
    case "invoice-payment":
      return {
        ...base,
        flow: "transfer",
        categoryName: null,
        from: accountName(transaction.fromAccountId),
        to: cardName(transaction.cardId),
      };
  }
}

export function selectRecentTransactions(context: SelectorContext): RecentTransactions {
  const { dataset, period } = context;
  const range = realizedRange(period, dataset.historyStart);
  if (range === null) return { items: [], totalInPeriod: 0 };

  const inPeriod = dataset.transactions
    .filter((transaction) => isDateWithin(transaction.date, range))
    .sort(compareRecentFirst);
  return {
    items: inPeriod
      .slice(0, RECENT_TRANSACTIONS_LIMIT)
      .map((transaction) => toRecentTransaction(context, transaction)),
    totalInPeriod: inPeriod.length,
  };
}
