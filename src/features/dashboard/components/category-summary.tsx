import { formatMonthYear } from "@/lib/format";

import type { CategoryBreakdown, DashboardPeriod } from "../types/dashboard";
import { CategoryChart } from "./category-chart";
import { DashboardSection } from "./dashboard-section";

/*
 * Despesas realizadas por categoria (ADR-015): rosca com a lista da etapa 03-B
 * como legenda interativa e alternativa textual. Os percentuais somam 100 (maior
 * resto, ADR-012) e continuam visíveis com a ocultação de valores (ADR-008).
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
      description={
        period.status === "current"
          ? `Despesas realizadas em ${monthLabel}, até a data de referência`
          : `Despesas realizadas em ${monthLabel}`
      }
    >
      {categories.slices.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {period.status === "future"
            ? "O mês ainda não começou. As categorias aparecem quando houver despesas realizadas."
            : `Nenhuma despesa realizada em ${monthLabel}.`}
        </p>
      ) : (
        <CategoryChart categories={categories} />
      )}
    </DashboardSection>
  );
}
