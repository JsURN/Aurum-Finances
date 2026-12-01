import {
  AlertTriangleIcon,
  ArrowDownIcon,
  CircleCheckIcon,
  ClockIcon,
  HistoryIcon,
} from "lucide-react";

import { Money } from "@/components/finance/money";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { Attention, DashboardPeriod } from "../types/dashboard";
import { describeAttention, type AttentionTone } from "../lib/presentation";

/*
 * Faixa de atenção financeira (ADR-015): uma linha compacta logo abaixo do
 * período, antes dos indicadores, para que ninguém precise rolar a página para
 * saber se há algo vencido (nem no celular). Tudo vem do DTO (`attention`), que
 * só resume os status já calculados pelo motor. Cor nunca é o único sinal: cada
 * linha tem ícone e texto próprios.
 *
 * - Mês atual: situação de hoje.
 * - Mês passado: retrato do último dia do mês, marcado como "Histórico".
 * - Mês futuro: situação de hoje, dizendo que o mês ainda não começou; o que é
 *   do mês futuro aparece como previsto nos vencimentos, nunca como vencido.
 */

export const UPCOMING_SECTION_ID = "proximos-vencimentos";

const toneStyles = {
  danger: { icon: AlertTriangleIcon, className: "text-danger" },
  gold: { icon: ClockIcon, className: "text-gold" },
  success: { icon: CircleCheckIcon, className: "text-success" },
} as const satisfies Record<AttentionTone, { icon: unknown; className: string }>;

export function AttentionStrip({
  attention,
  period,
}: {
  attention: Attention;
  period: DashboardPeriod;
}) {
  const view = describeAttention(attention, period);

  return (
    <section
      aria-labelledby="attention-heading"
      data-testid="attention-strip"
      className="flex flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:gap-5"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 lg:max-w-64 lg:flex-col lg:items-start">
        <h2 id="attention-heading" className="text-sm font-semibold">
          Atenção financeira
        </h2>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {view.historical ? (
            <Badge variant="outline">
              <HistoryIcon aria-hidden="true" />
              Histórico
            </Badge>
          ) : null}
          <span>{view.context}</span>
        </p>
      </div>

      <ul className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-5">
        {view.lines.map((line) => {
          const style = toneStyles[line.tone];
          const Icon = style.icon;
          return (
            <li
              key={line.key}
              data-attention={line.key}
              className="flex min-w-0 items-start gap-2 text-sm"
            >
              <Icon aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", style.className)} />
              <span className="min-w-0">
                <span className="font-medium">{line.text}</span>
                {line.amount ? (
                  <span className="text-muted-foreground">
                    {" · "}
                    <span className="whitespace-nowrap">
                      <Money
                        cents={line.amount.cents}
                        tone={line.amount.flow === "receivable" ? "income" : "default"}
                        className="font-semibold"
                      />{" "}
                      {line.amount.flow === "receivable" ? "a receber" : "a pagar"}
                    </span>
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>

      <a
        href={`#${UPCOMING_SECTION_ID}`}
        className="inline-flex shrink-0 items-center gap-1 self-start rounded-md text-sm font-medium text-accent underline-offset-4 hover:underline lg:self-center"
      >
        Ver vencimentos
        <ArrowDownIcon aria-hidden="true" className="size-4" />
      </a>
    </section>
  );
}
