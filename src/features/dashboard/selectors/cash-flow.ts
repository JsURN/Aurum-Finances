import { addMonths, compareDates, listMonths, type YearMonth } from "@/lib/dates";

import type { CashFlow, CashFlowMonth } from "../types/dashboard";
import type { FinanceDataset } from "../types/finance";
import { flowTotals } from "../lib/ledger";
import { describePeriod, realizedRange } from "../lib/period";
import type { SelectorContext } from "./context";

/*
 * Fluxo financeiro: receitas e despesas dos seis meses que terminam no mês
 * selecionado. Cada mês usa a própria data de corte, então a barra do mês
 * selecionado é igual aos cards de receitas e despesas. Meses anteriores ao
 * histórico não viram zero: têm status "no-history".
 */

export const CASH_FLOW_MONTHS = 6;

function cashFlowMonth(dataset: FinanceDataset, month: YearMonth): CashFlowMonth {
  const period = describePeriod(month, dataset.asOf);
  if (compareDates(period.end, dataset.historyStart) < 0) return { month, status: "no-history" };
  if (period.status === "future") {
    return { month, status: "future", incomeCents: 0, expenseCents: 0, resultCents: 0 };
  }

  const totals = flowTotals(dataset.transactions, realizedRange(period, dataset.historyStart));
  const partial =
    period.status === "current" || compareDates(period.start, dataset.historyStart) < 0;
  return {
    month,
    status: partial ? "partial" : "complete",
    incomeCents: totals.incomeCents,
    expenseCents: totals.expenseCents,
    resultCents: totals.resultCents,
  };
}

export function selectCashFlow({ dataset, period }: SelectorContext): CashFlow {
  const months = listMonths({
    start: addMonths(period.value, -(CASH_FLOW_MONTHS - 1)),
    end: period.value,
  });
  return { months: months.map((month) => cashFlowMonth(dataset, month)) };
}
