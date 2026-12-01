import { addDays } from "@/lib/dates";
import { sumCents } from "@/lib/money";

import type {
  Attention,
  AttentionGroup,
  DashboardPeriod,
  DueStatus,
  Upcoming,
  UpcomingItem,
} from "../types/dashboard";
import { DUE_SOON_DAYS } from "../lib/commitments";

/*
 * Faixa de atenção financeira (ADR-015): resume os próximos vencimentos pelos
 * status que `dueStatusAt` já atribuiu na data de corte. Não há regra nova de
 * classificação aqui, só contagem e soma. Como os vencidos entram sempre na lista
 * e a janela de sete dias cabe no horizonte dela (30 dias), nada fica de fora.
 */

const SOON_STATUSES: readonly DueStatus[] = ["due-today", "due-soon"];

function isReceivable(item: UpcomingItem): boolean {
  return item.kind === "commitment" && item.flow === "income";
}

function groupOf(items: readonly UpcomingItem[]): AttentionGroup {
  const receivable = items.filter(isReceivable);
  const payable = items.filter((item) => !isReceivable(item));
  return {
    count: items.length,
    payableCount: payable.length,
    receivableCount: receivable.length,
    payableCents: sumCents(payable.map((item) => item.amountCents)),
    receivableCents: sumCents(receivable.map((item) => item.amountCents)),
  };
}

export function selectAttention(upcoming: Upcoming, period: DashboardPeriod): Attention {
  return {
    date: period.cutoff,
    soonUntil: addDays(period.cutoff, DUE_SOON_DAYS),
    overdue: groupOf(upcoming.items.filter((item) => item.status === "overdue")),
    dueSoon: groupOf(upcoming.items.filter((item) => SOON_STATUSES.includes(item.status))),
  };
}
