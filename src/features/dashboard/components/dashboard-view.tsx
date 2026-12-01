import { getEdgeCaseDashboard } from "../demo/edge-cases";
import { getDashboardData } from "../queries/get-dashboard-data";
import type { DashboardData } from "../types/dashboard";
import { AttentionStrip } from "./attention-strip";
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
 * Hierarquia (ADR-015): período → faixa de atenção → indicadores → gráficos
 * (fluxo e categorias) → resultado do mês → movimento (transações e vencimentos)
 * → posição (contas, cartões, metas e posição financeira).
 *
 * Colunas lado a lado usam `items-start`: um card não estica para acompanhar o
 * vizinho mais alto. Na posição, as quatro seções ficam em duas pilhas
 * independentes no desktop (contas + cartões, metas + posição), o que evita os
 * grandes vazios de uma grade com linhas de altura igual. A ordem do DOM é a da
 * leitura (contas → cartões → metas → posição) em qualquer largura: nada é
 * reordenado só visualmente.
 */

type DashboardViewProps = {
  /** `searchParams.period` cru, como veio do endereço. */
  requestedPeriod: string | string[] | undefined;
};

export async function DashboardView({ requestedPeriod }: DashboardViewProps) {
  const data = await getDashboardData(requestedPeriod);
  return (
    <DashboardContent
      data={data}
      periodRejected={requestedPeriod !== undefined && requestedPeriod !== data.period.value}
    />
  );
}

/**
 * Estados-limite com as fixtures de `demo/edge-cases.ts`, para a página interna
 * /design-system/dashboard-states (só em desenvolvimento) e os testes dela. Usa a
 * mesma composição do dashboard real; só a origem dos dados muda.
 */
export async function DashboardEdgeCasesView({ requestedPeriod }: DashboardViewProps) {
  const data = getEdgeCaseDashboard(
    typeof requestedPeriod === "string" ? requestedPeriod : undefined,
  );
  return (
    <DashboardContent
      data={data}
      periodRejected={requestedPeriod !== undefined && requestedPeriod !== data.period.value}
      basePath="/design-system/dashboard-states"
    />
  );
}

type DashboardContentProps = {
  data: DashboardData;
  /** O endereço pediu um período que não foi aceito. */
  periodRejected: boolean;
  /** Rota que o filtro de período usa (padrão: /dashboard). */
  basePath?: string;
};

/** A página do dashboard a partir de um DTO pronto. */
function DashboardContent({ data, periodRejected, basePath }: DashboardContentProps) {
  const { period, summary } = data;

  return (
    <PeriodTransitionProvider value={period.value} basePath={basePath}>
      <DashboardToolbar data={data} periodRejected={periodRejected} />

      <PeriodContent>
        <AttentionStrip attention={data.attention} period={period} />

        <SummaryIndicators summary={summary} period={period} />

        <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
          <CashFlowSummary
            cashFlow={data.cashFlow}
            period={period}
            asOf={data.asOf}
            className="lg:col-span-7"
          />
          <CategorySummary categories={data.categories} period={period} className="lg:col-span-5" />
        </div>

        <MonthResult summary={summary} period={period} />

        <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
          <RecentTransactionsList
            transactions={data.recentTransactions}
            period={period}
            className="lg:col-span-7"
          />
          <UpcomingList upcoming={data.upcoming} period={period} className="lg:col-span-5" />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
            <AccountsSection position={data.position} />
            <CardsSection position={data.position} />
          </div>
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
            <GoalsSection position={data.position} />
            <FinancialPositionSection netWorth={summary.netWorth} />
          </div>
        </div>
      </PeriodContent>
    </PeriodTransitionProvider>
  );
}
