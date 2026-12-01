import { describe, expect, it } from "vitest";

import {
  addCents,
  allocatePercentages,
  assertPositiveCents,
  percentChange,
  subtractCents,
  sumCents,
  toSafeCents,
} from "@/lib/money";

const MAX = Number.MAX_SAFE_INTEGER;

describe("sumCents", () => {
  it("soma centavos com exatidão", () => {
    expect(sumCents([10, 20])).toBe(30);
    expect(sumCents([1, 2, 3, 4])).toBe(10);
    expect(sumCents([150_000, -49_990, -0])).toBe(100_010);
    expect(sumCents([])).toBe(0);
  });

  it("aceita qualquer iterável", () => {
    expect(sumCents(new Set([100, 200]))).toBe(300);
    expect(sumCents(new Map([["a", 5]]).values())).toBe(5);
  });

  it("é exata no limite do intervalo seguro", () => {
    expect(sumCents([MAX - 1, 1])).toBe(MAX);
    expect(sumCents([-MAX + 1, -1])).toBe(-MAX);
    // Somas intermediárias podem passar do limite, desde que o resultado volte para ele.
    expect(sumCents([MAX, MAX, -MAX])).toBe(MAX);
  });

  it("lança RangeError quando o resultado sai do intervalo seguro", () => {
    expect(() => sumCents([MAX, 1])).toThrow(RangeError);
    expect(() => sumCents([-MAX, -1])).toThrow(RangeError);
  });

  it("lança TypeError para valores que não são centavos inteiros", () => {
    expect(() => sumCents([10.5])).toThrow(TypeError);
    expect(() => sumCents([0.1, 0.2])).toThrow(TypeError);
    expect(() => sumCents([Number.NaN])).toThrow(TypeError);
    expect(() => sumCents([Number.POSITIVE_INFINITY])).toThrow(TypeError);
    expect(() => sumCents(["10" as unknown as number])).toThrow(TypeError);
  });
});

describe("addCents e subtractCents", () => {
  it("calculam com exatidão", () => {
    expect(addCents(123_456, 1)).toBe(123_457);
    expect(subtractCents(100_000, 100_001)).toBe(-1);
    expect(subtractCents(0, -MAX)).toBe(MAX);
  });

  it("protegem contra overflow", () => {
    expect(() => addCents(MAX, 1)).toThrow(RangeError);
    expect(() => subtractCents(-MAX, 1)).toThrow(RangeError);
    expect(() => subtractCents(MAX, -1)).toThrow(RangeError);
  });

  it("rejeitam valores não inteiros", () => {
    expect(() => addCents(1.5, 1)).toThrow(TypeError);
    expect(() => subtractCents(1, 0.5)).toThrow(TypeError);
  });
});

describe("toSafeCents", () => {
  it("converte BigInt dentro do intervalo e rejeita o resto", () => {
    expect(toSafeCents(BigInt(MAX))).toBe(MAX);
    expect(() => toSafeCents(BigInt(MAX) + BigInt(1))).toThrow(RangeError);
  });
});

describe("assertPositiveCents", () => {
  it("aceita só inteiros maiores que zero", () => {
    expect(() => assertPositiveCents(1)).not.toThrow();
    expect(() => assertPositiveCents(MAX)).not.toThrow();
    expect(() => assertPositiveCents(0)).toThrow(RangeError);
    expect(() => assertPositiveCents(-1)).toThrow(RangeError);
    expect(() => assertPositiveCents(1.5)).toThrow(TypeError);
  });
});

