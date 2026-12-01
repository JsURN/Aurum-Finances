import type { CalendarDate, YearMonth } from "@/lib/dates";

import { describePeriod } from "@/features/dashboard/lib/period";
import {
  createSelectorContext,
  type SelectorContext,
} from "@/features/dashboard/selectors/context";
import type {
  Commitment,
  CreditCard,
  ExpenseTransaction,
  FinanceDataset,
  IncomeTransaction,
  InvoicePaymentTransaction,
  TransferTransaction,
} from "@/features/dashboard/types/finance";

/*
 * Conjunto de dados mínimo, montado à mão, para testar cada regra isoladamente.
 * Referência em 15/03/2026, histórico a partir de 01/01/2026, cartão que fecha no
 * dia 10 e vence no dia 17. Os valores são fictícios.
 */

export const CARD: CreditCard = {
  id: "card",
  name: "Cartão de teste",
  limitCents: 500_000,
  closingDay: 10,
  dueDay: 17,
  paymentAccountId: "checking",
};

export function createDataset(overrides: Partial<FinanceDataset> = {}): FinanceDataset {
  return {
    source: "demo",
    asOf: "2026-03-15",
    historyStart: "2026-01-01",
    coverage: { start: "2026-01", end: "2026-04" },
    accounts: [
      {
        id: "checking",
        name: "Conta de teste",
        kind: "checking",
        institution: "Banco de teste",
        openingBalanceCents: 100_000,
      },
      {
        id: "savings",
        name: "Poupança de teste",
        kind: "savings",
        institution: null,
        openingBalanceCents: 50_000,
      },
    ],
    cards: [CARD],
    categories: [
      { id: "salary", name: "Salário", flow: "income" },
      { id: "food", name: "Alimentação", flow: "expense" },
      { id: "housing", name: "Moradia", flow: "expense" },
      { id: "transport", name: "Transporte", flow: "expense" },
      { id: "health", name: "Saúde", flow: "expense" },
      { id: "leisure", name: "Lazer", flow: "expense" },
      { id: "shopping", name: "Compras", flow: "expense" },
      { id: "education", name: "Educação", flow: "expense" },
    ],
    transactions: [],
    commitments: [],
    goals: [],
    ...overrides,
  };
}

export function income(
  id: string,
  date: CalendarDate,
  amountCents: number,
  accountId = "checking",
): IncomeTransaction {
  return {
    kind: "income",
    id,
    date,
    description: id,
    amountCents,
    categoryId: "salary",
    accountId,
  };
}

export function accountExpense(
  id: string,
  date: CalendarDate,
  amountCents: number,
  categoryId = "food",
  accountId = "checking",
): ExpenseTransaction {
  return {
    kind: "expense",
    id,
    date,
    description: id,
    amountCents,
    categoryId,
    payment: { method: "account", accountId },
  };
}

export function cardExpense(
  id: string,
  date: CalendarDate,
  amountCents: number,
  categoryId = "food",
  cardId = CARD.id,
): ExpenseTransaction {
  return {
    kind: "expense",
    id,
    date,
    description: id,
    amountCents,
    categoryId,
    payment: { method: "card", cardId },
  };
}

export function transfer(
  id: string,
  date: CalendarDate,
  amountCents: number,
  fromAccountId = "checking",
  toAccountId = "savings",
): TransferTransaction {
  return { kind: "transfer", id, date, description: id, amountCents, fromAccountId, toAccountId };
}

export function invoicePayment(
  id: string,
  date: CalendarDate,
  amountCents: number,
  invoiceDueDate: CalendarDate,
  cardId = CARD.id,
): InvoicePaymentTransaction {
  return {
    kind: "invoice-payment",
    id,
    date,
    description: id,
    amountCents,
    fromAccountId: "checking",
    cardId,
    invoiceDueDate,
  };
}

export function commitment(
  id: string,
  dueDate: CalendarDate,
  amountCents: number,
  overrides: Partial<Commitment> = {},
): Commitment {
  return {
    id,
    description: id,
    dueDate,
    amountCents,
    flow: "expense",
    categoryId: "housing",
    accountId: "checking",
    settledByTransactionId: null,
    ...overrides,
  };
}

export function contextFor(dataset: FinanceDataset, month: YearMonth): SelectorContext {
  return createSelectorContext(dataset, describePeriod(month, dataset.asOf));
}
