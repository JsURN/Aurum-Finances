import type { CalendarDate, DateRange, YearMonth } from "@/lib/dates";
import type { Progress } from "@/lib/progress";

import type { AccountKind, CategoryFlow, TransactionKind } from "./finance";

/*
 * O que os componentes do dashboard recebem (ADR-011): só centavos inteiros,
 * datas de calendário, nomes e status. É serializável (pode atravessar a fronteira
 * Server → Client Component) e não diz de onde os dados vieram nem quais regras
 * os produziram. Textos de interface e formatação ficam com os componentes.
 */

export type PeriodStatus = "past" | "current" | "future";

export type DashboardPeriod = {
  /** Mês selecionado. */
  value: YearMonth;
  start: CalendarDate;
  end: CalendarDate;
  /**
   * Data de corte: até onde o mês está realizado. Mês passado → último dia; mês
   * atual → data de referência; mês futuro → data de referência (nada realizado).
   */
  cutoff: CalendarDate;
  status: PeriodStatus;
};

export type PeriodNavigation = {
  options: readonly YearMonth[];
  previous: YearMonth | null;
  next: YearMonth | null;
};

/** Comparação com o mês anterior, no mesmo intervalo de dias (ADR-012). */
export type MonthComparison =
  | { status: "available"; window: DateRange; previousCents: number; changePercent: number }
  /** O mês anterior tem valor zero: não há base para um percentual. */
  | { status: "no-base"; window: DateRange }
  | { status: "unavailable"; reason: "no-history" | "future-period" };

export type BalanceSummary = {
  /** Soma dos saldos das contas na data de corte (valor acumulado). */
  cents: number;
  accountCount: number;
  date: CalendarDate;
  /** Saldo na data de corte menos o saldo no fim do mês anterior. Nulo no mês futuro. */
  variation: { cents: number; since: CalendarDate } | null;
};

export type NetWorthSummary = {
  /** Saldos das contas menos a dívida dos cartões (faturas abertas e fechadas não pagas). */
  cents: number;
  assetsCents: number;
  cardDebtCents: number;
  date: CalendarDate;
};

export type FlowSummary = {
  /** Realizado no mês até a data de corte. */
  realizedCents: number;
  /** Compromissos com vencimento no mês ainda não quitados na data de corte. */
  forecastCents: number;
  comparison: MonthComparison;
};

export type ExpenseSummary = FlowSummary & {
  paidByAccountCents: number;
  paidByCardCents: number;
};

export type InvoiceStatus = "open" | "closed" | "overdue" | "paid";

export type InvoiceSummary = {
  id: string;
  cardId: string;
  cardName: string;
  closingDate: CalendarDate;
  dueDate: CalendarDate;
  /** Compras da fatura até a data de corte (parcial enquanto ela está aberta). */
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  status: InvoiceStatus;
};

export type DashboardSummary = {
  balance: BalanceSummary;
  netWorth: NetWorthSummary;
  income: FlowSummary;
  expenses: ExpenseSummary;
  /** Receitas realizadas − despesas realizadas do mês (fluxo, não saldo). */
  result: { cents: number };
  /** Fatura não paga com o vencimento mais próximo, entre todos os cartões. */
  nextInvoice: InvoiceSummary | null;
};

export type CashFlowMonth =
  | { month: YearMonth; status: "no-history" }
  | {
      month: YearMonth;
      /** complete: mês fechado; partial: só até a data de corte; future: nada realizado. */
      status: "complete" | "partial" | "future";
      incomeCents: number;
      expenseCents: number;
      resultCents: number;
    };

export type CashFlow = {
  /** Os seis meses que terminam no mês selecionado, em ordem crescente. */
  months: readonly CashFlowMonth[];
};

export type CategorySlice = {
  /** Id da categoria, ou "other" para o agrupamento "Outros". */
  key: string;
  kind: "category" | "other";
  name: string;
  amountCents: number;
  /** Inteiro; a soma das fatias é exatamente 100. */
  percent: number;
  categoryIds: readonly string[];
};

export type CategoryBreakdown = {
  /** Igual às despesas realizadas do mês. */
  totalCents: number;
  /** Vazio quando não há despesas realizadas. */
  slices: readonly CategorySlice[];
};

export type MovementFlow = "income" | "expense" | "transfer";

