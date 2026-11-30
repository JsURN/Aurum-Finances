import { compareDates } from "@/lib/dates";
import { percentChange, subtractCents } from "@/lib/money";

import type { DashboardSummary, MonthComparison } from "../types/dashboard";
import { forecastFor } from "../lib/commitments";
import {
  consolidatedBalanceAt,
  flowTotals,
  netWorthAt,
  openingDate,
  type FlowTotals,
} from "../lib/ledger";
import { previousMonthEnd, previousMonthWindow, realizedRange } from "../lib/period";
import { toInvoiceSummary, type SelectorContext } from "./context";

/*
 * Os quatro indicadores principais. Saldo consolidado (acumulado), resultado do mês
 * (fluxo), patrimônio líquido e compromissos futuros são grandezas diferentes e
 * nunca se misturam (ADR-012).
 */

/** Totais realizados do período selecionado (zero no mês futuro). */
export function realizedTotals(context: SelectorContext): FlowTotals {
  const { dataset, period } = context;
  return flowTotals(dataset.transactions, realizedRange(period, dataset.historyStart));
}

function compareWithPreviousMonth(
  context: SelectorContext,
  currentCents: number,
  pick: (totals: FlowTotals) => number,
): MonthComparison {
  const { dataset, period } = context;
  const window = previousMonthWindow(period);
  if (window === null) return { status: "unavailable", reason: "future-period" };
  if (compareDates(window.start, dataset.historyStart) < 0) {
    return { status: "unavailable", reason: "no-history" };
  }
  const previousCents = pick(flowTotals(dataset.transactions, window));
  const changePercent = percentChange(currentCents, previousCents);
  if (changePercent === null) return { status: "no-base", window };
  return { status: "available", window, previousCents, changePercent };
}

export function selectSummary(context: SelectorContext): DashboardSummary {
  const { dataset, period } = context;
  const totals = realizedTotals(context);
  const forecast = forecastFor(
    dataset.commitments,
    context.transactions,
    { start: period.start, end: period.end },
    period.cutoff,
  );

  const balanceCents = consolidatedBalanceAt(dataset, period.cutoff);
  const since = previousMonthEnd(period);
  const variation =
    period.status === "future" || compareDates(since, openingDate(dataset)) < 0
      ? null
      : { cents: subtractCents(balanceCents, consolidatedBalanceAt(dataset, since)), since };

  const netWorth = netWorthAt(dataset, period.cutoff);
  const nextInvoice = context.unpaidInvoices[0];

  return {
    balance: {
      cents: balanceCents,
      accountCount: dataset.accounts.length,
      date: period.cutoff,
      variation,
    },
    netWorth: {
      cents: netWorth.netWorthCents,
      assetsCents: netWorth.assetsCents,
      cardDebtCents: netWorth.cardDebtCents,
      date: period.cutoff,
    },
    income: {
      realizedCents: totals.incomeCents,
      forecastCents: forecast.incomeCents,
      comparison: compareWithPreviousMonth(context, totals.incomeCents, (t) => t.incomeCents),
    },
    expenses: {
      realizedCents: totals.expenseCents,
      forecastCents: forecast.expenseCents,
      paidByAccountCents: totals.expensePaidByAccountCents,
      paidByCardCents: totals.expensePaidByCardCents,
      comparison: compareWithPreviousMonth(context, totals.expenseCents, (t) => t.expenseCents),
    },
    result: { cents: totals.resultCents },
    nextInvoice: nextInvoice ? toInvoiceSummary(context, nextInvoice) : null,
  };
}
