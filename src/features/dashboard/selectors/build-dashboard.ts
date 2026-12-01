import {
  assertCalendarDate,
  compareDates,
  compareMonths,
  isMonthWithin,
  yearMonthOf,
  type YearMonth,
} from "@/lib/dates";

import type { DashboardData } from "../types/dashboard";
import type { FinanceDataset } from "../types/finance";
import {
  assertMonthRange,
  defaultPeriod,
  describePeriod,
  periodNavigation,
  resolvePeriod,
} from "../lib/period";
import { selectAttention } from "./attention";
import { selectCashFlow } from "./cash-flow";
import { selectCategoryBreakdown } from "./categories";
import { createSelectorContext } from "./context";
import { selectPosition } from "./position";
import { selectSummary } from "./summary";
import { selectRecentTransactions } from "./transactions";
import { selectUpcoming } from "./upcoming";

/*
 * Monta o `DashboardData` de um período a partir de um `FinanceDataset`. Todas as
 * seções saem do mesmo conjunto de dados e da mesma data de corte, por isso cards,
 * gráficos e listas são coerentes entre si (ADR-011, ADR-012).
 */

function assertDatasetBounds(dataset: FinanceDataset): void {
  assertCalendarDate(dataset.asOf);
  assertCalendarDate(dataset.historyStart);
  assertMonthRange(dataset.coverage);
  if (compareDates(dataset.asOf, dataset.historyStart) < 0) {
    throw new RangeError("A data de referência é anterior ao início do histórico.");
  }
  if (compareMonths(dataset.coverage.start, yearMonthOf(dataset.historyStart)) < 0) {
    throw new RangeError("O intervalo navegável começa antes do histórico.");
  }
}

/** Período a exibir: o pedido, se válido; senão, o mês da data de referência. */
export function resolveDashboardPeriod(dataset: FinanceDataset, requested: unknown): YearMonth {
  assertDatasetBounds(dataset);
  return resolvePeriod(requested, dataset.coverage, defaultPeriod(dataset.asOf, dataset.coverage));
}

export function buildDashboard(dataset: FinanceDataset, value: YearMonth): DashboardData {
  assertDatasetBounds(dataset);
  if (!isMonthWithin(value, dataset.coverage)) {
    throw new RangeError("O período está fora do intervalo oferecido pela fonte de dados.");
  }

  const period = describePeriod(value, dataset.asOf);
  const context = createSelectorContext(dataset, period);
  const upcoming = selectUpcoming(context);
  return {
    source: dataset.source,
    asOf: dataset.asOf,
    period,
    navigation: periodNavigation(value, dataset.coverage),
    summary: selectSummary(context),
    cashFlow: selectCashFlow(context),
    categories: selectCategoryBreakdown(context),
    recentTransactions: selectRecentTransactions(context),
    upcoming,
    attention: selectAttention(upcoming, period),
    position: selectPosition(context),
  };
}