export type RecentTransaction = {
  id: string;
  date: CalendarDate;
  description: string;
  kind: TransactionKind;
  flow: MovementFlow;
  /** Sempre positivo: o sentido vem de `flow`. */
  amountCents: number;
  /** Nulo em transferências e pagamentos de fatura. */
  categoryName: string | null;
  /** Conta ou cartão de onde o dinheiro sai (nulo em receitas). */
  from: string | null;
  /** Conta ou cartão para onde o dinheiro vai (nulo em despesas). */
  to: string | null;
};

export type RecentTransactions = {
  items: readonly RecentTransaction[];
  /** Total de lançamentos realizados no mês, além dos exibidos. */
  totalInPeriod: number;
};

export type DueStatus = "overdue" | "due-today" | "due-soon" | "scheduled";

type UpcomingBase = {
  id: string;
  dueDate: CalendarDate;
  /** Valor em aberto na data de corte. */
  amountCents: number;
  status: DueStatus;
  /** Dias até o vencimento; negativo quando vencido. */
  daysUntilDue: number;
};

export type UpcomingCommitment = UpcomingBase & {
  kind: "commitment";
  flow: CategoryFlow;
  description: string;
  categoryName: string;
  accountName: string;
};

export type UpcomingInvoice = UpcomingBase & {
  kind: "invoice";
  cardName: string;
  invoiceStatus: Exclude<InvoiceStatus, "paid">;
};

export type UpcomingItem = UpcomingCommitment | UpcomingInvoice;

export type Upcoming = {
  /** Último vencimento incluído na lista (ADR-012). Vencidos entram sempre. */
  horizon: CalendarDate;
  items: readonly UpcomingItem[];
  /** Faturas e contas a pagar da lista. */
  payableCents: number;
  /** Receitas esperadas da lista (ainda não recebidas). */
  expectedIncomeCents: number;
};

/** Quantidade e valor de um grupo de vencimentos, separados por sentido. */
export type AttentionGroup = {
  count: number;
  payableCount: number;
  receivableCount: number;
  /** Faturas e contas a pagar do grupo. */
  payableCents: number;
  /** Receitas esperadas do grupo. */
  receivableCents: number;
};

/**
 * Situação dos compromissos na data de corte do período (ADR-015). Resume a lista
 * de próximos vencimentos pelos status que o motor já calculou: não reclassifica
 * nada. No mês passado é um retrato do último dia; no mês futuro, da data de
 * referência (o mês ainda não começou).
 */
export type Attention = {
  /** Data em que a situação foi avaliada (a data de corte). */
  date: CalendarDate;
  /** Último dia da janela de "próximos dias" (data de corte + 7). */
  soonUntil: CalendarDate;
  /** Vencidos antes da data de corte e ainda pendentes nela. */
  overdue: AttentionGroup;
  /** Vencem na data de corte ou nos sete dias seguintes. */
  dueSoon: AttentionGroup;
};

export type AccountPosition = {
  id: string;
  name: string;
  kind: AccountKind;
  institution: string | null;
  balanceCents: number;
};

export type CardPosition = {
  id: string;
  name: string;
  limitCents: number;
  /** Compras ainda não pagas (faturas abertas e fechadas). */
  usedCents: number;
  /** Limite − utilizado. Fica negativo se o limite for ultrapassado. */
  availableCents: number;
  utilization: Progress;
  nextInvoice: InvoiceSummary | null;
};

export type GoalPosition = {
  id: string;
  name: string;
  targetCents: number;
  currentCents: number;
  deadline: YearMonth;
  accountName: string;
  progress: Progress;
};

export type Position = {
  date: CalendarDate;
  accounts: readonly AccountPosition[];
  /** Igual ao saldo consolidado. */
  accountsTotalCents: number;
  cards: readonly CardPosition[];
  goals: readonly GoalPosition[];
};

export type DashboardData = {
  source: "demo";
  /** Data de referência da fonte ("hoje"). */
  asOf: CalendarDate;
  period: DashboardPeriod;
  navigation: PeriodNavigation;
  summary: DashboardSummary;
  cashFlow: CashFlow;
  categories: CategoryBreakdown;
  recentTransactions: RecentTransactions;
  upcoming: Upcoming;
  attention: Attention;
  position: Position;
};
