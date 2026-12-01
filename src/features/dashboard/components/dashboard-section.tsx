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
 */

type DashboardSectionProps = {
  title: string;
  description?: ReactNode;
  /** Ação no canto do cabeçalho (ex.: um link "Ver todas"). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function DashboardSection({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: DashboardSectionProps) {
  const id = useId();

  return (
    <Card role="region" aria-labelledby={id} className={className}>
      <CardHeader>
        <CardTitle>
          <h2 id={id} className="font-display text-xl font-medium tracking-tight">
            {title}
          </h2>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent className={cn("flex min-w-0 flex-1 flex-col gap-4", contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}
