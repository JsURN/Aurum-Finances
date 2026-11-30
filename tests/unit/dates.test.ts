import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  compareDates,
  compareMonths,
  dateInMonth,
  dayOfMonth,
  daysBetween,
  daysInMonth,
  firstDayOfMonth,
  isCalendarDate,
  isDateWithin,
  isLeapYear,
  isMonthWithin,
  isYearMonth,
  lastDayOfMonth,
  listMonths,
  maxDate,
  minDate,
  monthsBetween,
  parseCalendarDate,
  toCalendarDate,
  toYearMonth,
  yearMonthOf,
} from "@/lib/dates";

describe("validação de datas e meses", () => {
  it("aceita datas reais no formato AAAA-MM-DD", () => {
    for (const valid of ["2026-11-26", "2024-02-29", "2000-02-29", "0001-01-01", "9999-12-31"]) {
      expect(isCalendarDate(valid)).toBe(true);
    }
  });

  it("rejeita datas inexistentes ou fora do formato", () => {
    for (const invalid of [
      "2026-02-29", // 2026 não é bissexto
      "1900-02-29", // múltiplo de 100 que não é de 400
      "2026-04-31",
      "2026-13-01",
      "2026-00-10",
      "2026-11-00",
      "0000-01-01",
      "2026-1-05",
      "26-11-2026",
      " 2026-11-26",
      "2026-11-26T00:00",
      "",
    ]) {
      expect(isCalendarDate(invalid), invalid).toBe(false);
    }
    expect(isCalendarDate(20261126)).toBe(false);
    expect(isCalendarDate(null)).toBe(false);
  });

  it("valida meses AAAA-MM", () => {
    expect(isYearMonth("2026-11")).toBe(true);
    expect(isYearMonth("2026-12")).toBe(true);
    for (const invalid of ["2026-13", "2026-00", "2026-1", "2026-11-01", "abc", "", undefined]) {
      expect(isYearMonth(invalid), String(invalid)).toBe(false);
    }
  });

  it("lança TypeError ao interpretar texto inválido", () => {
    expect(() => parseCalendarDate("2026-02-30")).toThrow(TypeError);
    expect(() => yearMonthOf("ontem" as never)).toThrow(TypeError);
    expect(() => compareDates("2026-11-26", "2026-11-31")).toThrow(TypeError);
  });

  it("lança RangeError ao montar componentes inválidos", () => {
    expect(() => toCalendarDate(2026, 2, 29)).toThrow(RangeError);
    expect(() => toCalendarDate(2026, 13, 1)).toThrow(RangeError);
    expect(() => toCalendarDate(10_000, 1, 1)).toThrow(RangeError);
    expect(() => toYearMonth(2026, 0)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 1.5)).toThrow(RangeError);
  });
});

describe("anos bissextos e tamanho dos meses", () => {
  it("segue a regra gregoriana", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });

  it("calcula o último dia de cada mês", () => {
    expect(lastDayOfMonth("2024-02")).toBe("2024-02-29");
    expect(lastDayOfMonth("2026-02")).toBe("2026-02-28");
    expect(lastDayOfMonth("2100-02")).toBe("2100-02-28");
    expect(lastDayOfMonth("2026-04")).toBe("2026-04-30");
    expect(lastDayOfMonth("2026-12")).toBe("2026-12-31");
    expect(firstDayOfMonth("2026-12")).toBe("2026-12-01");
  });

  it("limita o dia ao fim do mês", () => {
    expect(dateInMonth("2026-02", 31)).toBe("2026-02-28");
    expect(dateInMonth("2024-02", 31)).toBe("2024-02-29");
    expect(dateInMonth("2026-04", 31)).toBe("2026-04-30");
    expect(dateInMonth("2026-11", 5)).toBe("2026-11-05");
    expect(() => dateInMonth("2026-11", 0)).toThrow(RangeError);
    expect(() => dateInMonth("2026-11", 32)).toThrow(RangeError);
  });
});

