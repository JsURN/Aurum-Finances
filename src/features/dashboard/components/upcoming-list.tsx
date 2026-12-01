import { AlertTriangleIcon, CalendarClockIcon, ClockIcon } from "lucide-react";

import { Money } from "@/components/finance/money";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDayMonth } from "@/lib/format";

import type { Upcoming, UpcomingItem } from "../types/dashboard";
import { INVOICE_STATUS_LABELS, describeDue } from "../lib/presentation";
import { DashboardSection } from "./dashboard-section";

/*
 * Próximos vencimentos: contas a pagar, receitas esperadas e faturas com valor em
 * aberto, com a situação calculada na data de referência da fonte (ADR-012). É só
 * leitura: não há ação de pagamento, porque ainda não existe onde registrá-lo.
 */

const statusIcons = {
  danger: AlertTriangleIcon,
  gold: ClockIcon,
  outline: CalendarClockIcon,
  success: CalendarClockIcon,
} as const;

function describeItem(item: UpcomingItem): { title: string; detail: string } {
  if (item.kind === "invoice") {
    return {
      title: `Fatura do ${item.cardName}`,
      detail:
        item.invoiceStatus === "open"
          ? "Fatura aberta: valor parcial"
          : `Fatura ${INVOICE_STATUS_LABELS[item.invoiceStatus].toLowerCase()}`,
    };
  }
  return {
    title: item.description,
    detail: `${item.flow === "income" ? "A receber" : "A pagar"} · ${item.categoryName} · ${item.accountName}`,
  };
}

export function UpcomingList({ upcoming, className }: { upcoming: Upcoming; className?: string }) {
  const { items, horizon } = upcoming;

  return (
    <DashboardSection
      title="Próximos vencimentos"
      className={className}
      description={
        <>
          Até <time dateTime={horizon}>{formatDate(horizon)}</time>. Os vencidos aparecem sempre.
        </>
      }
    >
      {items.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nenhum vencimento pendente até {formatDate(horizon)}.
        </p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-border">
            {items.map((item) => {
              const due = describeDue(item);
              const { title, detail } = describeItem(item);
              const StatusIcon = statusIcons[due.tone];
              const incoming = item.kind === "commitment" && item.flow === "income";
              // "05 dez" em dois blocos: o dia em destaque e o mês abaixo.
              const [day, month] = formatDayMonth(item.dueDate).split(" ");
              return (
                <li key={item.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <time
                    dateTime={item.dueDate}
                    className="flex w-12 shrink-0 flex-col items-center rounded-md border border-border py-1 text-center leading-tight"
                  >
                    <span className="font-display text-lg font-medium tabular-nums">{day}</span>{" "}
                    <span className="text-xs text-muted-foreground">{month}</span>
                  </time>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="min-w-0 truncate text-sm font-medium">{title}</span>
                      <span className="shrink-0 text-sm font-semibold">
                        <Money
                          cents={item.amountCents}
                          signDisplay={incoming ? "always" : "auto"}
                          tone={incoming ? "income" : "default"}
                        />
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{detail}</p>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant={due.tone}>
                        <StatusIcon aria-hidden="true" />
                        {due.badge}
                      </Badge>
                      <span>{due.relative}</span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
          <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">A pagar</dt>
              <dd className="font-semibold">
                <Money cents={upcoming.payableCents} />
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">A receber</dt>
              <dd className="font-semibold">
                <Money cents={upcoming.expectedIncomeCents} tone="income" />
              </dd>
            </div>
          </dl>
        </>
      )}
    </DashboardSection>
  );
}
