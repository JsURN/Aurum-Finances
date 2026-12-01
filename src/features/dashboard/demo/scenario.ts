import type { CalendarDate, YearMonth } from "@/lib/dates";

import type {
  Account,
  Category,
  Commitment,
  CreditCard,
  ExpensePayment,
  Goal,
  Transaction,
} from "../types/finance";

/*
 * Cenário fictício da demonstração (ADR-011).
 *
 * Uma pessoa fictícia com conta corrente, carteira, duas poupanças ligadas a metas
 * e dois cartões, de dezembro de 2025 a dezembro de 2026. Nomes genéricos: nenhuma
 * instituição, marca ou pessoa real. Nada é aleatório: os valores mudam de mês a
 * mês por tabelas explícitas (`MONTHLY_VARIATION` e as tabelas de cada regra).
 *
 * As tabelas têm um valor por mês do intervalo navegável (índice 0 = dez/2025,
 * 12 = dez/2026); `null` indica que a regra não ocorre naquele mês. O gerador
 * (`build-demo-dataset.ts`) cria os lançamentos até a data de referência, os
 * compromissos de todos os meses e os pagamentos de fatura.
 *
 * Casos de borda incluídos de propósito:
 * - conta de energia de novembro/2026 vencida em 24/11 e não paga;
 * - receita extra prevista para 30/11/2026, ainda não recebida;
 * - internet com vencimento em 28/11/2026 (dois dias depois da referência);
 * - fatura do Cartão principal aberta na data de referência;
 * - compras no dia do fechamento (27), que vão para a fatura seguinte;
 * - a meta da reserva de emergência já atingida;
 * - dezembro/2026 sem nenhum lançamento realizado, só compromissos previstos;
 * - meses anteriores a dez/2025 sem dados (o gráfico de seis meses os alcança).
 */

export const SCENARIO_MONTH_COUNT = 13;

/** Variação mensal (em centavos) aplicada às compras do dia a dia. */
export const MONTHLY_VARIATION = [
  1_850, -1_240, 620, -2_310, 1_470, -380, 2_960, 940, -1_720, 310, 1_180, -860, 0,
] as const;

export type MonthAmounts = readonly (number | null)[];

const fixed = (cents: number): MonthAmounts =>
  Array.from({ length: SCENARIO_MONTH_COUNT }, () => cents);

const startingAt = (index: number, cents: number): MonthAmounts =>
  Array.from({ length: SCENARIO_MONTH_COUNT }, (_, month) => (month >= index ? cents : null));

const changingAt = (index: number, before: number, after: number): MonthAmounts =>
  Array.from({ length: SCENARIO_MONTH_COUNT }, (_, month) => (month < index ? before : after));

const varying = (base: number): MonthAmounts => MONTHLY_VARIATION.map((delta) => base + delta);

const CHECKING = "acc-checking";
const WALLET = "acc-wallet";
const EMERGENCY = "acc-emergency";
const TRAVEL = "acc-travel";
const MAIN_CARD = "card-main";
const VIRTUAL_CARD = "card-virtual";

const byAccount = (accountId: string): ExpensePayment => ({ method: "account", accountId });
const byCard = (cardId: string): ExpensePayment => ({ method: "card", cardId });

export const DEMO_ACCOUNTS = [
  {
    id: CHECKING,
    name: "Conta corrente",
    kind: "checking",
    institution: "Banco Exemplo",
    openingBalanceCents: 425_000,
  },
  { id: WALLET, name: "Carteira", kind: "cash", institution: null, openingBalanceCents: 18_000 },
  {
    id: EMERGENCY,
    name: "Reserva de emergência",
    kind: "savings",
    institution: "Banco Exemplo",
    openingBalanceCents: 1_200_000,
  },
  {
    id: TRAVEL,
    name: "Viagem",
    kind: "savings",
    institution: "Cooperativa Exemplo",
    openingBalanceCents: 150_000,
  },
] as const satisfies readonly Account[];

