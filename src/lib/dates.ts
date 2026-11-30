/*
 * Datas de calendário ("AAAA-MM-DD") e meses ("AAAA-MM"), sem hora e sem fuso.
 *
 * Um lançamento financeiro acontece num dia do calendário, não num instante. Com
 * `Date`, a conversão de fuso pode trocar o dia (meia-noite em UTC ainda é o dia
 * anterior em São Paulo). Por isso as datas são strings validadas, e a aritmética
 * usa apenas inteiros:
 * - as strings têm zeros à esquerda e ano com 4 dígitos, então a ordem alfabética
 *   é a ordem cronológica;
 * - somas e diferenças de dias usam o número de dias desde 1970-01-01 (algoritmo
 *   "days from civil", de Howard Hinnant), sem `Date` e sem fuso.
 *
 * Comportamento por caso (coberto em tests/unit/dates.test.ts):
 * - texto fora do formato ou data inexistente (ex.: "2026-02-29") → TypeError;
 * - componentes inválidos ao montar uma data, contagens não inteiras ou resultado
 *   fora dos anos 1–9999 → RangeError (ou TypeError, para contagens não inteiras).
 */

export type CalendarDate = `${number}-${number}-${number}`;
export type YearMonth = `${number}-${number}`;

/** Intervalo fechado de datas: `start` e `end` estão incluídos. */
export type DateRange = { start: CalendarDate; end: CalendarDate };

/** Intervalo fechado de meses: `start` e `end` estão incluídos. */
export type MonthRange = { start: YearMonth; end: YearMonth };

type DateParts = { year: number; month: number; day: number };
type MonthParts = { year: number; month: number };

const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isValidYearAndMonth(year: number, month: number): boolean {
  return (
    Number.isInteger(year) &&
    year >= MIN_YEAR &&
    year <= MAX_YEAR &&
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12
  );
}

