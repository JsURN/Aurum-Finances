import type { CalendarDate, MonthRange } from "@/lib/dates";

/*
 * Configuração EXCLUSIVA da demonstração (ADR-011).
 *
 * A data de referência ("hoje") e o intervalo navegável da demo ficam só aqui. As
 * regras de negócio nunca leem estas constantes: elas recebem a data e o intervalo
 * pelo `FinanceDataset` que a fonte devolve. Na Fase 4, a fonte real vai informar
 * a data atual do usuário e o intervalo dos dados dele.
 *
 * A data é fixa para o cenário ser determinístico: os mesmos números, os mesmos
 * status de vencimento e os mesmos testes em qualquer dia em que a demo rodar.
 */

export type DemoConfig = {
  /** "Hoje" na demonstração: nada depois desta data foi realizado. */
  referenceDate: CalendarDate;
  /** Primeiro dia do histórico fictício. */
  historyStart: CalendarDate;
  /** Meses navegáveis na demo (inclui um mês futuro, sem nada realizado). */
  navigableRange: MonthRange;
};

export const DEMO_CONFIG = {
  referenceDate: "2026-11-26",
  historyStart: "2025-12-01",
  navigableRange: { start: "2025-12", end: "2026-12" },
} as const satisfies DemoConfig;
