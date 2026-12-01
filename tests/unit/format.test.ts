import { describe, expect, it } from "vitest";

import {
  assertCents,
  formatCompactCurrencyFromCents,
  formatCurrencyFromCents,
  formatCurrencyPartsFromCents,
  formatDate,
  formatDayMonth,
  formatMonthShort,
  formatMonthYear,
  formatPercent,
  formatShortDate,
} from "@/lib/format";

// O Intl pt-BR usa espaço não separável (U+00A0) entre "R$" e o número.
const NBSP = " ";
const MINUS = "−";
const brl = (text: string) => text.replace(" ", NBSP);

describe("formatCurrencyFromCents", () => {
  it("formata zero sem sinal", () => {
    expect(formatCurrencyFromCents(0)).toBe(brl("R$ 0,00"));
    expect(formatCurrencyFromCents(0, { signDisplay: "always" })).toBe(brl("R$ 0,00"));
  });

  it("trata -0 como zero", () => {
    expect(formatCurrencyFromCents(-0)).toBe(brl("R$ 0,00"));
  });

  it("formata valores positivos com separador de milhar", () => {
    expect(formatCurrencyFromCents(123_456)).toBe(brl("R$ 1.234,56"));
    expect(formatCurrencyFromCents(100_000_000)).toBe(brl("R$ 1.000.000,00"));
  });

  it("formata centavos com dois dígitos", () => {
    expect(formatCurrencyFromCents(1)).toBe(brl("R$ 0,01"));
    expect(formatCurrencyFromCents(9)).toBe(brl("R$ 0,09"));
    expect(formatCurrencyFromCents(10)).toBe(brl("R$ 0,10"));
    expect(formatCurrencyFromCents(99)).toBe(brl("R$ 0,99"));
    expect(formatCurrencyFromCents(105)).toBe(brl("R$ 1,05"));
  });

  it("formata negativos com o sinal de menos tipográfico (U+2212)", () => {
    expect(formatCurrencyFromCents(-123_456)).toBe(`${MINUS}${brl("R$ 1.234,56")}`);
    expect(formatCurrencyFromCents(-1)).toBe(`${MINUS}${brl("R$ 0,01")}`);
  });

  it("respeita signDisplay", () => {
    expect(formatCurrencyFromCents(500, { signDisplay: "always" })).toBe(`+${brl("R$ 5,00")}`);
    expect(formatCurrencyFromCents(-500, { signDisplay: "always" })).toBe(
      `${MINUS}${brl("R$ 5,00")}`,
    );
    expect(formatCurrencyFromCents(-500, { signDisplay: "never" })).toBe(brl("R$ 5,00"));
    expect(formatCurrencyFromCents(500, { signDisplay: "never" })).toBe(brl("R$ 5,00"));
  });

  it("é exato no limite do intervalo seguro de inteiros", () => {
    expect(formatCurrencyFromCents(Number.MAX_SAFE_INTEGER)).toBe(brl("R$ 90.071.992.547.409,91"));
    expect(formatCurrencyFromCents(Number.MAX_SAFE_INTEGER - 1)).toBe(
      brl("R$ 90.071.992.547.409,90"),
    );
    expect(formatCurrencyFromCents(-Number.MAX_SAFE_INTEGER)).toBe(
      `${MINUS}${brl("R$ 90.071.992.547.409,91")}`,
    );
  });

  it("rejeita valores fora do intervalo seguro", () => {
    expect(() => formatCurrencyFromCents(Number.MAX_SAFE_INTEGER + 1)).toThrow(TypeError);
    expect(() => formatCurrencyFromCents(-Number.MAX_SAFE_INTEGER - 1)).toThrow(TypeError);
    expect(() => formatCurrencyFromCents(Number.MAX_VALUE)).toThrow(TypeError);
  });

  it("rejeita valores não inteiros", () => {
    expect(() => formatCurrencyFromCents(10.5)).toThrow(TypeError);
    expect(() => formatCurrencyFromCents(0.1 + 0.2)).toThrow(TypeError);
    expect(() => formatCurrencyFromCents(-0.01)).toThrow(TypeError);
  });

  it("rejeita NaN e Infinity", () => {
    expect(() => formatCurrencyFromCents(Number.NaN)).toThrow(TypeError);
    expect(() => formatCurrencyFromCents(Number.POSITIVE_INFINITY)).toThrow(TypeError);
    expect(() => formatCurrencyFromCents(Number.NEGATIVE_INFINITY)).toThrow(TypeError);
  });

  it("rejeita tipos inválidos vindos de fora do TypeScript", () => {
    for (const invalid of ["100", null, undefined, {}, BigInt(100)]) {
      expect(() => formatCurrencyFromCents(invalid as unknown as number)).toThrow(TypeError);
    }
  });
});

