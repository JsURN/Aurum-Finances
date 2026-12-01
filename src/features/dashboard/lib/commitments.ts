import {
  addDays,
  compareDates,
  daysBetween,
  isDateWithin,
  maxDate,
  type CalendarDate,
  type DateRange,
} from "@/lib/dates";
import { assertPositiveCents, sumCents } from "@/lib/money";

import type { DashboardPeriod, DueStatus } from "../types/dashboard";
import type { Commitment, Transaction } from "../types/finance";

/*
 * Compromissos agendados: contas a pagar e receitas esperadas (ADR-012).
 *
 * - Um compromisso é previsão. Ele só deixa de ser previsto quando o lançamento que
 *   o quita tem data até a data de corte. Uma conta paga com atraso aparece como
 *   pendente nos meses anteriores ao pagamento.
 * - Previsto do mês: compromissos que vencem no mês e não estão quitados na data
 *   de corte. Receitas previstas nunca entram como recebidas, nem despesas previstas
 *   como realizadas.
 * - Status: vencido (antes da data de corte), vence hoje, em breve (até 7 dias) ou
 *   previsto.
 */

export const DUE_SOON_DAYS = 7;
export const UPCOMING_WINDOW_DAYS = 30;

export function dueStatusAt(
  dueDate: CalendarDate,
  date: CalendarDate,
): { status: DueStatus; daysUntilDue: number } {
  const daysUntilDue = daysBetween(date, dueDate);
  let status: DueStatus;
  if (daysUntilDue < 0) status = "overdue";
  else if (daysUntilDue === 0) status = "due-today";
  else if (daysUntilDue <= DUE_SOON_DAYS) status = "due-soon";
  else status = "scheduled";
  return { status, daysUntilDue };
}

export function isSettledAt(
  commitment: Commitment,
  transactionsById: ReadonlyMap<string, Transaction>,
  date: CalendarDate,
): boolean {
  if (commitment.settledByTransactionId === null) return false;
  const transaction = transactionsById.get(commitment.settledByTransactionId);
  if (!transaction) {
    throw new Error(`O compromisso ${commitment.id} aponta para um lançamento inexistente.`);
  }
  return compareDates(transaction.date, date) <= 0;
}

/** Compromissos ainda não quitados ao fim do dia `date`. */
export function pendingCommitmentsAt(
  commitments: readonly Commitment[],
  transactionsById: ReadonlyMap<string, Transaction>,
  date: CalendarDate,
): Commitment[] {
  return commitments.filter((commitment) => !isSettledAt(commitment, transactionsById, date));
}

export type Forecast = { incomeCents: number; expenseCents: number };

/** Compromissos que vencem em `range` e continuam pendentes em `cutoff`. */
export function forecastFor(
  commitments: readonly Commitment[],
  transactionsById: ReadonlyMap<string, Transaction>,
  range: DateRange,
  cutoff: CalendarDate,
): Forecast {
  const income: number[] = [];
  const expense: number[] = [];
  for (const commitment of pendingCommitmentsAt(commitments, transactionsById, cutoff)) {
    if (!isDateWithin(commitment.dueDate, range)) continue;
    assertPositiveCents(commitment.amountCents);
    (commitment.flow === "income" ? income : expense).push(commitment.amountCents);
  }
  return { incomeCents: sumCents(income), expenseCents: sumCents(expense) };
}

/**
 * Último vencimento da lista de próximos vencimentos: 30 dias depois da data de
 * corte ou o fim do mês selecionado, o que vier depois. Assim, o mês futuro mostra
 * todos os seus compromissos. Os vencidos entram sempre.
 */
export function upcomingHorizon(period: DashboardPeriod): CalendarDate {
  return maxDate(addDays(period.cutoff, UPCOMING_WINDOW_DAYS), period.end);
}