export const DEMO_CARDS = [
  {
    id: MAIN_CARD,
    name: "Cartão principal",
    limitCents: 800_000,
    closingDay: 27,
    dueDay: 5,
    paymentAccountId: CHECKING,
  },
  {
    id: VIRTUAL_CARD,
    name: "Cartão virtual",
    limitCents: 150_000,
    closingDay: 10,
    dueDay: 17,
    paymentAccountId: CHECKING,
  },
] as const satisfies readonly CreditCard[];

export const DEMO_CATEGORIES = [
  { id: "cat-salary", name: "Salário", flow: "income" },
  { id: "cat-freelance", name: "Renda extra", flow: "income" },
  { id: "cat-yield", name: "Rendimentos", flow: "income" },
  { id: "cat-housing", name: "Moradia", flow: "expense" },
  { id: "cat-utilities", name: "Contas da casa", flow: "expense" },
  { id: "cat-food", name: "Alimentação", flow: "expense" },
  { id: "cat-transport", name: "Transporte", flow: "expense" },
  { id: "cat-health", name: "Saúde", flow: "expense" },
  { id: "cat-leisure", name: "Lazer", flow: "expense" },
  { id: "cat-subscriptions", name: "Assinaturas", flow: "expense" },
  { id: "cat-education", name: "Educação", flow: "expense" },
  { id: "cat-shopping", name: "Compras", flow: "expense" },
] as const satisfies readonly Category[];

export const DEMO_GOALS = [
  {
    id: "goal-emergency",
    name: "Reserva de emergência",
    targetCents: 2_200_000,
    deadline: "2026-12",
    accountId: EMERGENCY,
  },
  {
    id: "goal-travel",
    name: "Viagem de férias",
    targetCents: 600_000,
    deadline: "2027-07",
    accountId: TRAVEL,
  },
] as const satisfies readonly Goal[];

type RuleBase = {
  id: string;
  description: string;
  /** Dia do mês (limitado ao último dia). */
  day: number;
  amounts: MonthAmounts;
};

/**
 * Regra mensal. Com `scheduled`, cada mês também gera um compromisso (conta a
 * pagar ou receita esperada), quitado pelo lançamento do mês quando ele acontece.
 */
export type DemoRule =
  | (RuleBase & { kind: "income"; categoryId: string; accountId: string; scheduled: boolean })
  | (RuleBase & {
      kind: "expense";
      categoryId: string;
      payment: ExpensePayment;
      scheduled: boolean;
      /** Meses em que a conta vence e não é paga. */
      unpaidMonths?: readonly YearMonth[];
    })
  | (RuleBase & { kind: "transfer"; fromAccountId: string; toAccountId: string });

