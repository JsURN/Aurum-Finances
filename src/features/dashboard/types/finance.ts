import type { CalendarDate, MonthRange, YearMonth } from "@/lib/dates";

/*
 * Modelo dos dados de origem do dashboard (ADR-011).
 *
 * É o contrato entre a fonte de dados e o motor de cálculo: hoje, a fonte é o
 * cenário demonstrativo (`demo/`); na Fase 4, as queries do Prisma vão devolver
 * este mesmo formato, filtrado pelo `userId` da sessão. Quando os domínios
 * ganharem features próprias (contas, transações, cartões), estes tipos migram
 * para lá.
 *
 * Convenções:
 * - Valores em centavos inteiros (ADR-002). `amountCents` é sempre > 0: o sentido
 *   (entrada ou saída) vem do tipo do lançamento, nunca do sinal.
 * - Datas de calendário sem fuso (`CalendarDate`, "AAAA-MM-DD").
 * - Faturas de cartão não são armazenadas: são calculadas a partir das compras
 *   (ADR-013).
 */

export type AccountKind = "checking" | "savings" | "cash";

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  /** Instituição (fictícia na demonstração). Nula para dinheiro em espécie. */
  institution: string | null;
  /** Saldo no dia anterior a `historyStart`. Pode ser zero ou negativo. */
  openingBalanceCents: number;
};

export type CreditCard = {
  id: string;
  name: string;
  limitCents: number;
  /** Dia do fechamento (1–31, limitado ao fim do mês). */
  closingDay: number;
  /** Dia do vencimento (1–31, limitado ao fim do mês). */
  dueDay: number;
  /** Conta que costuma pagar a fatura. */
  paymentAccountId: string;
};

export type CategoryFlow = "income" | "expense";

export type Category = {
  id: string;
  name: string;
  flow: CategoryFlow;
};

export type ExpensePayment =
  { method: "account"; accountId: string } | { method: "card"; cardId: string };

type TransactionBase = {
  id: string;
  date: CalendarDate;
  description: string;
  amountCents: number;
};

/** Dinheiro que entra numa conta própria. */
export type IncomeTransaction = TransactionBase & {
  kind: "income";
  categoryId: string;
  accountId: string;
};

/** Gasto pago pela conta ou com o cartão. A compra no cartão é a despesa. */
export type ExpenseTransaction = TransactionBase & {
  kind: "expense";
  categoryId: string;
  payment: ExpensePayment;
};

/** Movimento entre contas próprias: não é receita nem despesa. */
export type TransferTransaction = TransactionBase & {
  kind: "transfer";
  fromAccountId: string;
  toAccountId: string;
};

/**
 * Pagamento de fatura: transferência da conta para o cartão. Reduz o saldo da
 * conta e a dívida do cartão, mas não é uma nova despesa.
 */
export type InvoicePaymentTransaction = TransactionBase & {
  kind: "invoice-payment";
  fromAccountId: string;
  cardId: string;
  /** Vencimento da fatura paga: identifica a fatura junto com o cartão. */
  invoiceDueDate: CalendarDate;
};

export type Transaction =
  IncomeTransaction | ExpenseTransaction | TransferTransaction | InvoicePaymentTransaction;

export type TransactionKind = Transaction["kind"];

/**
 * Compromisso agendado (conta a pagar ou receita esperada). É uma previsão: só o
 * lançamento que o quita (`settledByTransactionId`) entra em receitas, despesas e
 * saldos. Os dois nunca são somados.
 */
export type Commitment = {
  id: string;
  description: string;
  dueDate: CalendarDate;
  amountCents: number;
  flow: CategoryFlow;
  categoryId: string;
  accountId: string;
  settledByTransactionId: string | null;
};

/** Meta financeira. O progresso é o saldo da conta vinculada. */
export type Goal = {
  id: string;
  name: string;
  targetCents: number;
  deadline: YearMonth;
  accountId: string;
};

export type FinanceDataset = {
  /** Origem dos dados. Só existe a demonstração até a Fase 4. */
  source: "demo";
  /** Data de referência ("hoje"): nada depois dela foi realizado. */
  asOf: CalendarDate;
  /** Primeiro dia com lançamentos completos. Os saldos iniciais valem para a véspera. */
  historyStart: CalendarDate;
  /** Meses que a fonte oferece para navegação. Não é um limite da aplicação. */
  coverage: MonthRange;
  accounts: readonly Account[];
  cards: readonly CreditCard[];
  categories: readonly Category[];
  transactions: readonly Transaction[];
  commitments: readonly Commitment[];
  goals: readonly Goal[];
};
