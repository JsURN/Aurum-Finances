import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { AccountKind, Flow, Prisma, TransactionKind } from "@/generated/prisma/client";

// A CLI valida a sintaxe. Aqui conferimos as declarações que não aparecem nos
// tipos de leitura do Client, como os tipos nativos e as ações referenciais.
const schema = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8")
  .replace(/\/\/.*$/gm, "")
  .replace(/[ \t]+/g, " ");
const models = [...schema.matchAll(/^model (\w+) \{([^}]+)\}/gm)];

describe("contrato do schema financeiro (ADR-020)", () => {
  it("mantém apenas os sete modelos e os três enums previstos", () => {
    const names = [
      "User",
      "FinancialAccount",
      "CreditCard",
      "Category",
      "Transaction",
      "Commitment",
      "Goal",
    ];
    expect(models.map(([, name]) => name).sort()).toEqual([...names].sort());
    expect(Object.keys(Prisma.ModelName).sort()).toEqual([...names].sort());
    expect(schema.match(/^enum /gm)).toHaveLength(3);
    expect(Object.values(AccountKind)).toEqual(["CHECKING", "SAVINGS", "CASH"]);
    expect(Object.values(Flow)).toEqual(["INCOME", "EXPENSE"]);
    expect(Object.values(TransactionKind)).toEqual([
      "INCOME",
      "EXPENSE",
      "TRANSFER",
      "INVOICE_PAYMENT",
    ]);
    for (const enumeration of [AccountKind, Flow, TransactionKind]) {
      for (const value of Object.values(enumeration)) {
        const literal = value.toLowerCase().replaceAll("_", "-");
        expect(schema).toContain(` ${value} @map("${literal}")`);
      }
    }
  });

  it("declara UUIDv7 e comporta todos os IDs explícitos da demonstração", () => {
    expect(
      schema.match(/^ id String (?:@id )?@default\(uuid\(7\)\) @db\.VarChar\(48\)$/gm),
    ).toHaveLength(7);
    const ids = schema.match(/^ (?:id|\w+Id) .+$/gm);
    expect(ids).toHaveLength(23);
    for (const field of ids ?? []) expect(field).toMatch(/ String\?? .*@db\.VarChar\(48\)$/);

    const demo = getDemoDataset();
    const records = [
      ...demo.accounts,
      ...demo.cards,
      ...demo.categories,
      ...demo.transactions,
      ...demo.commitments,
      ...demo.goals,
    ];
    expect(Math.max(...records.map(({ id }) => id.length))).toBeLessThanOrEqual(48);
  });

  it("mantém as chaves de proprietário e restringe alterações e exclusões nas 16 relações", () => {
    expect(schema).toContain('relationMode = "foreignKeys"');
    expect(schema).toContain("id String @id @default(uuid(7))");
    const relations = schema.match(/^ .*@relation\(.*fields: .*$/gm) ?? [];
    expect(relations).toHaveLength(16);
    for (const relation of relations) {
      expect(relation).toContain("onDelete: Restrict, onUpdate: Restrict");
      if (relation.includes("user User ")) {
        expect(relation).toContain("fields: [userId], references: [id]");
      } else if (relation.includes("category Category")) {
        const flow = relation.includes("Category?") ? "categoryFlow" : "flow";
        expect(relation).toContain(
          `fields: [userId, categoryId, ${flow}], references: [userId, id, flow]`,
        );
      } else {
        expect(relation).toMatch(/fields: \[userId, \w+Id\], references: \[userId, id\]/);
      }
    }
    for (const [, name, body] of models) {
      if (name === "User") continue;
      expect(body).toContain("@@id([userId, id])");
      expect(body).toContain("user User @relation(fields: [userId], references: [id]");
    }
  });

  it("preserva as duas unicidades e os índices de consulta e de referência", () => {
    expect(schema.match(/@@index\(/g)).toHaveLength(11);
    expect(schema.match(/@@unique\(.+\)/g)?.sort()).toEqual([
      "@@unique([userId, id, flow])",
      "@@unique([userId, settledByTransactionId])",
    ]);
    const indexes = models.flatMap(([, name, body]) =>
      Array.from(
        body?.matchAll(/@@index\(\[userId, (.+?)\]\)/g) ?? [],
        ([, fields]) => name + "." + fields,
      ),
    );
    expect(indexes.sort()).toEqual([
      "Commitment.accountId",
      "Commitment.categoryId, flow",
      "Commitment.dueDate",
      "CreditCard.paymentAccountId",
      "Goal.accountId",
      "Transaction.accountId",
      "Transaction.cardId",
      "Transaction.categoryId, categoryFlow",
      "Transaction.date",
      "Transaction.fromAccountId",
      "Transaction.toAccountId",
    ]);
  });

  it("separa centavos assinados, dias civis, meses e instantes técnicos", () => {
    expect(schema.match(/^ \w+Cents BigInt .*@db\.BigInt$/gm)).toHaveLength(5);
    expect(schema.match(/^ \w+ DateTime\?? .*@db\.Date$/gm)).toHaveLength(4);
    expect(schema).toContain("deadline String @db.Char(7)");
    expect(
      schema.match(/^ createdAt DateTime @default\(now\(\)\) .*@db\.DateTime\(3\)$/gm),
    ).toHaveLength(7);
    expect(
      schema.match(/^ updatedAt DateTime @default\(now\(\)\) @updatedAt .*@db\.DateTime\(3\)$/gm),
    ).toHaveLength(7);
  });
});
