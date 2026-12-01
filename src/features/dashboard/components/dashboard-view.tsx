import { getDashboardData } from "../queries/get-dashboard-data";
import { CashFlowSummary } from "./cash-flow-summary";
import { CategorySummary } from "./category-summary";
import { DashboardToolbar } from "./dashboard-toolbar";
import { MonthResult } from "./month-result";
import { PeriodContent, PeriodTransitionProvider } from "./period-transition";
import {
  AccountsSection,
  CardsSection,
  FinancialPositionSection,
  GoalsSection,
} from "./position-sections";
import { RecentTransactionsList } from "./recent-transactions";
import { SummaryIndicators } from "./summary-indicators";
import { UpcomingList } from "./upcoming-list";

/*
 * Dashboard de um período (Server Component). Busca o DTO uma vez, pela fronteira
 * de dados (ADR-011), e o distribui às seções. Nenhuma seção calcula valores:
 * todas mostram o que o motor produziu, por isso os números batem entre si.
 *
 * Ordem (ADR-014): período → indicadores → análise do mês (resultado, fluxo e
 * categorias, onde entram os gráficos da etapa 03-C) → movimento (transações e
 * vencimentos) → posição (contas, cartões, metas e posição financeira).
 */

type DashboardViewProps = {
  /** `searchParams.period` cru, como veio do endereço. */
  requestedPeriod: string | string[] | undefined;
};

export async function DashboardView({ requestedPeriod }: DashboardViewProps) {
  const data = await getDashboardData(requestedPeriod);
  const periodRejected = requestedPeriod !== undefined && requestedPeriod !== data.period.value;
  const { period, summary } = data;

  return (
    <PeriodTransitionProvider value={period.value}>
      <DashboardToolbar data={data} periodRejected={periodRejected} />

      <PeriodContent>
        <SummaryIndicators summary={summary} period={period} />

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
            <MonthResult summary={summary} period={period} />
            <CashFlowSummary cashFlow={data.cashFlow} period={period} />
          </div>
          <CategorySummary categories={data.categories} period={period} className="lg:col-span-5" />
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <RecentTransactionsList
            transactions={data.recentTransactions}
            period={period}
            className="lg:col-span-7"
          />
          <UpcomingList upcoming={data.upcoming} className="lg:col-span-5" />
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          <AccountsSection position={data.position} />
          <CardsSection position={data.position} />
          <GoalsSection position={data.position} />
          <FinancialPositionSection netWorth={summary.netWorth} />
        </div>
      </PeriodContent>
    </PeriodTransitionProvider>
  );
}
