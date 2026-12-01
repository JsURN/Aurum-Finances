import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import type { MonthComparison } from "../types/dashboard";
import { describeComparison } from "../lib/presentation";

/*
 * Comparação com o mês anterior, só quando o motor a calculou (ADR-012). A cor
 * indica se a variação é boa ou ruim (receita subindo, despesa caindo), mas nunca
 * sozinha: há o ícone e o sinal. O percentual não é valor monetário e continua
 * visível com a ocultação ativa (ADR-008).
 */

const icons = { up: TrendingUpIcon, down: TrendingDownIcon, flat: MinusIcon } as const;

export function ComparisonLine({
  comparison,
  flow,
}: {
  comparison: MonthComparison;
  flow: "income" | "expense";
}) {
  const view = describeComparison(comparison, flow);

  if (view.kind === "message") {
    return <p className="text-sm leading-snug text-muted-foreground">{view.text}</p>;
  }

  const Icon = icons[view.trend];
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm leading-snug text-muted-foreground">
      <span
        className={cn(
          "inline-flex items-center gap-1 font-semibold tabular-nums",
          view.favorable === true && "text-success",
          view.favorable === false && "text-danger",
          view.favorable === null && "text-foreground",
        )}
      >
        <Icon aria-hidden="true" className="size-3.5" />
        {view.changeText}
      </span>
      <span>em relação a {view.windowText}</span>
    </p>
  );
}
