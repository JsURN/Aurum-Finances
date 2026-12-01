/*
 * API pública da feature dashboard. `getDashboardData` é server-only: Client
 * Components devem importar apenas tipos daqui.
 */

export { getDashboardData } from "./queries/get-dashboard-data";
export { DashboardSkeleton } from "./components/dashboard-skeleton";
export { DashboardEdgeCasesView, DashboardView } from "./components/dashboard-view";
export type {
  AccountPosition,
  Attention,
  AttentionGroup,
  BalanceSummary,
  CardPosition,
  CashFlow,
  CashFlowMonth,
  CategoryBreakdown,
  CategorySlice,
  DashboardData,
  DashboardPeriod,
  DashboardSummary,
  DueStatus,
  ExpenseSummary,
  FlowSummary,
  GoalPosition,
  InvoiceStatus,
  InvoiceSummary,
  MonthComparison,
  MovementFlow,
  NetWorthSummary,
  PeriodNavigation,
  PeriodStatus,
  Position,
  RecentTransaction,
  RecentTransactions,
  Upcoming,
  UpcomingCommitment,
  UpcomingInvoice,
  UpcomingItem,
} from "./types/dashboard";
