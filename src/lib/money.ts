import { assertCents } from "@/lib/format";

/*
 * Aritmética de valores monetários em centavos inteiros (ADR-002).
 *
 * As contas são feitas com BigInt, e o resultado só volta a `number` se couber no
 * intervalo seguro (±(2^53 − 1)). Fora dele, lança RangeError: é melhor falhar do
 * que exibir um valor errado. Entradas que não são centavos inteiros lançam
 * TypeError (via `assertCents`).
 *
 * Comportamento por caso (coberto em tests/unit/money.test.ts):
 * - soma, adição e subtração: exatas; resultado fora do intervalo seguro → RangeError;
 * - `allocatePercentages`: método do maior resto; os percentuais somam exatamente 100,
 *   e empates de resto favorecem o item que vem primeiro na lista;
 * - `percentChange`: arredonda para o inteiro mais próximo (a metade se afasta do
 *   zero); base zero → null ("sem base de comparação").
 */

const ZERO = BigInt(0);
const TWO = BigInt(2);
const HUNDRED = BigInt(100);
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function toSafeInteger(value: bigint, message: string): number {
  if (value > MAX_SAFE || value < -MAX_SAFE) throw new RangeError(message);
  return Number(value);
}

/** Converte um BigInt de centavos para `number`, ou lança RangeError se não couber. */
export function toSafeCents(value: bigint): number {
  return toSafeInteger(value, "O valor monetário saiu do intervalo seguro de inteiros.");
}

export function sumCents(values: Iterable<number>): number {
  let total = ZERO;
  for (const value of values) {
    assertCents(value);
    total += BigInt(value);
  }
  return toSafeCents(total);
}

export function addCents(a: number, b: number): number {
  return sumCents([a, b]);
}

export function subtractCents(a: number, b: number): number {
  assertCents(a);
  assertCents(b);
  return toSafeCents(BigInt(a) - BigInt(b));
}

/** Valores de lançamentos são sempre positivos: o sentido vem do tipo do lançamento. */
export function assertPositiveCents(value: unknown): asserts value is number {
  assertCents(value);
  if (value <= 0) throw new RangeError("O valor do lançamento deve ser maior que zero.");
}

/**
 * Distribui 100% entre valores não negativos pelo método do maior resto: cada item
 * recebe o piso do seu percentual exato, e os pontos que faltam para 100 vão para os
 * maiores restos. Total zero → todos 0%. Lista vazia → lista vazia.
 */
export function allocatePercentages(amounts: readonly number[]): number[] {
  const values = amounts.map((amount) => {
    assertCents(amount);
    if (amount < 0) {
      throw new RangeError("Percentuais só podem ser distribuídos entre valores não negativos.");
    }
    return BigInt(amount);
  });
  const total = values.reduce((sum, value) => sum + value, ZERO);
  if (total === ZERO) return values.map(() => 0);

  const shares = values.map((value, index) => ({
    index,
    floor: (value * HUNDRED) / total,
    remainder: (value * HUNDRED) % total,
  }));
  const missing = Number(HUNDRED - shares.reduce((sum, share) => sum + share.floor, ZERO));
  const bonus = new Set(
    [...shares]
      .sort((a, b) =>
        a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
      )
      .slice(0, missing)
      .map((share) => share.index),
  );

  return shares.map((share) => Number(share.floor) + (bonus.has(share.index) ? 1 : 0));
}

/**
 * Variação percentual de `previousCents` para `currentCents`, arredondada para o
 * inteiro mais próximo (a metade se afasta do zero: 0,5% → 1%; −0,5% → −1%).
 * A base é o valor absoluto do anterior. Anterior zero → null.
 */
export function percentChange(currentCents: number, previousCents: number): number | null {
  assertCents(currentCents);
  assertCents(previousCents);
  if (previousCents === 0) return null;

  const difference = BigInt(currentCents) - BigInt(previousCents);
  const base = BigInt(Math.abs(previousCents));
  const magnitude = difference < ZERO ? -difference : difference;
  const rounded = (magnitude * HUNDRED * TWO + base) / (TWO * base);

  return toSafeInteger(
    difference < ZERO ? -rounded : rounded,
    "A variação percentual saiu do intervalo seguro de inteiros.",
  );
}
