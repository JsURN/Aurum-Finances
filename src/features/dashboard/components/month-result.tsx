import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";

import { FlowIndicator } from "@/components/finance/flow-indicator";
import { Money } from "@/components/finance/money";
import { Badge } from "@/components/ui/badge";
import { formatMonthYear } from "@/lib/format";

import type { DashboardPeriod, DashboardSummary } from "../types/dashboard";
import { RESULT_LABELS, resultTone } from "../lib/presentation";
import { DashboardSection } from "./dashboard-section";

/*
 * Resultado do mês: receitas − despesas realizadas (fluxo, não saldo, ADR-012).
 * Pagamentos de fatura e transferências não entram, por isso o resultado pode
 * ser diferente da variação do saldo.
 */

const toneStyles = {
  positive: { icon: TrendingUpIcon, badge: "success", money: "income" },
  negative: { icon: TrendingDownIcon, badge: "danger", money: "expense" },
  neutral: { icon: MinusIcon, badge: "outline", money: "default" },
} as const;

export function MonthResult({
  summary,
  period,
}: {
  summary: DashboardSummary;
  period: DashboardPeriod;
}) {
  const monthLabel = formatMonthYear(period.value);

  if (period.status === "future") {
    return (
      <DashboardSection title="Resultado do mês" description={monthLabel}>
        <p className="text-sm leading-relaxed text-muted-foreground">
          O mês ainda não começou: não há receitas nem despesas realizadas. Os compromissos
          agendados aparecem nos indicadores e nos próximos vencimentos.
        </p>
        <dl className="grid gap-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <dt className="text-muted-foreground">Receitas previstas</dt>
            <dd>
              <Money cents={summary.income.forecastCents} />
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <dt className="text-muted-foreground">Despesas previstas</dt>
            <dd>
              <Money cents={summary.expenses.forecastCents} />
            </dd>
          </div>
        </dl>
      </DashboardSection>
    );
  }

  const tone = resultTone(summary.result.cents);
  const style = toneStyles[tone];
  const Icon = style.icon;
  const empty = summary.income.realizedCents === 0 && summary.expenses.realizedCents === 0;

  return (
    <DashboardSection
      title="Resultado do mês"
      description={
        period.status === "current" ? `${monthLabel}, até a data de referência` : monthLabel
      }
    >
      <dl className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <dt className="text-sm text-muted-foreground">Receitas realizadas</dt>
          <dd>
            <FlowIndicator type="income" cents={summary.income.realizedCents} hideLabel />
          </dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <dt className="text-sm text-muted-foreground">Despesas realizadas</dt>
          <dd>
            <FlowIndicator type="expense" cents={summary.expenses.realizedCents} hideLabel />
          </dd>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-border pt-3">
          <dt className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Resultado</span>
            <Badge variant={style.badge}>
              <Icon aria-hidden="true" />
              {RESULT_LABELS[tone]}
            </Badge>
          </dt>
          <dd className="font-display text-2xl leading-tight font-medium tracking-tight">
            <Money cents={summary.result.cents} signDisplay="always" tone={style.money} />
          </dd>
        </div>
      </dl>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {empty
          ? `Sem receitas nem despesas realizadas em ${monthLabel}.`
          : "Receitas menos despesas do período. Transferências e pagamentos de fatura não entram: a compra no cartão já é a despesa."}
      </p>
    </DashboardSection>
  );
}
