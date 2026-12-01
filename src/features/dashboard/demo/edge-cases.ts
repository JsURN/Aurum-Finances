import type { YearMonth } from "@/lib/dates";

import type { DashboardData } from "../types/dashboard";
import type { FinanceDataset, Transaction } from "../types/finance";
import { buildDashboard, resolveDashboardPeriod } from "../selectors/build-dashboard";

/*
 * Fixtures de estados-limite do dashboard (ADR-015), SÓ para a página interna
 * /design-system/dashboard-states (que existe apenas em `next dev`) e os testes
 * de navegador dela. Não é usado pela fronteira de dados (`getDashboardData`) e
 * não altera o cenário demonstrativo principal.
 *
 * Três meses, cada um com um estado que o cenário principal não tem:
 * - 2026-01 (encerrado): só receitas, nenhuma despesa → rosca vazia;
 * - 2026-02 (encerrado): despesas numa única categoria → rosca de categoria única;
 * - 2026-03 (atual, referência em 15/03): nenhum compromisso e nenhuma fatura →
 *   faixa "Nenhuma pendência" e lista de vencimentos vazia.
 * Sem compras no cartão (nenhuma fatura) e sem compromissos agendados.
 */

const income = (id: string, date: Transaction["date"], amountCents: number): Transaction => ({
  kind: "income",
  id,
  date,
  description: "Salário de teste",
  amountCents,
  categoryId: "salary",
  accountId: "checking",
});

const expense = (
  id: string,
  date: Transaction["date"],
  amountCents: number,
  categoryId: string,
  description: string,
): Transaction => ({
  kind: "expense",
  id,
  date,
  description,
  amountCents,
  categoryId,
  payment: { method: "account", accountId: "checking" },
});

export const EDGE_CASES_DATASET: FinanceDataset = {
  source: "demo",
  asOf: "2026-03-15",
  historyStart: "2026-01-01",
  coverage: { start: "2026-01", end: "2026-03" },
  accounts: [
    {
      id: "checking",
      name: "Conta de teste",
      kind: "checking",
      institution: "Banco Exemplo",
      openingBalanceCents: 100_000,
    },
  ],
  cards: [
    {
      id: "card",
      name: "Cartão de teste",
      limitCents: 300_000,
      closingDay: 10,
      dueDay: 17,
      paymentAccountId: "checking",
    },
  ],
  categories: [
    { id: "salary", name: "Salário", flow: "income" },
    { id: "food", name: "Alimentação", flow: "expense" },
    { id: "housing", name: "Moradia", flow: "expense" },
  ],
  transactions: [
    income("jan-salary", "2026-01-05", 300_000),
    income("feb-salary", "2026-02-05", 300_000),
    expense("feb-market", "2026-02-08", 45_000, "food", "Mercado de teste"),
    expense("feb-bakery", "2026-02-20", 12_500, "food", "Padaria de teste"),
    income("mar-salary", "2026-03-05", 300_000),
    expense("mar-rent", "2026-03-07", 90_000, "housing", "Aluguel de teste"),
    expense("mar-market", "2026-03-10", 30_000, "food", "Mercado de teste"),
  ],
  commitments: [],
  goals: [],
};

export const EDGE_CASE_MONTHS = {
  noExpenses: "2026-01",
  singleCategory: "2026-02",
  noCommitments: "2026-03",
} as const satisfies Record<string, YearMonth>;

/** DTO de um mês das fixtures (período inválido → mês de referência, como na demo). */
export function getEdgeCaseDashboard(requestedPeriod: unknown): DashboardData {
  return buildDashboard(
    EDGE_CASES_DATASET,
    resolveDashboardPeriod(EDGE_CASES_DATASET, requestedPeriod),
  );
}
