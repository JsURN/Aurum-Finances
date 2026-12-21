import { assertType, expectTypeOf } from "vitest";

import type {
  Category,
  Commitment,
  CreditCard,
  FinancialAccount,
  Goal,
  Prisma,
  Transaction,
  User,
} from "@/generated/prisma/client";

// Verificado por tsc em npm run typecheck. Nenhum PrismaClient é instanciado.
const userId = "demo-user";
const id = "demo-transaction";
const key = { userId_id: { userId, id } };
const category = { userId_id_flow: { userId, id: "demo-category", flow: "EXPENSE" } } as const;

type FinancialSelector =
  | Prisma.FinancialAccountWhereUniqueInput
  | Prisma.CreditCardWhereUniqueInput
  | Prisma.CategoryWhereUniqueInput
  | Prisma.TransactionWhereUniqueInput
  | Prisma.CommitmentWhereUniqueInput
  | Prisma.GoalWhereUniqueInput;

expectTypeOf<{ id: string }>().not.toExtend<FinancialSelector>();
expectTypeOf<{ userId: string; id: string }>().not.toExtend<FinancialSelector>();
assertType<Prisma.FinancialAccountWhereUniqueInput>(key);
assertType<Prisma.CreditCardWhereUniqueInput>(key);
assertType<Prisma.CategoryWhereUniqueInput>(key);
assertType<Prisma.TransactionWhereUniqueInput>(key);
assertType<Prisma.CommitmentWhereUniqueInput>(key);
assertType<Prisma.GoalWhereUniqueInput>(key);
assertType<Prisma.CategoryWhereUniqueInput>(category);

expectTypeOf<User["historyStart"]>().toEqualTypeOf<Date>();
expectTypeOf<FinancialAccount["openingBalanceCents"]>().toEqualTypeOf<bigint>();
expectTypeOf<CreditCard["limitCents"]>().toEqualTypeOf<bigint>();
expectTypeOf<Goal>().toMatchObjectType<{ targetCents: bigint; deadline: string }>();
expectTypeOf<Transaction>().toMatchObjectType<{
  amountCents: bigint;
  date: Date;
  invoiceDueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}>();
expectTypeOf<Commitment>().toMatchObjectType<{
  amountCents: bigint;
  dueDate: Date;
  settledByTransactionId: string | null;
}>();

type WithSettlement = Prisma.CommitmentGetPayload<{
  include: { user: true; category: true; account: true; settledBy: true };
}>;
expectTypeOf<WithSettlement["user"]>().toEqualTypeOf<User>();
expectTypeOf<WithSettlement["account"]>().toEqualTypeOf<FinancialAccount>();
expectTypeOf<WithSettlement["category"]>().toEqualTypeOf<Category>();
expectTypeOf<WithSettlement["settledBy"]>().toEqualTypeOf<Transaction | null>();
type WithCommitment = Prisma.TransactionGetPayload<{ include: { settlement: true } }>;
expectTypeOf<WithCommitment["settlement"]>().toEqualTypeOf<Commitment | null>();

// NULL permite filtrar compromissos sem vínculo, mas não identifica uma quitação única.
const bySettlement = { userId_settledByTransactionId: { userId, settledByTransactionId: id } };
assertType<Prisma.CommitmentFindUniqueArgs>({ where: bySettlement });
expectTypeOf<{
  userId_settledByTransactionId: { userId: string; settledByTransactionId: null };
}>().not.toExtend<Prisma.CommitmentWhereUniqueInput>();
assertType<Prisma.CommitmentFindManyArgs>({ where: { userId, settledByTransactionId: null } });

const forecast = {
  description: "Energia",
  dueDate: new Date("2026-11-24T00:00:00Z"),
  amountCents: BigInt(8900),
  user: { connect: { id: userId } },
  account: { connect: { userId_id: { userId, id: "demo-account" } } },
  category: { connect: category },
};
assertType<Prisma.CommitmentCreateInput>(forecast);
assertType<Prisma.CommitmentCreateInput>({ ...forecast, settledBy: { connect: key } });
expectTypeOf<Omit<typeof forecast, "account">>().not.toExtend<Prisma.CommitmentCreateInput>();
expectTypeOf<Omit<typeof forecast, "category">>().not.toExtend<Prisma.CommitmentCreateInput>();
expectTypeOf<Omit<typeof forecast, "user">>().not.toExtend<Prisma.CommitmentCreateInput>();
const scalarForecast = {
  userId,
  accountId: "demo-account",
  categoryId: category.userId_id_flow.id,
  flow: category.userId_id_flow.flow,
  description: forecast.description,
  amountCents: forecast.amountCents,
  dueDate: forecast.dueDate,
};
assertType<Prisma.CommitmentCreateArgs>({
  data: { ...scalarForecast, settledByTransactionId: null },
});
assertType<Prisma.CommitmentCreateArgs>({
  data: { ...scalarForecast, settledByTransactionId: id },
});

// Os tipos aceitam disconnect. O efeito na FK que compartilha userId exige teste no MySQL.
assertType<Prisma.CommitmentUpdateInput>({ settledBy: { connect: key } });
assertType<Prisma.CommitmentUpdateInput>({ settledBy: { disconnect: true } });
assertType<Prisma.CommitmentUpdateArgs>({
  where: bySettlement,
  data: { settledByTransactionId: null },
});
assertType<Prisma.CommitmentUpdateManyArgs>({
  where: { userId, id: "demo-commitment", settledByTransactionId: null },
  data: { settledByTransactionId: id },
});
