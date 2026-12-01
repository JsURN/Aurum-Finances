import { isDateWithin } from "@/lib/dates";
import { allocatePercentages, sumCents } from "@/lib/money";

import type { CategoryBreakdown, CategorySlice } from "../types/dashboard";
import { amountOf } from "../lib/ledger";
import { requireById } from "../lib/lookup";
import { realizedRange } from "../lib/period";
import type { SelectorContext } from "./context";

/*
 * Despesas realizadas do mês por categoria.
 * - Ordem: maior valor primeiro; empate pelo nome e depois pelo id.
 * - Até 6 categorias aparecem todas. Com mais, as 5 maiores aparecem e o resto vira
 *   "Outros" (nunca um "Outros" com uma categoria só).
 * - Percentuais pelo método do maior resto, calculados sobre as fatias exibidas:
 *   somam exatamente 100.
 * - O total é igual às despesas realizadas do mês (card e gráfico de fluxo).
 */

export const MAX_CATEGORY_SLICES = 6;
export const OTHER_CATEGORIES_KEY = "other";
export const OTHER_CATEGORIES_NAME = "Outros";

type CategoryTotal = { id: string; name: string; amountCents: number };

export function selectCategoryBreakdown(context: SelectorContext): CategoryBreakdown {
  const { dataset, period } = context;
  const range = realizedRange(period, dataset.historyStart);
  if (range === null) return { totalCents: 0, slices: [] };

  const amountsByCategory = new Map<string, number[]>();
  for (const transaction of dataset.transactions) {
    if (transaction.kind !== "expense" || !isDateWithin(transaction.date, range)) continue;
    const amounts = amountsByCategory.get(transaction.categoryId) ?? [];
    amounts.push(amountOf(transaction));
    amountsByCategory.set(transaction.categoryId, amounts);
  }

  const totals: CategoryTotal[] = [...amountsByCategory]
    .map(([id, amounts]) => ({
      id,
      name: requireById(context.categories, id, "Categoria").name,
      amountCents: sumCents(amounts),
    }))
    .sort(
      (a, b) =>
        b.amountCents - a.amountCents ||
        a.name.localeCompare(b.name, "pt-BR") ||
        (a.id < b.id ? -1 : 1),
    );
  if (totals.length === 0) return { totalCents: 0, slices: [] };

  const visible =
    totals.length > MAX_CATEGORY_SLICES ? totals.slice(0, MAX_CATEGORY_SLICES - 1) : totals;
  const grouped = totals.slice(visible.length);
  const groups: Omit<CategorySlice, "percent">[] = visible.map((total) => ({
    key: total.id,
    kind: "category",
    name: total.name,
    amountCents: total.amountCents,
    categoryIds: [total.id],
  }));
  if (grouped.length > 0) {
    groups.push({
      key: OTHER_CATEGORIES_KEY,
      kind: "other",
      name: OTHER_CATEGORIES_NAME,
      amountCents: sumCents(grouped.map((total) => total.amountCents)),
      categoryIds: grouped.map((total) => total.id),
    });
  }

  const percents = allocatePercentages(groups.map((group) => group.amountCents));
  return {
    totalCents: sumCents(totals.map((total) => total.amountCents)),
    slices: groups.map((group, index) => ({ ...group, percent: percents[index] ?? 0 })),
  };
}