function monthLength(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

export function daysInMonth(year: number, month: number): number {
  if (!isValidYearAndMonth(year, month)) {
    throw new RangeError("Ano ou mês fora do calendário suportado.");
  }
  return monthLength(year, month);
}

export function toYearMonth(year: number, month: number): YearMonth {
  if (!isValidYearAndMonth(year, month)) {
    throw new RangeError("Ano ou mês fora do calendário suportado.");
  }
  return `${pad(year, 4)}-${pad(month, 2)}` as YearMonth;
}

export function toCalendarDate(year: number, month: number, day: number): CalendarDate {
  if (
    !isValidYearAndMonth(year, month) ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > monthLength(year, month)
  ) {
    throw new RangeError("Data fora do calendário suportado.");
  }
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` as CalendarDate;
}

function matchDate(value: unknown): DateParts | null {
  if (typeof value !== "string") return null;
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidYearAndMonth(year, month) || day < 1 || day > monthLength(year, month)) return null;
  return { year, month, day };
}

function matchMonth(value: unknown): MonthParts | null {
  if (typeof value !== "string") return null;
  const match = MONTH_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return isValidYearAndMonth(year, month) ? { year, month } : null;
}

export function isCalendarDate(value: unknown): value is CalendarDate {
  return matchDate(value) !== null;
}

export function isYearMonth(value: unknown): value is YearMonth {
  return matchMonth(value) !== null;
}

export function assertCalendarDate(value: unknown): asserts value is CalendarDate {
  if (!isCalendarDate(value)) throw new TypeError("Data inválida: esperado AAAA-MM-DD.");
}

export function assertYearMonth(value: unknown): asserts value is YearMonth {
  if (!isYearMonth(value)) throw new TypeError("Mês inválido: esperado AAAA-MM.");
}

export function parseCalendarDate(value: string): DateParts {
  const parts = matchDate(value);
  if (!parts) throw new TypeError("Data inválida: esperado AAAA-MM-DD.");
  return parts;
}

export function parseYearMonth(value: string): MonthParts {
  const parts = matchMonth(value);
  if (!parts) throw new TypeError("Mês inválido: esperado AAAA-MM.");
  return parts;
}

/* Número de dias desde 1970-01-01 (pode ser negativo). */
function toDayNumber({ year, month, day }: DateParts): number {
  const shiftedYear = month <= 2 ? year - 1 : year;
  const era = Math.floor(shiftedYear / 400);
  const yearOfEra = shiftedYear - era * 400;
  const shiftedMonth = month > 2 ? month - 3 : month + 9; // março = 0
  const dayOfYear = Math.floor((153 * shiftedMonth + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

function fromDayNumber(dayNumber: number): CalendarDate {
  const shifted = dayNumber + 719_468;
  const era = Math.floor(shifted / 146_097);
  const dayOfEra = shifted - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1_460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1;
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return toCalendarDate(year, month, day);
}

function assertWholeCount(count: number): void {
  if (!Number.isSafeInteger(count)) throw new TypeError("A quantidade deve ser um inteiro.");
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  assertWholeCount(days);
  return fromDayNumber(toDayNumber(parseCalendarDate(date)) + days);
}

/** Dias corridos de `from` até `to` (negativo se `to` vier antes). */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return toDayNumber(parseCalendarDate(to)) - toDayNumber(parseCalendarDate(from));
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  assertCalendarDate(a);
  assertCalendarDate(b);
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareMonths(a: YearMonth, b: YearMonth): number {
  assertYearMonth(a);
  assertYearMonth(b);
  return a < b ? -1 : a > b ? 1 : 0;
}

export function minDate(a: CalendarDate, b: CalendarDate): CalendarDate {
  return compareDates(a, b) <= 0 ? a : b;
}

export function maxDate(a: CalendarDate, b: CalendarDate): CalendarDate {
  return compareDates(a, b) >= 0 ? a : b;
}

export function isDateWithin(date: CalendarDate, range: DateRange): boolean {
  return compareDates(range.start, date) <= 0 && compareDates(date, range.end) <= 0;
}

export function isMonthWithin(month: YearMonth, range: MonthRange): boolean {
  return compareMonths(range.start, month) <= 0 && compareMonths(month, range.end) <= 0;
}

export function yearMonthOf(date: CalendarDate): YearMonth {
  const { year, month } = parseCalendarDate(date);
  return toYearMonth(year, month);
}

export function dayOfMonth(date: CalendarDate): number {
  return parseCalendarDate(date).day;
}

export function firstDayOfMonth(month: YearMonth): CalendarDate {
  const parts = parseYearMonth(month);
  return toCalendarDate(parts.year, parts.month, 1);
}

export function lastDayOfMonth(month: YearMonth): CalendarDate {
  const parts = parseYearMonth(month);
  return toCalendarDate(parts.year, parts.month, monthLength(parts.year, parts.month));
}

/**
 * O dia `day` do mês, limitado ao último dia dele: o dia 31 em fevereiro de 2026
 * vira 28/02. É assim que vencimentos e fechamentos "todo dia 31" se comportam.
 */
export function dateInMonth(month: YearMonth, day: number): CalendarDate {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new RangeError("O dia deve ser um inteiro entre 1 e 31.");
  }
  const parts = parseYearMonth(month);
  return toCalendarDate(
    parts.year,
    parts.month,
    Math.min(day, monthLength(parts.year, parts.month)),
  );
}

export function addMonths(month: YearMonth, count: number): YearMonth {
  assertWholeCount(count);
  const parts = parseYearMonth(month);
  const index = parts.year * 12 + (parts.month - 1) + count;
  const year = Math.floor(index / 12);
  return toYearMonth(year, index - year * 12 + 1);
}

/** Meses de `from` até `to` (negativo se `to` vier antes). */
export function monthsBetween(from: YearMonth, to: YearMonth): number {
  const a = parseYearMonth(from);
  const b = parseYearMonth(to);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

/** Todos os meses do intervalo, em ordem crescente. */
export function listMonths(range: MonthRange): YearMonth[] {
  const count = monthsBetween(range.start, range.end);
  if (count < 0) throw new RangeError("O intervalo de meses termina antes de começar.");
  return Array.from({ length: count + 1 }, (_, index) => addMonths(range.start, index));
}
