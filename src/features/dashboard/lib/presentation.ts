import {
  firstDayOfMonth,
  lastDayOfMonth,
  yearMonthOf,
  type CalendarDate,
  type DateRange,
} from "@/lib/dates";
import {
  formatDate,
  formatMonthShort,
  formatMonthYear,
  formatPercent,
  formatShortDate,
} from "@/lib/format";
import type { ProgressStatus } from "@/lib/progress";

import type {
  Attention,
  CashFlowMonth,
  DashboardPeriod,
  DueStatus,
  InvoiceStatus,
  MonthComparison,
  RecentTransaction,
  UpcomingItem,
} from "../types/dashboard";
import type { AccountKind, TransactionKind } from "../types/finance";

/*
 * Textos de interface do dashboard (ADR-014). Funções puras que transformam o DTO
 * em rótulos, sem calcular nada novo: os números continuam vindo do motor
 * (ADR-012). Nenhum texto daqui contém valores monetários, então todos podem ir
 * para atributos de acessibilidade sem furar a ocultação de valores (ADR-008).
 */

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/* Período ----------------------------------------------------------------- */

export function describePeriodStatus(period: DashboardPeriod): string {
  switch (period.status) {
    case "past":
      return "Mês encerrado";
    case "current":
      return `Mês atual, realizado até ${formatShortDate(period.cutoff)}`;
    case "future":
      return "Mês futuro: só compromissos previstos";
  }
}

/* Comparação com o mês anterior ------------------------------------------- */

export type Trend = "up" | "down" | "flat";

export type ComparisonView =
  | {
      kind: "change";
      trend: Trend;
      /** true: a variação é boa (receita subiu, despesa caiu). null: estável. */
      favorable: boolean | null;
      /** "+5%", "−12%" ou "Estável". */
      changeText: string;
      /** "01/10 a 26/10" ou "Outubro de 2026". */
      windowText: string;
    }
  | { kind: "message"; text: string };

/** O intervalo comparado, por extenso quando é um mês inteiro. */
export function describeWindow(window: DateRange): string {
  const month = yearMonthOf(window.start);
  if (window.start === firstDayOfMonth(month) && window.end === lastDayOfMonth(month)) {
    return formatMonthYear(month);
  }
  return `${formatShortDate(window.start)} a ${formatShortDate(window.end)}`;
}

export function describeComparison(
  comparison: MonthComparison,
  flow: "income" | "expense",
): ComparisonView {
  switch (comparison.status) {
    case "available": {
      const percent = comparison.changePercent;
      const trend: Trend = percent > 0 ? "up" : percent < 0 ? "down" : "flat";
      const changeText =
        trend === "flat"
          ? "Estável"
          : `${trend === "up" ? "+" : "−"}${formatPercent(Math.abs(percent))}`;
      const favorable = trend === "flat" ? null : (trend === "up") === (flow === "income");
      return {
        kind: "change",
        trend,
        favorable,
        changeText,
        windowText: describeWindow(comparison.window),
      };
    }
    case "no-base":
      return {
        kind: "message",
        text: `Sem base de comparação: nada ${flow === "income" ? "recebido" : "gasto"} de ${describeWindow(comparison.window)}`,
      };
    case "unavailable":
      return {
        kind: "message",
        text:
          comparison.reason === "future-period"
            ? "A comparação começa quando o mês começar"
            : "Sem histórico do mês anterior para comparar",
      };
  }
}

/* Resultado do mês --------------------------------------------------------- */

export type ResultTone = "positive" | "negative" | "neutral";

export function resultTone(cents: number): ResultTone {
  return cents > 0 ? "positive" : cents < 0 ? "negative" : "neutral";
}

export const RESULT_LABELS = {
  positive: "Resultado positivo",
  negative: "Resultado negativo",
  neutral: "Resultado neutro",
} as const satisfies Record<ResultTone, string>;

/* Lançamentos -------------------------------------------------------------- */

export const TRANSACTION_KIND_LABELS = {
  income: "Receita",
  expense: "Despesa",
  transfer: "Transferência",
  "invoice-payment": "Pagamento de fatura",
} as const satisfies Record<TransactionKind, string>;

/** Conta ou cartão envolvido: origem da despesa, destino da receita, ou os dois. */
export function describeTransactionAccount(transaction: RecentTransaction): string {
  const { from, to } = transaction;
  if (from && to) return `${from} → ${to}`;
  return from ?? to ?? "";
}

/* Contas ------------------------------------------------------------------- */

export const ACCOUNT_KIND_LABELS = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Dinheiro em espécie",
} as const satisfies Record<AccountKind, string>;

/* Vencimentos -------------------------------------------------------------- */

export const INVOICE_STATUS_LABELS = {
  open: "Aberta",
  closed: "Fechada",
  overdue: "Vencida",
  paid: "Paga",
} as const satisfies Record<InvoiceStatus, string>;

export type BadgeTone = "danger" | "gold" | "outline" | "success";

export type DueView = {
  /** Rótulo curto do selo ("Vencido", "Hoje", "Em breve", "Previsto"). */
  badge: string;
  tone: BadgeTone;
  /** Frase relativa à data de referência ("Vencido há 2 dias", "Vence em 9 dias"). */
  relative: string;
};

function isIncoming(item: UpcomingItem): boolean {
  return item.kind === "commitment" && item.flow === "income";
}

