import { useId, type ReactNode } from "react";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

/*
 * Seção do dashboard: um Card que é uma região nomeada pelo próprio título (<h2>).
 * A descrição dá o contexto temporal ("Em 26/11/2026", "Seis meses até…") e nunca
 * leva valores monetários, para não vazar nada no nome acessível (ADR-008).
 * Espaçamento mais compacto que o Card padrão (ADR-015): o dashboard tem muitas
 * seções, e o respiro vem do espaço entre elas.
 */

type DashboardSectionProps = {
  title: string;
  /** Âncora da seção (ex.: o link "Ver vencimentos" da faixa de atenção). */
  id?: string;
  description?: ReactNode;
  /** Ação no canto do cabeçalho (ex.: um link "Ver todas"). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function DashboardSection({
  title,
  id,
  description,
  action,
  children,
  className,
  contentClassName,
}: DashboardSectionProps) {
  const headingId = useId();

  return (
    <Card
      id={id}
      // Uma seção com âncora recebe o foco ao ser alvo de um link "#id".
      tabIndex={id ? -1 : undefined}
      role="region"
      aria-labelledby={headingId}
      className={cn("scroll-mt-20 gap-4 py-4 sm:py-5", className)}
    >
      <CardHeader className="gap-1">
        <CardTitle>
          <h2 id={headingId} className="font-display text-xl font-medium tracking-tight">
            {title}
          </h2>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent className={cn("flex min-w-0 flex-1 flex-col gap-3", contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}
