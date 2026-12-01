import {
  addDays,
  addMonths,
  compareDates,
  compareMonths,
  dateInMonth,
  dayOfMonth,
  firstDayOfMonth,
  isMonthWithin,
  isYearMonth,
  lastDayOfMonth,
  listMonths,
  maxDate,
  yearMonthOf,
  type CalendarDate,
  type DateRange,
  type MonthRange,
  type YearMonth,
} from "@/lib/dates";

import type { DashboardPeriod, PeriodNavigation } from "../types/dashboard";

/*
 * Período do dashboard e critério temporal (ADR-012).
 *
 * - O período é um mês do calendário.
 * - Data de corte: mês passado → último dia; mês atual → data de referência;
 *   mês futuro → data de referência (o mês ainda não começou, nada foi realizado).
 * - O intervalo navegável vem da fonte de dados (`coverage`), não daqui: estas
 *   funções valem para qualquer intervalo.
 */

export function assertMonthRange(range: MonthRange): void {
  if (compareMonths(range.start, range.end) > 0) {
    throw new RangeError("O intervalo de meses termina antes de começar.");
  }
}

function clampToRange(month: YearMonth, range: MonthRange): YearMonth {
  assertMonthRange(range);
  if (compareMonths(month, range.start) < 0) return range.start;
  if (compareMonths(month, range.end) > 0) return range.end;
  return month;
}

/** Mês da data de referência, limitado ao intervalo navegável. */
export function defaultPeriod(asOf: CalendarDate, range: MonthRange): YearMonth {
  return clampToRange(yearMonthOf(asOf), range);
}

/**
 * Lê o período pedido (ex.: o parâmetro `?period=` da URL). Aceita só um valor
 * "AAAA-MM" dentro do intervalo; qualquer outra coisa (vazio, formato inválido,
 * fora do intervalo, valor repetido) cai em `fallback`, sem erro.
 */
export function resolvePeriod(
  requested: unknown,
  range: MonthRange,
  fallback: YearMonth,
): YearMonth {
  assertMonthRange(range);
  if (typeof requested === "string" && isYearMonth(requested) && isMonthWithin(requested, range)) {
    return requested;
  }
  return fallback;
}

export function describePeriod(value: YearMonth, asOf: CalendarDate): DashboardPeriod {
  const start = firstDayOfMonth(value);
  const end = lastDayOfMonth(value);
  const order = compareMonths(value, yearMonthOf(asOf));
  const status = order < 0 ? "past" : order === 0 ? "current" : "future";
  return { value, start, end, cutoff: status === "past" ? end : asOf, status };
}

export function periodNavigation(value: YearMonth, range: MonthRange): PeriodNavigation {
  assertMonthRange(range);
  if (!isMonthWithin(value, range)) throw new RangeError("O período está fora do intervalo.");
  return {
    options: listMonths(range),
    previous: compareMonths(value, range.start) > 0 ? addMonths(value, -1) : null,
    next: compareMonths(value, range.end) < 0 ? addMonths(value, 1) : null,
  };
}

/**
 * Dias realizados do período: do primeiro dia (ou do início do histórico, se for
 * depois) até a data de corte. Nulo quando não há nenhum (mês futuro ou anterior
 * ao histórico).
 */
export function realizedRange(
  period: DashboardPeriod,
  historyStart: CalendarDate,
): DateRange | null {
  const start = maxDate(period.start, historyStart);
  return compareDates(start, period.cutoff) <= 0 ? { start, end: period.cutoff } : null;
}

/**
 * Janela de comparação no mês anterior, no mesmo intervalo de dias:
 * - mês passado (fechado) → o mês anterior inteiro;
 * - mês atual → do dia 1 ao mesmo dia da data de corte (limitado ao fim do mês
 *   anterior): 1 a 26/11 é comparado com 1 a 26/10;
 * - mês futuro → nulo (não há nada realizado para comparar).
 */
export function previousMonthWindow(period: DashboardPeriod): DateRange | null {
  if (period.status === "future") return null;
  const previous = addMonths(period.value, -1);
  const end =
    compareDates(period.cutoff, period.end) === 0
      ? lastDayOfMonth(previous)
      : dateInMonth(previous, dayOfMonth(period.cutoff));
  return { start: firstDayOfMonth(previous), end };
}

/** Último dia do mês anterior: a base da variação do saldo. */
export function previousMonthEnd(period: DashboardPeriod): CalendarDate {
  return addDays(period.start, -1);
}
