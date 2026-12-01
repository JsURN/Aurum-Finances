import { FlaskConicalIcon, InfoIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDate, formatMonthYear } from "@/lib/format";

import type { DashboardData } from "../types/dashboard";
import { describePeriodStatus } from "../lib/presentation";
import { PeriodFilter } from "./period-filter";

/*
 * Barra abaixo do título: de onde vêm os dados, a data de referência, a situação
 * do mês e o filtro de período. Um período inválido no endereço não redireciona
 * (ADR-011): a página mostra o mês de referência e avisa, discretamente, por quê.
 */

type DashboardToolbarProps = {
  data: Pick<DashboardData, "source" | "asOf" | "period" | "navigation">;
  /** O endereço pediu um período que não foi aceito. */
  periodRejected: boolean;
};

export function DashboardToolbar({ data, periodRejected }: DashboardToolbarProps) {
  const { asOf, period, navigation, source } = data;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-3 sm:flex-row sm:items-end sm:justify-between sm:px-5">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <p className="font-display text-2xl leading-tight font-medium tracking-tight">
              {formatMonthYear(period.value)}
            </p>
            <p className="text-sm text-muted-foreground" data-testid="period-status">
              {describePeriodStatus(period)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {source === "demo" ? (
              <Badge variant="gold">
                <FlaskConicalIcon aria-hidden="true" />
                Dados demonstrativos
              </Badge>
            ) : null}
            <span className="text-sm text-muted-foreground">
              Data de referência: <time dateTime={asOf}>{formatDate(asOf)}</time>
            </span>
          </div>
        </div>
        {/* O filtro não encolhe: o texto à esquerda é que quebra linha. */}
        <PeriodFilter options={navigation.options} className="sm:shrink-0" />
      </div>

      {periodRejected ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
          <span>
            O período indicado no endereço não está disponível. Exibindo{" "}
            {formatMonthYear(period.value)}, o mês da data de referência.
          </span>
        </p>
      ) : null}
    </div>
  );
}
