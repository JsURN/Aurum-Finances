import type { DashboardPeriod, InvoiceSummary } from "../types/dashboard";
import type { Account, Category, CreditCard, FinanceDataset, Transaction } from "../types/finance";
import { unpaidInvoicesAt, type InvoiceState } from "../lib/invoices";
import { indexById, requireById } from "../lib/lookup";

/*
 * Dados compartilhados pelos seletores de um mesmo período, calculados uma vez:
 * índices por id e as faturas em aberto na data de corte (a mesma lista alimenta o
 * card "Próxima fatura", os vencimentos e os cartões).
 */
export type SelectorContext = {
  dataset: FinanceDataset;
  period: DashboardPeriod;
  accounts: ReadonlyMap<string, Account>;
  cards: ReadonlyMap<string, CreditCard>;
  categories: ReadonlyMap<string, Category>;
  transactions: ReadonlyMap<string, Transaction>;
  /** Faturas com valor em aberto na data de corte, pelo vencimento mais próximo. */
  unpaidInvoices: readonly InvoiceState[];
};

export function createSelectorContext(
  dataset: FinanceDataset,
  period: DashboardPeriod,
): SelectorContext {
  return {
    dataset,
    period,
    accounts: indexById(dataset.accounts),
    cards: indexById(dataset.cards),
    categories: indexById(dataset.categories),
    transactions: indexById(dataset.transactions),
    unpaidInvoices: unpaidInvoicesAt(dataset, period.cutoff),
  };
}

export function toInvoiceSummary(context: SelectorContext, invoice: InvoiceState): InvoiceSummary {
  return {
    id: invoice.id,
    cardId: invoice.cardId,
    cardName: requireById(context.cards, invoice.cardId, "Cartão").name,
    closingDate: invoice.closingDate,
    dueDate: invoice.dueDate,
    totalCents: invoice.totalCents,
    paidCents: invoice.paidCents,
    remainingCents: invoice.remainingCents,
    status: invoice.status,
  };
}