export const DEMO_RULES: readonly DemoRule[] = [
  // Receitas
  {
    kind: "income",
    id: "salary",
    description: "Salário",
    categoryId: "cat-salary",
    accountId: CHECKING,
    day: 5,
    amounts: changingAt(4, 780_000, 830_000),
    scheduled: true,
  },
  {
    kind: "income",
    id: "savings-yield",
    description: "Rendimentos da reserva",
    categoryId: "cat-yield",
    accountId: EMERGENCY,
    day: 31,
    amounts: [
      10_215, 10_486, 10_732, 11_004, 11_280, 11_563, 11_801, 12_092, 12_377, 12_654, 12_931,
      13_208, 13_486,
    ],
    scheduled: false,
  },

  // Contas fixas, pagas pela conta corrente
  {
    kind: "expense",
    id: "rent",
    description: "Aluguel",
    categoryId: "cat-housing",
    payment: byAccount(CHECKING),
    day: 10,
    amounts: fixed(210_000),
    scheduled: true,
  },
  {
    kind: "expense",
    id: "condo-fee",
    description: "Condomínio",
    categoryId: "cat-housing",
    payment: byAccount(CHECKING),
    day: 10,
    amounts: fixed(48_000),
    scheduled: true,
  },
  {
    kind: "expense",
    id: "health-plan",
    description: "Plano de saúde",
    categoryId: "cat-health",
    payment: byAccount(CHECKING),
    day: 15,
    amounts: fixed(38_900),
    scheduled: true,
  },
  {
    kind: "expense",
    id: "language-course",
    description: "Curso de idiomas",
    categoryId: "cat-education",
    payment: byAccount(CHECKING),
    day: 20,
    amounts: startingAt(2, 29_000),
    scheduled: true,
  },
  {
    kind: "expense",
    id: "electricity",
    description: "Conta de energia",
    categoryId: "cat-utilities",
    payment: byAccount(CHECKING),
    day: 24,
    amounts: [
      21_840, 24_190, 22_615, 20_570, 18_930, 17_685, 17_120, 18_360, 19_845, 21_080, 22_435,
      23_690, 24_870,
    ],
    scheduled: true,
    unpaidMonths: ["2026-11"],
  },
  {
    kind: "expense",
    id: "internet",
    description: "Internet",
    categoryId: "cat-utilities",
    payment: byAccount(CHECKING),
    day: 28,
    amounts: fixed(11_990),
    scheduled: true,
  },

  // Gastos em dinheiro (carteira)
  {
    kind: "expense",
    id: "street-market-early",
    description: "Feira livre",
    categoryId: "cat-food",
    payment: byAccount(WALLET),
    day: 9,
    amounts: fixed(7_400),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "public-transport",
    description: "Ônibus e metrô",
    categoryId: "cat-transport",
    payment: byAccount(WALLET),
    day: 13,
    amounts: fixed(4_500),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "street-market-late",
    description: "Feira livre",
    categoryId: "cat-food",
    payment: byAccount(WALLET),
    day: 23,
    amounts: fixed(6_800),
    scheduled: false,
  },

  // Compras no Cartão principal (fecha dia 27, vence dia 5)
  {
    kind: "expense",
    id: "groceries-1",
    description: "Mercado do Bairro",
    categoryId: "cat-food",
    payment: byCard(MAIN_CARD),
    day: 3,
    amounts: varying(31_245),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "fuel",
    description: "Posto Avenida",
    categoryId: "cat-transport",
    payment: byCard(MAIN_CARD),
    day: 6,
    amounts: varying(18_000),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "restaurant",
    description: "Restaurante Sabor Caseiro",
    categoryId: "cat-food",
    payment: byCard(MAIN_CARD),
    day: 8,
    amounts: varying(8_690),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "groceries-2",
    description: "Mercado do Bairro",
    categoryId: "cat-food",
    payment: byCard(MAIN_CARD),
    day: 11,
    amounts: varying(28_790),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "pharmacy",
    description: "Farmácia",
    categoryId: "cat-health",
    payment: byCard(MAIN_CARD),
    day: 12,
    amounts: varying(7_840),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "cinema",
    description: "Cinema",
    categoryId: "cat-leisure",
    payment: byCard(MAIN_CARD),
    day: 14,
    amounts: varying(14_500),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "ride-mid-month",
    description: "App de transporte",
    categoryId: "cat-transport",
    payment: byCard(MAIN_CARD),
    day: 16,
    amounts: varying(5_830),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "groceries-3",
    description: "Mercado do Bairro",
    categoryId: "cat-food",
    payment: byCard(MAIN_CARD),
    day: 18,
    amounts: varying(34_120),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "delivery",
    description: "Delivery Bom Prato",
    categoryId: "cat-food",
    payment: byCard(MAIN_CARD),
    day: 22,
    amounts: varying(12_450),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "groceries-4",
    description: "Sacolão da Esquina",
    categoryId: "cat-food",
    payment: byCard(MAIN_CARD),
    day: 25,
    amounts: varying(29_875),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "ride-closing-day",
    description: "App de transporte",
    categoryId: "cat-transport",
    payment: byCard(MAIN_CARD),
    day: 27,
    amounts: varying(7_145),
    scheduled: false,
  },

  // Assinaturas no Cartão virtual (fecha dia 10, vence dia 17)
  {
    kind: "expense",
    id: "video-streaming",
    description: "Streaming de vídeo",
    categoryId: "cat-subscriptions",
    payment: byCard(VIRTUAL_CARD),
    day: 7,
    amounts: fixed(3_990),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "music-streaming",
    description: "Streaming de música",
    categoryId: "cat-subscriptions",
    payment: byCard(VIRTUAL_CARD),
    day: 12,
    amounts: fixed(2_190),
    scheduled: false,
  },
  {
    kind: "expense",
    id: "cloud-storage",
    description: "Armazenamento em nuvem",
    categoryId: "cat-subscriptions",
    payment: byCard(VIRTUAL_CARD),
    day: 20,
    amounts: startingAt(2, 990),
    scheduled: false,
  },

  // Movimentos entre contas próprias (não são receita nem despesa)
  {
    kind: "transfer",
    id: "cash-withdrawal",
    description: "Saque para a carteira",
    fromAccountId: CHECKING,
    toAccountId: WALLET,
    day: 2,
    amounts: fixed(20_000),
  },
  {
    kind: "transfer",
    id: "emergency-savings",
    description: "Aporte na reserva de emergência",
    fromAccountId: CHECKING,
    toAccountId: EMERGENCY,
    day: 6,
    amounts: fixed(80_000),
  },
  {
    kind: "transfer",
    id: "travel-savings",
    description: "Aporte para a viagem",
    fromAccountId: CHECKING,
    toAccountId: TRAVEL,
    day: 6,
    amounts: startingAt(1, 30_000),
  },
];

