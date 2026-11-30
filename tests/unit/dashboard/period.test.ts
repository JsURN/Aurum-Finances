import { describe, expect, it } from "vitest";

import {
  defaultPeriod,
  describePeriod,
  periodNavigation,
  previousMonthEnd,
  previousMonthWindow,
  realizedRange,
  resolvePeriod,
} from "@/features/dashboard/lib/period";

const RANGE = { start: "2025-12", end: "2026-12" } as const;

describe("resolvePeriod", () => {
  it("aceita um mês válido dentro do intervalo", () => {
    expect(resolvePeriod("2026-03", RANGE, "2026-11")).toBe("2026-03");
    expect(resolvePeriod("2025-12", RANGE, "2026-11")).toBe("2025-12");
    expect(resolvePeriod("2026-12", RANGE, "2026-11")).toBe("2026-12");
  });

  it("cai no padrão sem erro para entradas ausentes, inválidas ou repetidas", () => {
    for (const invalid of [
      undefined,
      null,
      "",
      "2026-1",
      "2026-13",
      "2026-00",
      "2026-11-01",
      " 2026-11",
      "novembro",
      ["2026-03", "2026-04"],
      ["2026-03"],
      202_603,
    ]) {
      expect(resolvePeriod(invalid, RANGE, "2026-11"), JSON.stringify(invalid)).toBe("2026-11");
    }
  });

  it("cai no padrão para meses fora do intervalo", () => {
    expect(resolvePeriod("2025-11", RANGE, "2026-11")).toBe("2026-11");
    expect(resolvePeriod("2027-01", RANGE, "2026-11")).toBe("2026-11");
  });

  it("rejeita um intervalo invertido", () => {
    expect(() => resolvePeriod("2026-03", { start: "2026-12", end: "2025-12" }, "2026-11")).toThrow(
      RangeError,
    );
  });
});

describe("defaultPeriod", () => {
  it("usa o mês da data de referência, limitado ao intervalo", () => {
    expect(defaultPeriod("2026-11-26", RANGE)).toBe("2026-11");
    expect(defaultPeriod("2025-06-10", RANGE)).toBe("2025-12");
    expect(defaultPeriod("2027-03-01", RANGE)).toBe("2026-12");
  });
});

describe("describePeriod e data de corte", () => {
  it("mês passado: o corte é o último dia do mês", () => {
    expect(describePeriod("2026-10", "2026-11-26")).toEqual({
      value: "2026-10",
      start: "2026-10-01",
      end: "2026-10-31",
      cutoff: "2026-10-31",
      status: "past",
    });
  });

  it("mês atual: o corte é a data de referência", () => {
    expect(describePeriod("2026-11", "2026-11-26")).toMatchObject({
      cutoff: "2026-11-26",
      status: "current",
    });
  });

  it("mês futuro: o corte é a data de referência, anterior ao início do mês", () => {
    const period = describePeriod("2026-12", "2026-11-26");
    expect(period).toMatchObject({ cutoff: "2026-11-26", status: "future" });
    expect(realizedRange(period, "2025-12-01")).toBeNull();
  });

  it("vira o ano: dezembro passado visto de janeiro", () => {
    expect(describePeriod("2025-12", "2026-01-05")).toMatchObject({
      status: "past",
      cutoff: "2025-12-31",
    });
  });
});

describe("realizedRange", () => {
  it("vai do início do mês (ou do histórico) até a data de corte", () => {
    expect(realizedRange(describePeriod("2026-11", "2026-11-26"), "2025-12-01")).toEqual({
      start: "2026-11-01",
      end: "2026-11-26",
    });
    expect(realizedRange(describePeriod("2026-11", "2026-11-26"), "2026-11-10")).toEqual({
      start: "2026-11-10",
      end: "2026-11-26",
    });
    expect(realizedRange(describePeriod("2026-10", "2026-11-26"), "2026-11-10")).toBeNull();
  });
});

describe("periodNavigation", () => {
  it("lista os 13 meses do intervalo e os vizinhos", () => {
    const navigation = periodNavigation("2026-11", RANGE);
    expect(navigation.options).toHaveLength(13);
    expect(navigation.previous).toBe("2026-10");
    expect(navigation.next).toBe("2026-12");
  });

  it("vira o ano entre janeiro e dezembro", () => {
    expect(periodNavigation("2026-01", RANGE).previous).toBe("2025-12");
    expect(periodNavigation("2025-12", RANGE).next).toBe("2026-01");
  });

  it("desabilita a navegação nos limites", () => {
    expect(periodNavigation("2025-12", RANGE).previous).toBeNull();
    expect(periodNavigation("2026-12", RANGE).next).toBeNull();
  });

  it("vale para qualquer intervalo, não só o da demonstração", () => {
    const navigation = periodNavigation("2024-02", { start: "2023-06", end: "2024-03" });
    expect(navigation.options).toHaveLength(10);
    expect(navigation.next).toBe("2024-03");
  });

  it("rejeita um período fora do intervalo", () => {
    expect(() => periodNavigation("2027-01", RANGE)).toThrow(RangeError);
  });
});

describe("previousMonthWindow", () => {
  it("mês atual: compara com o mesmo intervalo de dias do mês anterior", () => {
    expect(previousMonthWindow(describePeriod("2026-11", "2026-11-26"))).toEqual({
      start: "2026-10-01",
      end: "2026-10-26",
    });
  });

  it("limita o dia ao fim do mês anterior", () => {
    // 1 a 31/03 (mês atual com referência no dia 31) contra fevereiro inteiro.
    expect(previousMonthWindow(describePeriod("2026-03", "2026-03-31"))).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
    expect(previousMonthWindow(describePeriod("2026-03", "2026-03-30"))).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
  });

  it("mês passado: compara com o mês anterior inteiro", () => {
    // Fevereiro fechado (28 dias) contra janeiro inteiro (31 dias), não 1 a 28/01.
    expect(previousMonthWindow(describePeriod("2026-02", "2026-11-26"))).toEqual({
      start: "2026-01-01",
      end: "2026-01-31",
    });
  });

  it("vira o ano", () => {
    expect(previousMonthWindow(describePeriod("2026-01", "2026-11-26"))).toEqual({
      start: "2025-12-01",
      end: "2025-12-31",
    });
  });

  it("mês futuro: não há comparação", () => {
    expect(previousMonthWindow(describePeriod("2026-12", "2026-11-26"))).toBeNull();
  });

  it("a base da variação do saldo é o fim do mês anterior", () => {
    expect(previousMonthEnd(describePeriod("2026-01", "2026-11-26"))).toBe("2025-12-31");
    expect(previousMonthEnd(describePeriod("2026-03", "2026-11-26"))).toBe("2026-02-28");
  });
});