describe("formatCurrencyPartsFromCents", () => {
  it("expõe o sinal e os separadores de milhar como partes", () => {
    const parts = formatCurrencyPartsFromCents(-123_456_789);
    expect(parts[0]).toEqual({ type: "sign", value: MINUS });
    expect(parts.filter((part) => part.type === "group").map((part) => part.value)).toEqual([
      ".",
      ".",
    ]);
    expect(parts.map((part) => part.value).join("")).toBe(formatCurrencyFromCents(-123_456_789));
  });
});

describe("assertCents", () => {
  it("aceita inteiros seguros e rejeita o resto", () => {
    expect(() => assertCents(0)).not.toThrow();
    expect(() => assertCents(Number.MAX_SAFE_INTEGER)).not.toThrow();
    expect(() => assertCents(1.5)).toThrow(TypeError);
    expect(() => assertCents("1")).toThrow(TypeError);
  });
});

// No formato compacto, "mil" e "mi" também vêm depois de um espaço não separável.
const nbsp = (text: string) => text.replaceAll(" ", NBSP);

describe("formatCompactCurrencyFromCents", () => {
  it("abrevia valores de eixo em pt-BR", () => {
    expect(formatCompactCurrencyFromCents(0)).toBe(nbsp("R$ 0"));
    expect(formatCompactCurrencyFromCents(50_000)).toBe(nbsp("R$ 500"));
    expect(formatCompactCurrencyFromCents(500_000)).toBe(nbsp("R$ 5 mil"));
    expect(formatCompactCurrencyFromCents(1_250_000)).toBe(nbsp("R$ 12,5 mil"));
    expect(formatCompactCurrencyFromCents(150_000_000)).toBe(nbsp("R$ 1,5 mi"));
  });

  it("usa o sinal de menos tipográfico e rejeita valores inválidos", () => {
    expect(formatCompactCurrencyFromCents(-500_000)).toBe(`${MINUS}${nbsp("R$ 5 mil")}`);
    expect(() => formatCompactCurrencyFromCents(1.5)).toThrow(TypeError);
  });
});

describe("formatPercent", () => {
  it("formata percentuais inteiros", () => {
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(64)).toBe("64%");
    expect(formatPercent(150)).toBe("150%");
  });

  it("rejeita percentuais não inteiros", () => {
    expect(() => formatPercent(12.5)).toThrow(TypeError);
    expect(() => formatPercent(Number.NaN)).toThrow(TypeError);
  });
});

describe("datas de calendário em pt-BR", () => {
  it("formata o período por extenso", () => {
    expect(formatMonthYear("2026-11")).toBe("Novembro de 2026");
    expect(formatMonthYear("2026-03")).toBe("Março de 2026");
    expect(formatMonthYear("2025-12")).toBe("Dezembro de 2025");
  });

  it("formata o mês curto dos gráficos", () => {
    expect(formatMonthShort("2026-11")).toBe("Nov/26");
    expect(formatMonthShort("2026-01")).toBe("Jan/26");
    expect(formatMonthShort("2100-02")).toBe("Fev/00");
    expect(formatMonthShort("2009-09")).toBe("Set/09");
  });

  it("formata a data completa das transações", () => {
    expect(formatDate("2026-11-26")).toBe("26/11/2026");
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
    expect(formatDate("2028-02-29")).toBe("29/02/2028");
  });

  it("formata dia e mês dos vencimentos", () => {
    expect(formatDayMonth("2026-12-05")).toBe("05 dez");
    expect(formatDayMonth("2026-05-31")).toBe("31 mai");
  });

  it("formata dia e mês numéricos", () => {
    expect(formatShortDate("2026-10-26")).toBe("26/10");
  });

  it("não depende do fuso: virada de mês e de ano saem exatamente como escritas", () => {
    // Com `new Date("2026-12-01")` num fuso a oeste de Greenwich, isto viraria 30/11.
    expect(formatDate("2026-12-01")).toBe("01/12/2026");
    expect(formatDate("2027-01-01")).toBe("01/01/2027");
    expect(formatMonthYear("2027-01")).toBe("Janeiro de 2027");
  });

  it("rejeita entradas inválidas", () => {
    for (const value of ["2026-13", "2026-1", "", "nov/2026"]) {
      expect(() => formatMonthYear(value as never)).toThrow(TypeError);
      expect(() => formatMonthShort(value as never)).toThrow(TypeError);
    }
    for (const value of ["2026-02-30", "2026-11-31", "26/11/2026", "2026-11-26T00:00"]) {
      expect(() => formatDate(value as never)).toThrow(TypeError);
      expect(() => formatDayMonth(value as never)).toThrow(TypeError);
    }
  });
});
