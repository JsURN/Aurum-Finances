import { siteConfig } from "@/config/site";
import { parseCalendarDate, parseYearMonth, type CalendarDate, type YearMonth } from "@/lib/dates";

/*
 * Formatação de valores monetários em centavos inteiros (ADR-002).
 *
 * A conversão para reais é feita com inteiros (BigInt) e o valor decimal é
 * passado ao Intl como string exata, então nenhum centavo se perde por ponto
 * flutuante, mesmo perto de Number.MAX_SAFE_INTEGER.
 *
 * Comportamento por caso (coberto em tests/unit/format.test.ts):
 * - 0                  → "R$ 0,00" (sem sinal, mesmo com signDisplay "always")
 * - positivo           → "R$ 1.234,56"; com signDisplay "always" → "+R$ 1.234,56"
 * - negativo           → "−R$ 1.234,56" (sinal de menos tipográfico U+2212)
 * - |valor| ≤ 2^53 − 1 → formatado com exatidão
 * - não inteiro, NaN, ±Infinity, fora do intervalo seguro ou não-number
 *                      → lança TypeError (erro de programação, nunca exibido)
 */

export const MINUS_SIGN = "−";
export const PLUS_SIGN = "+";

export type SignDisplay = "auto" | "always" | "never";

export type CurrencyFormatOptions = {
  /** "auto": sinal só em negativos; "always": também "+" em positivos; "never": valor absoluto. */
  signDisplay?: SignDisplay;
};

export type CurrencyPart = { type: "sign" | Intl.NumberFormatPartTypes; value: string };

const currencyFormatter = new Intl.NumberFormat(siteConfig.locale, {
  style: "currency",
  currency: siteConfig.currency,
});

const percentFormatter = new Intl.NumberFormat(siteConfig.locale, {
  style: "percent",
  maximumFractionDigits: 0,
});

/** Garante que o valor é um inteiro seguro em centavos. */
export function assertCents(value: unknown): asserts value is number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new TypeError("O valor monetário deve ser um inteiro em centavos.");
  }
}

const ZERO = BigInt(0);
const HUNDRED = BigInt(100);

/** Converte centavos inteiros para a string decimal exata ("1234.56"), sem sinal. */
function centsToDecimalString(absoluteCents: bigint): `${number}` {
  const reais = absoluteCents / HUNDRED;
  const cents = (absoluteCents % HUNDRED).toString().padStart(2, "0");
  return `${reais}.${cents}` as `${number}`;
}

/**
 * Formata em partes (para componentes que precisam, por exemplo, permitir
 * quebra de linha só entre os grupos de milhar).
 */
export function formatCurrencyPartsFromCents(
  cents: number,
  { signDisplay = "auto" }: CurrencyFormatOptions = {},
): CurrencyPart[] {
  assertCents(cents);

  const big = BigInt(cents);
  const absolute = big < ZERO ? -big : big;
  const parts: CurrencyPart[] = currencyFormatter.formatToParts(centsToDecimalString(absolute));

  let sign = "";
  if (signDisplay !== "never" && big < ZERO) sign = MINUS_SIGN;
  if (signDisplay === "always" && big > ZERO) sign = PLUS_SIGN;

  return sign ? [{ type: "sign", value: sign }, ...parts] : parts;
}

/** Formata um valor monetário armazenado em centavos inteiros (ADR-002). */
export function formatCurrencyFromCents(cents: number, options?: CurrencyFormatOptions): string {
  return formatCurrencyPartsFromCents(cents, options)
    .map((part) => part.value)
    .join("");
}

const compactCurrencyFormatter = new Intl.NumberFormat(siteConfig.locale, {
  style: "currency",
  currency: siteConfig.currency,
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * Valor compacto para eixos de gráfico ("R$ 5 mil", "R$ 1,5 mi"). Só para rótulos
 * de escala: o valor exato aparece sempre no tooltip e na tabela.
 */
export function formatCompactCurrencyFromCents(cents: number): string {
  assertCents(cents);
  const big = BigInt(cents);
  const absolute = big < ZERO ? -big : big;
  const text = compactCurrencyFormatter.format(centsToDecimalString(absolute));
  return big < ZERO ? `${MINUS_SIGN}${text}` : text;
}

/** Formata um percentual inteiro (64 → "64%"). */
export function formatPercent(percent: number): string {
  if (!Number.isSafeInteger(percent)) {
    throw new TypeError("O percentual deve ser um número inteiro.");
  }
  return percentFormatter.format(percent / 100);
}

/*
 * Datas de calendário em português brasileiro (ADR-012, ADR-014).
 *
 * As funções recebem as strings "AAAA-MM-DD" e "AAAA-MM" de `src/lib/dates.ts` e
 * montam o texto só com inteiros e tabelas fixas: nenhum `Date`, nenhum fuso e
 * nenhum Intl de datas. Assim, "2026-11-30" nunca vira "29/11" num navegador a
 * oeste de Greenwich, e o servidor e o navegador produzem o mesmo texto.
 * Entradas inválidas lançam TypeError (erro de programação, nunca exibido).
 */

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

const MONTH_ABBREVIATIONS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

function monthIndex(month: number): number {
  return month - 1;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function monthName(month: number): string {
  const name = MONTH_NAMES[monthIndex(month)];
  if (!name) throw new TypeError("Mês inválido.");
  return name;
}

function monthAbbreviation(month: number): string {
  const abbreviation = MONTH_ABBREVIATIONS[monthIndex(month)];
  if (!abbreviation) throw new TypeError("Mês inválido.");
  return abbreviation;
}

/** Período por extenso: "2026-11" → "Novembro de 2026". */
export function formatMonthYear(value: YearMonth): string {
  const { year, month } = parseYearMonth(value);
  return `${monthName(month)} de ${year}`;
}

/** Mês curto para eixos e tabelas compactas: "2026-11" → "Nov/26". */
export function formatMonthShort(value: YearMonth): string {
  const { year, month } = parseYearMonth(value);
  const abbreviation = monthAbbreviation(month);
  return `${abbreviation.charAt(0).toUpperCase()}${abbreviation.slice(1)}/${pad2(year % 100)}`;
}

/** Data completa: "2026-11-26" → "26/11/2026". */
export function formatDate(value: CalendarDate): string {
  const { year, month, day } = parseCalendarDate(value);
  return `${pad2(day)}/${pad2(month)}/${String(year).padStart(4, "0")}`;
}

/** Dia e mês abreviado, para vencimentos: "2026-12-05" → "05 dez". */
export function formatDayMonth(value: CalendarDate): string {
  const { month, day } = parseCalendarDate(value);
  return `${pad2(day)} ${monthAbbreviation(month)}`;
}

/** Dia e mês numéricos, para intervalos curtos: "2026-10-26" → "26/10". */
export function formatShortDate(value: CalendarDate): string {
  const { month, day } = parseCalendarDate(value);
  return `${pad2(day)}/${pad2(month)}`;
}