const oneOffExpense = (
  id: string,
  date: CalendarDate,
  description: string,
  categoryId: string,
  payment: ExpensePayment,
  amountCents: number,
): Transaction => ({ kind: "expense", id, date, description, categoryId, payment, amountCents });

const oneOffIncome = (id: string, date: CalendarDate, amountCents: number): Transaction => ({
  kind: "income",
  id,
  date,
  description: "Projeto freelance",
  categoryId: "cat-freelance",
  accountId: CHECKING,
  amountCents,
});

/** Lançamentos avulsos (entram só se a data não passar da referência). */
export const DEMO_ONE_OFF_TRANSACTIONS: readonly Transaction[] = [
  oneOffExpense(
    "gifts-2025-12",
    "2025-12-15",
    "Presentes de fim de ano",
    "cat-shopping",
    byCard(MAIN_CARD),
    124_000,
  ),
  oneOffIncome("freelance-2026-02", "2026-02-18", 120_000),
  oneOffExpense(
    "headphones-2026-03",
    "2026-03-09",
    "Fone de ouvido",
    "cat-shopping",
    byCard(MAIN_CARD),
    38_990,
  ),
  oneOffExpense(
    "online-course-2026-04",
    "2026-04-11",
    "Curso online",
    "cat-education",
    byCard(VIRTUAL_CARD),
    19_700,
  ),
  oneOffExpense("concert-2026-05", "2026-05-30", "Show", "cat-leisure", byCard(MAIN_CARD), 32_000),
  oneOffIncome("freelance-2026-06", "2026-06-22", 95_000),
  oneOffExpense(
    "laptop-2026-07",
    "2026-07-19",
    "Notebook",
    "cat-shopping",
    byCard(MAIN_CARD),
    289_900,
  ),
  oneOffIncome("freelance-2026-09", "2026-09-15", 140_000),
  oneOffExpense(
    "doctor-2026-10",
    "2026-10-02",
    "Consulta médica",
    "cat-health",
    byAccount(CHECKING),
    35_000,
  ),
  oneOffExpense(
    "running-shoes-2026-11",
    "2026-11-21",
    "Tênis de corrida",
    "cat-shopping",
    byCard(MAIN_CARD),
    45_990,
  ),
];

/** Compromissos avulsos, sem lançamento que os quite no cenário. */
export const DEMO_ONE_OFF_COMMITMENTS: readonly Commitment[] = [
  {
    id: "commitment-freelance-2026-11",
    description: "Projeto freelance",
    dueDate: "2026-11-30",
    amountCents: 110_000,
    flow: "income",
    categoryId: "cat-freelance",
    accountId: CHECKING,
    settledByTransactionId: null,
  },
];
