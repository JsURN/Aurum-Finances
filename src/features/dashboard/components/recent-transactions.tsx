import {
  ArrowDownRightIcon,
  ArrowLeftRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ReceiptTextIcon,
} from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/finance/money";
import { Button } from "@/components/ui/button";
import { formatDate, formatMonthYear } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { DashboardPeriod, RecentTransaction, RecentTransactions } from "../types/dashboard";
import type { TransactionKind } from "../types/finance";
import { TRANSACTION_KIND_LABELS, describeTransactionAccount } from "../lib/presentation";
import { DashboardSection } from "./dashboard-section";

/*
 * Os lançamentos mais recentes do mês até a data de corte. Cada tipo tem ícone,
 * rótulo e sinal próprios (a cor nunca é o único sinal). Transferências e
 * pagamentos de fatura aparecem como movimentos, sem sinal: não são receita nem
 * despesa (ADR-012).
 */

const kindStyles = {
  income: { icon: ArrowUpRightIcon, ring: "border-success/35 text-success" },
  expense: { icon: ArrowDownRightIcon, ring: "border-danger/35 text-danger" },
  transfer: { icon: ArrowLeftRightIcon, ring: "border-border text-muted-foreground" },
  "invoice-payment": { icon: ReceiptTextIcon, ring: "border-gold/40 text-gold" },
} as const satisfies Record<TransactionKind, { icon: unknown; ring: string }>;

function TransactionAmount({ transaction }: { transaction: RecentTransaction }) {
  switch (transaction.flow) {
    case "income":
      return <Money cents={transaction.amountCents} signDisplay="always" tone="income" />;
    case "expense":
      return <Money cents={-transaction.amountCents} tone="expense" />;
    case "transfer":
      return <Money cents={transaction.amountCents} signDisplay="never" tone="muted" />;
  }
}

export function RecentTransactionsList({
  transactions,
  period,
  className,
}: {
  transactions: RecentTransactions;
  period: DashboardPeriod;
  className?: string;
}) {
  const monthLabel = formatMonthYear(period.value);
  const { items, totalInPeriod } = transactions;

  return (
    <DashboardSection
      title="Transações recentes"
      className={className}
      description={
        items.length > 0
          ? `${items.length} de ${totalInPeriod} ${totalInPeriod === 1 ? "lançamento" : "lançamentos"} de ${monthLabel}`
          : monthLabel
      }
      action={
        <Button asChild variant="link" size="sm">
          <Link href="/transactions">
            Ver todas
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Button>
      }
    >
      {items.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {period.status === "future"
            ? "O mês ainda não começou: não há lançamentos realizados."
            : `Nenhum lançamento em ${monthLabel}.`}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((transaction) => {
            const style = kindStyles[transaction.kind];
            const Icon = style.icon;
            const account = describeTransactionAccount(transaction);
            return (
              <li key={transaction.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full border",
                    style.ring,
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="min-w-0 truncate text-sm font-medium">
                      {transaction.description}
                    </span>
                    <span className="shrink-0 text-sm font-semibold">
                      <TransactionAmount transaction={transaction} />
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground/80">
                      {TRANSACTION_KIND_LABELS[transaction.kind]}
                    </span>
                    {transaction.categoryName ? <> · {transaction.categoryName}</> : null} ·{" "}
                    <time dateTime={transaction.date}>{formatDate(transaction.date)}</time>
                  </p>
                  {account ? (
                    <p className="truncate text-xs text-muted-foreground">{account}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardSection>
  );
}
