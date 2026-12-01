import { compareDates, type CalendarDate } from "@/lib/dates";
import { assertPositiveCents, sumCents } from "@/lib/money";

import type { Upcoming, UpcomingItem } from "../types/dashboard";
import { dueStatusAt, pendingCommitmentsAt, upcomingHorizon } from "../lib/commitments";
import { requireById } from "../lib/lookup";
import type { SelectorContext } from "./context";

/*
 * Próximos vencimentos na data de corte: compromissos pendentes e faturas com valor
 * em aberto (inclusive a aberta, com o valor parcial), até o horizonte da lista.
 * Os vencidos entram sempre. Ordem: vencimento mais próximo, depois o maior valor,
 * depois o id. Só leitura: nada aqui simula pagamento.
 */

export function compareUpcoming(a: UpcomingItem, b: UpcomingItem): number {
  return (
    compareDates(a.dueDate, b.dueDate) ||
    b.amountCents - a.amountCents ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export function selectUpcoming(context: SelectorContext): Upcoming {
  const { dataset, period } = context;
  const horizon = upcomingHorizon(period);
  const withinHorizon = (dueDate: CalendarDate) => compareDates(dueDate, horizon) <= 0;

  const commitments: UpcomingItem[] = pendingCommitmentsAt(
    dataset.commitments,
    context.transactions,
    period.cutoff,
  )
    .filter((commitment) => withinHorizon(commitment.dueDate))
    .map((commitment) => {
      assertPositiveCents(commitment.amountCents);
      return {
        kind: "commitment",
        id: commitment.id,
        dueDate: commitment.dueDate,
        amountCents: commitment.amountCents,
        ...dueStatusAt(commitment.dueDate, period.cutoff),
        flow: commitment.flow,
        description: commitment.description,
        categoryName: requireById(context.categories, commitment.categoryId, "Categoria").name,
        accountName: requireById(context.accounts, commitment.accountId, "Conta").name,
      };
    });

  const invoices: UpcomingItem[] = context.unpaidInvoices
    .filter((invoice) => withinHorizon(invoice.dueDate))
    .map((invoice) => {
      if (invoice.status === "paid") throw new Error("Fatura paga com valor em aberto.");
      return {
        kind: "invoice",
        id: invoice.id,
        dueDate: invoice.dueDate,
        amountCents: invoice.remainingCents,
        ...dueStatusAt(invoice.dueDate, period.cutoff),
        cardName: requireById(context.cards, invoice.cardId, "Cartão").name,
        invoiceStatus: invoice.status,
      };
    });

  const items = [...commitments, ...invoices].sort(compareUpcoming);
  const isIncome = (item: UpcomingItem) => item.kind === "commitment" && item.flow === "income";
  return {
    horizon,
    items,
    payableCents: sumCents(items.filter((item) => !isIncome(item)).map((item) => item.amountCents)),
    expectedIncomeCents: sumCents(items.filter(isIncome).map((item) => item.amountCents)),
  };
}