describe("aritmética de meses", () => {
  it("vira o ano nos dois sentidos", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2025-12", 1)).toBe("2026-01");
    expect(addMonths("2026-11", 13)).toBe("2027-12");
    expect(addMonths("2026-11", -13)).toBe("2025-10");
    expect(addMonths("2026-11", -24)).toBe("2024-11");
    expect(addMonths("2026-11", 0)).toBe("2026-11");
  });

  it("conta meses entre dois meses", () => {
    expect(monthsBetween("2025-12", "2026-12")).toBe(12);
    expect(monthsBetween("2026-12", "2025-12")).toBe(-12);
    expect(monthsBetween("2026-11", "2026-11")).toBe(0);
  });

  it("lista os meses de um intervalo", () => {
    const months = listMonths({ start: "2025-12", end: "2026-12" });
    expect(months).toHaveLength(13);
    expect(months[0]).toBe("2025-12");
    expect(months[1]).toBe("2026-01");
    expect(months.at(-1)).toBe("2026-12");
    expect(listMonths({ start: "2026-11", end: "2026-11" })).toEqual(["2026-11"]);
    expect(() => listMonths({ start: "2026-12", end: "2026-11" })).toThrow(RangeError);
  });

  it("rejeita resultados fora do calendário e contagens não inteiras", () => {
    expect(() => addMonths("9999-12", 1)).toThrow(RangeError);
    expect(() => addMonths("2026-11", 1.5)).toThrow(TypeError);
  });
});

describe("aritmética de dias", () => {
  it("soma dias atravessando mês, ano e fevereiro", () => {
    expect(addDays("2026-11-26", 4)).toBe("2026-11-30");
    expect(addDays("2026-11-26", 5)).toBe("2026-12-01");
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-11-26", 30)).toBe("2026-12-26");
    expect(addDays("2026-11-26", 0)).toBe("2026-11-26");
  });

  it("conta dias corridos nos dois sentidos", () => {
    expect(daysBetween("2026-11-24", "2026-11-26")).toBe(2);
    expect(daysBetween("2026-11-26", "2026-11-24")).toBe(-2);
    expect(daysBetween("2025-12-31", "2026-01-01")).toBe(1);
    expect(daysBetween("2024-02-28", "2024-03-01")).toBe(2);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
    expect(daysBetween("1970-01-01", "2000-01-01")).toBe(10_957);
    expect(daysBetween("2026-01-01", "2027-01-01")).toBe(365);
    expect(daysBetween("2024-01-01", "2025-01-01")).toBe(366);
  });

  it("é consistente: somar a diferença leva de volta à data", () => {
    const start = "2023-01-01";
    for (let offset = -800; offset <= 1_600; offset += 37) {
      const date = addDays(start, offset);
      expect(daysBetween(start, date)).toBe(offset);
      expect(isCalendarDate(date)).toBe(true);
    }
  });

  it("rejeita resultados fora dos anos 1–9999", () => {
    expect(() => addDays("9999-12-31", 1)).toThrow(RangeError);
    expect(() => addDays("0001-01-01", -1)).toThrow(RangeError);
    expect(() => addDays("2026-11-26", 0.5)).toThrow(TypeError);
  });
});

describe("comparação e intervalos", () => {
  it("compara datas e meses cronologicamente", () => {
    expect(compareDates("2026-11-26", "2026-12-01")).toBe(-1);
    expect(compareDates("2026-12-01", "2026-11-26")).toBe(1);
    expect(compareDates("2026-11-26", "2026-11-26")).toBe(0);
    expect(compareMonths("2025-12", "2026-01")).toBe(-1);
    expect(minDate("2026-11-26", "2026-11-30")).toBe("2026-11-26");
    expect(maxDate("2026-11-26", "2026-11-30")).toBe("2026-11-30");
  });

  it("verifica pertinência com os extremos incluídos", () => {
    const november = { start: "2026-11-01", end: "2026-11-30" } as const;
    expect(isDateWithin("2026-11-01", november)).toBe(true);
    expect(isDateWithin("2026-11-30", november)).toBe(true);
    expect(isDateWithin("2026-12-01", november)).toBe(false);
    expect(isMonthWithin("2025-12", { start: "2025-12", end: "2026-12" })).toBe(true);
    expect(isMonthWithin("2025-11", { start: "2025-12", end: "2026-12" })).toBe(false);
  });

  it("extrai mês e dia", () => {
    expect(yearMonthOf("2026-11-26")).toBe("2026-11");
    expect(dayOfMonth("2026-11-26")).toBe(26);
  });
});
