import { AlertTriangleIcon, CalendarClockIcon, ClockIcon } from "lucide-react";

import { Money } from "@/components/finance/money";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDayMonth } from "@/lib/format";

import type { DashboardPeriod, Upcoming, UpcomingItem } from "../types/dashboard";
import { INVOICE_STATUS_LABELS, describeDue } from "../lib/presentation";
import { UPCOMING_SECTION_ID } from "./attention-strip";
import { CollapsibleList } from "./collapsible-list";
import { DashboardSection } from "./dashboard-section";

/*
 * Próximos vencimentos: contas a pagar, receitas esperadas e faturas com valor em
 * aberto, com a situação calculada na data de corte (ADR-012). É só leitura: não
 * há ação de pagamento, porque ainda não existe onde registrá-lo.
 *
 * A lista mostra os cinco primeiros na ordem do motor (vencimento mais próximo
 * primeiro, então os vencidos vêm antes) e expande o resto (ADR-015). A contagem
 * total de vencidos fica na faixa de atenção, mesmo que passem de cinco.
 */

export const UPCOMING_INITIAL_COUNT = 5;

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

function UpcomingRow({ item }: { item: UpcomingItem }) {
  const due = describeDue(item);
  const { title, detail } = describeItem(item);
  const StatusIcon = statusIcons[due.tone];
  const incoming = item.kind === "commitment" && item.flow === "income";
  // "05 dez" em dois blocos: o dia em destaque e o mês abaixo.
  const [day, month] = formatDayMonth(item.dueDate).split(" ");

  return (
    <div className="flex items-start gap-3">
      <time
        dateTime={item.dueDate}
        className="flex w-11 shrink-0 flex-col items-center rounded-md border border-border py-1 text-center leading-tight"
      >
        <span className="font-display text-lg font-medium tabular-nums">{day}</span>{" "}
        <span className="text-xs font-medium text-muted-foreground">{month}</span>
      </time>
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <span className="text-sm font-medium break-words">{title}</span>
        <span className="text-right text-sm font-semibold">
          <Money
            cents={item.amountCents}
            signDisplay={incoming ? "always" : "auto"}
            tone={incoming ? "income" : "default"}
          />
        </span>
        <p className="col-span-2 text-sm break-words text-muted-foreground">{detail}</p>
        <p className="col-span-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <Badge variant={due.tone}>
            <StatusIcon aria-hidden="true" />
            {due.badge}
          </Badge>
          <span>{due.relative}</span>
        </p>
      </div>
    </div>
  );
}

export function UpcomingList({
  upcoming,
  period,
  className,
}: {
  upcoming: Upcoming;
  period: DashboardPeriod;
  className?: string;
}) {
  const { items, horizon } = upcoming;
  const hidden = items.length - UPCOMING_INITIAL_COUNT;

  return (
    <DashboardSection
      id={UPCOMING_SECTION_ID}
      title="Próximos vencimentos"
      className={className}
      description={
        <>
          {items.length > 0
            ? `${items.length} ${items.length === 1 ? "vencimento" : "vencimentos"} até `
            : "Até "}
          <time dateTime={horizon}>{formatDate(horizon)}</time>. Os vencidos aparecem sempre.
        </>
      }
    >
      {items.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nenhum vencimento pendente até {formatDate(horizon)}.
        </p>
      ) : (
        <>
          <CollapsibleList
            // Novo período, nova lista: volta recolhida.
            key={period.value}
            items={items.map((item) => ({ key: item.id, node: <UpcomingRow item={item} /> }))}
            initialCount={UPCOMING_INITIAL_COUNT}
            moreLabel={`Ver mais ${hidden} ${hidden === 1 ? "vencimento" : "vencimentos"}`}
            lessLabel="Mostrar menos"
            className="flex flex-col divide-y divide-border"
            itemClassName="py-2.5 first:pt-0 last:pb-0"
          />
          <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">A pagar na lista</dt>
              <dd className="font-semibold">
                <Money cents={upcoming.payableCents} />
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">A receber na lista</dt>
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
