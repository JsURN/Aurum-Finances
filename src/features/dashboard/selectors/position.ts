import { subtractCents, sumCents } from "@/lib/money";
import { calculateProgress } from "@/lib/progress";

import type { Position } from "../types/dashboard";
import { accountBalancesAt, cardDebtAt } from "../lib/ledger";
import { requireById } from "../lib/lookup";
import { toInvoiceSummary, type SelectorContext } from "./context";

/*
 * Posição na data de corte: saldo de cada conta (a soma é o saldo consolidado),
 * limite utilizado de cada cartão e progresso das metas (saldo da conta vinculada).
 */

export function selectPosition(context: SelectorContext): Position {
  const { dataset, period } = context;
  const balances = accountBalancesAt(dataset, period.cutoff);
  const balanceOf = (accountId: string) => requireById(balances, accountId, "Saldo da conta");

  const accounts = dataset.accounts.map((account) => ({
    id: account.id,
    name: account.name,
    kind: account.kind,
    institution: account.institution,
    balanceCents: balanceOf(account.id),
  }));

  const cards = dataset.cards.map((card) => {
    const usedCents = Math.max(0, cardDebtAt(dataset, card.id, period.cutoff));
    const nextInvoice = context.unpaidInvoices.find((invoice) => invoice.cardId === card.id);
    return {
      id: card.id,
      name: card.name,
      limitCents: card.limitCents,
      usedCents,
      availableCents: subtractCents(card.limitCents, usedCents),
      utilization: calculateProgress(usedCents, card.limitCents),
      nextInvoice: nextInvoice ? toInvoiceSummary(context, nextInvoice) : null,
    };
  });

  const goals = dataset.goals.map((goal) => {
    const currentCents = balanceOf(goal.accountId);
    return {
      id: goal.id,
      name: goal.name,
      targetCents: goal.targetCents,
      currentCents,
      deadline: goal.deadline,
      accountName: requireById(context.accounts, goal.accountId, "Conta").name,
      progress: calculateProgress(currentCents, goal.targetCents),
    };
  });

  return {
    date: period.cutoff,
    accounts,
    accountsTotalCents: sumCents(accounts.map((account) => account.balanceCents)),
    cards,
    goals,
  };
}