export function describeDue(item: UpcomingItem): DueView {
  const incoming = isIncoming(item);
  const days = item.daysUntilDue;
  const status: DueStatus = item.status;

  switch (status) {
    case "overdue":
      return {
        badge: incoming ? "Atrasado" : "Vencido",
        tone: "danger",
        relative: `${incoming ? "Atrasado" : "Vencido"} há ${plural(-days, "dia", "dias")}`,
      };
    case "due-today":
      return {
        badge: "Hoje",
        tone: "gold",
        relative: incoming ? "Previsto para hoje" : "Vence hoje",
      };
    case "due-soon":
    case "scheduled": {
      const when = days === 1 ? "amanhã" : `em ${plural(days, "dia", "dias")}`;
      return {
        badge: status === "due-soon" ? "Em breve" : "Previsto",
        tone: status === "due-soon" ? "gold" : "outline",
        relative: incoming ? `Previsto ${when}` : `Vence ${when}`,
      };
    }
  }
}

/* Metas -------------------------------------------------------------------- */

export function describeGoalStatus(status: ProgressStatus): { label: string; tone: BadgeTone } {
  switch (status) {
    case "complete":
      return { label: "Concluída", tone: "success" };
    case "exceeded":
      return { label: "Concluída e superada", tone: "success" };
    case "in-progress":
      return { label: "Em andamento", tone: "gold" };
    case "empty":
      return { label: "Não iniciada", tone: "outline" };
    case "no-target":
      return { label: "Sem valor-alvo", tone: "outline" };
  }
}

/* Atenção financeira ------------------------------------------------------- */

export type AttentionTone = "danger" | "gold" | "success";

export type AttentionLine = {
  key: "overdue" | "late-income" | "due-soon" | "clear";
  tone: AttentionTone;
  text: string;
  /** Valor a mostrar ao lado do texto (o componente formata e oculta). */
  amount: { cents: number; flow: "payable" | "receivable" } | null;
};

export type AttentionView = {
  /** Quando a situação foi avaliada ("Hoje, 26/11/2026", "Em 31/10/2026, …"). */
  context: string;
  /** Mês encerrado: a situação é um retrato histórico, não uma pendência atual. */
  historical: boolean;
  lines: AttentionLine[];
};

/** Resume a situação dos vencimentos (ADR-015). Só conta o que o seletor já classificou. */
export function describeAttention(attention: Attention, period: DashboardPeriod): AttentionView {
  const { overdue, dueSoon } = attention;
  const historical = period.status === "past";
  const date = formatDate(attention.date);
  const context =
    period.status === "past"
      ? `Em ${date}, último dia de ${formatMonthYear(period.value)}`
      : period.status === "current"
        ? `Hoje, ${date}`
        : `Hoje, ${date}. ${formatMonthYear(period.value)} ainda não começou`;

  const lines: AttentionLine[] = [];
  if (overdue.payableCount > 0) {
    lines.push({
      key: "overdue",
      tone: "danger",
      text: plural(overdue.payableCount, "compromisso vencido", "compromissos vencidos"),
      amount: { cents: overdue.payableCents, flow: "payable" },
    });
  }
  if (overdue.receivableCount > 0) {
    lines.push({
      key: "late-income",
      tone: "gold",
      text: plural(overdue.receivableCount, "recebimento atrasado", "recebimentos atrasados"),
      amount: { cents: overdue.receivableCents, flow: "receivable" },
    });
  }
  if (dueSoon.count > 0) {
    const window = historical ? "nos 7 dias seguintes" : "nos próximos 7 dias";
    lines.push({
      key: "due-soon",
      tone: "gold",
      text: `${plural(dueSoon.count, "vencimento", "vencimentos")} ${window} (até ${formatShortDate(attention.soonUntil)})`,
      amount:
        dueSoon.payableCount > 0
          ? { cents: dueSoon.payableCents, flow: "payable" }
          : { cents: dueSoon.receivableCents, flow: "receivable" },
    });
  }
  if (lines.length === 0) {
    lines.push({
      key: "clear",
      tone: "success",
      text: historical
        ? "Nenhuma pendência: nada vencido e nada vencia nos 7 dias seguintes"
        : "Nenhuma pendência: nada vencido e nada vence nos próximos 7 dias",
      amount: null,
    });
  }
  return { context, historical, lines };
}

/* Fluxo financeiro (gráfico) ----------------------------------------------- */

export type CashFlowMonthView = {
  /** "Nov/26". */
  label: string;
  /** "Novembro de 2026". */
  fullLabel: string;
  /** Segunda linha do eixo: "até 26/11", "sem dados", "futuro" ou nada. */
  note: string | null;
  /** Situação do mês por extenso, para o tooltip e a tabela. */
  detail: string;
};

/**
 * Rótulos de um mês do gráfico de fluxo. Mês sem histórico, mês futuro e mês
 * parcial nunca se parecem com um mês fechado (ADR-012, ADR-015).
 */
export function describeCashFlowMonth(month: CashFlowMonth, asOf: CalendarDate): CashFlowMonthView {
  const base = { label: formatMonthShort(month.month), fullLabel: formatMonthYear(month.month) };
  switch (month.status) {
    case "no-history":
      return { ...base, note: "sem dados", detail: "Sem histórico neste mês" };
    case "future":
      return { ...base, note: "futuro", detail: "Mês futuro: nada realizado" };
    case "partial":
      return yearMonthOf(asOf) === month.month
        ? {
            ...base,
            note: `até ${formatShortDate(asOf)}`,
            detail: `Mês parcial: realizado até ${formatDate(asOf)}`,
          }
        : { ...base, note: "parcial", detail: "Mês parcial: o histórico começa neste mês" };
    case "complete":
      return { ...base, note: null, detail: "Mês encerrado" };
  }
}