describe("allocatePercentages", () => {
  it("distribui pelo maior resto, somando exatamente 100", () => {
    // 41,5% · 33,5% · 25%: o arredondamento simples daria 42 + 34 + 25 = 101.
    expect(allocatePercentages([4_150, 3_350, 2_500])).toEqual([42, 33, 25]);
    // 33,3…% cada: o arredondamento simples daria 99.
    expect(allocatePercentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocatePercentages([2, 1])).toEqual([67, 33]);
  });

  it("resolve empates de resto sempre a favor do item que vem primeiro", () => {
    expect(allocatePercentages([1, 1, 1, 1, 1, 1])).toEqual([17, 17, 17, 17, 16, 16]);
    expect(allocatePercentages([1, 1, 1, 1, 1, 1])).toEqual(
      allocatePercentages([1, 1, 1, 1, 1, 1]),
    );
  });

  it("trata total zero, lista vazia e itens zerados", () => {
    expect(allocatePercentages([])).toEqual([]);
    expect(allocatePercentages([0, 0])).toEqual([0, 0]);
    expect(allocatePercentages([0, 500])).toEqual([0, 100]);
    expect(allocatePercentages([7])).toEqual([100]);
  });

  it("soma 100 e fica a menos de 1 ponto do valor exato em listas variadas", () => {
    // Gerador congruencial com semente fixa: os casos são sempre os mesmos.
    let seed = 20_261_126;
    const next = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    for (let round = 0; round < 200; round += 1) {
      const amounts = Array.from({ length: 1 + (next() % 9) }, () => next() % 1_000_000);
      const total = amounts.reduce((sum, value) => sum + value, 0);
      const percents = allocatePercentages(amounts);
      if (total === 0) {
        expect(percents.every((percent) => percent === 0)).toBe(true);
        continue;
      }
      expect(percents.reduce((sum, value) => sum + value, 0)).toBe(100);
      percents.forEach((percent, index) => {
        const exact = ((amounts[index] ?? 0) * 100) / total;
        expect(Math.abs(percent - exact)).toBeLessThan(1);
      });
    }
  });

  it("é exato com valores enormes", () => {
    expect(allocatePercentages([MAX, MAX])).toEqual([50, 50]);
    expect(allocatePercentages([MAX, 1])).toEqual([100, 0]);
  });

  it("rejeita valores negativos ou inválidos", () => {
    expect(() => allocatePercentages([10, -1])).toThrow(RangeError);
    expect(() => allocatePercentages([1.5])).toThrow(TypeError);
  });
});

describe("percentChange", () => {
  it("calcula a variação arredondada para o inteiro mais próximo", () => {
    expect(percentChange(110, 100)).toBe(10);
    expect(percentChange(90, 100)).toBe(-10);
    expect(percentChange(100, 100)).toBe(0);
    expect(percentChange(0, 100)).toBe(-100);
    expect(percentChange(300, 100)).toBe(200);
    expect(percentChange(1_004, 1_000)).toBe(0);
  });

  it("arredonda a metade para longe do zero", () => {
    expect(percentChange(1_005, 1_000)).toBe(1);
    expect(percentChange(995, 1_000)).toBe(-1);
    expect(percentChange(1_015, 1_000)).toBe(2);
  });

  it("devolve null sem base de comparação", () => {
    expect(percentChange(100, 0)).toBeNull();
    expect(percentChange(0, 0)).toBeNull();
  });

  it("usa o valor absoluto da base quando ela é negativa", () => {
    // De −100 para 50: subiu 150 sobre uma base de 100.
    expect(percentChange(50, -100)).toBe(150);
    expect(percentChange(-150, -100)).toBe(-50);
  });

  it("é exata com valores enormes e protege contra percentuais fora do intervalo seguro", () => {
    expect(percentChange(MAX, MAX - 1)).toBe(0);
    expect(percentChange(-MAX, MAX)).toBe(-200);
    // De 1 centavo para o máximo: o percentual não cabe num inteiro seguro.
    expect(() => percentChange(MAX, 1)).toThrow(RangeError);
    expect(() => percentChange(-MAX, 1)).toThrow(RangeError);
  });

  it("rejeita valores inválidos", () => {
    expect(() => percentChange(1.5, 100)).toThrow(TypeError);
    expect(() => percentChange(100, Number.NaN)).toThrow(TypeError);
  });
});
