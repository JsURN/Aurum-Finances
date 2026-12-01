import { Money } from "@/components/finance/money";
import { formatMonthYear, formatPercent } from "@/lib/format";

import type { CategoryBreakdown, DashboardPeriod } from "../types/dashboard";
import { DashboardSection } from "./dashboard-section";

/*
 * Despesas realizadas por categoria, em lista. Esta área recebe o gráfico de
 * rosca na etapa 03-C; a lista continua como a alternativa textual dele. Os
 * percentuais somam 100 (maior resto, ADR-012) e continuam visíveis com a
 * ocultação de valores (ADR-008).
 */

export function CategorySummary({
  categories,
  period,
  className,
}: {
  categories: CategoryBreakdown;
  period: DashboardPeriod;
  className?: string;
}) {
  const monthLabel = formatMonthYear(period.value);

  return (
    <DashboardSection
      title="Despesas por categoria"
      className={className}
      description={`Despesas realizadas em ${monthLabel}`}
    >
      {categories.slices.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {period.status === "future"
            ? "O mês ainda não começou. As categorias aparecem quando houver despesas realizadas."
            : `Nenhuma despesa realizada em ${monthLabel}.`}
        </p>
      ) : (
        <>
          <ol className="flex flex-col divide-y divide-border">
            {categories.slices.map((slice) => (
              <li
                key={slice.key}
                className="flex items-center justify-between gap-4 py-2.5 first:pt-0"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{slice.name}</span>
                  {slice.kind === "other" ? (
                    <span className="text-xs text-muted-foreground">
                      {slice.categoryIds.length} categorias agrupadas
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-baseline gap-3 text-sm">
                  <Money cents={slice.amountCents} />
                  <span className="w-10 text-right font-semibold text-gold tabular-nums">
                    {formatPercent(slice.percent)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-auto flex items-baseline justify-between gap-4 border-t border-border pt-3 text-sm">
            <span className="font-medium">Total</span>
            <Money cents={categories.totalCents} className="font-semibold" />
          </p>
        </>
      )}
    </DashboardSection>
  );
}
