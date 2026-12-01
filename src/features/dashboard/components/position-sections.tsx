import { CreditCardIcon, InfoIcon, LandmarkIcon, PiggyBankIcon, WalletIcon } from "lucide-react";

import { Money } from "@/components/finance/money";
import { ProgressBar } from "@/components/finance/progress-bar";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDayMonth, formatMonthYear } from "@/lib/format";

import type { DashboardSummary, Position } from "../types/dashboard";
import type { AccountKind } from "../types/finance";
import {
  ACCOUNT_KIND_LABELS,
  INVOICE_STATUS_LABELS,
  describeGoalStatus,
} from "../lib/presentation";
import { DashboardSection } from "./dashboard-section";

/*
 * Posição na data de corte do período: contas, cartões, metas e a posição
 * financeira (patrimônio líquido simplificado, ADR-012 e ADR-014). Tudo é um
 * retrato numa data, por isso cada seção diz qual é a data.
 */

function PositionDate({ date }: { date: Position["date"] }) {
  return (
    <>
      Em <time dateTime={date}>{formatDate(date)}</time>
    </>
  );
}

const accountIcons = {
  checking: LandmarkIcon,
  savings: PiggyBankIcon,
  cash: WalletIcon,
} as const satisfies Record<AccountKind, unknown>;

type SectionProps = { position: Position; className?: string };

export function AccountsSection({ position, className }: SectionProps) {
  return (
    <DashboardSection
      title="Contas bancárias"
      className={className}
      description={<PositionDate date={position.date} />}
    >
      <ul className="flex flex-col divide-y divide-border">
        {position.accounts.map((account) => {
          const Icon = accountIcons[account.kind];
          return (
            <li key={account.id} className="flex items-center gap-3 py-2 first:pt-0">
              <span
                aria-hidden="true"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-gold"
              >
                <Icon className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium break-words">{account.name}</span>
                <span className="text-sm break-words text-muted-foreground">
                  {ACCOUNT_KIND_LABELS[account.kind]}
                  {account.institution ? ` · ${account.institution}` : ""}
                </span>
              </div>
              <Money
                cents={account.balanceCents}
                tone={account.balanceCents < 0 ? "expense" : "default"}
                className="shrink-0 text-sm font-semibold"
              />
            </li>
          );
        })}
      </ul>
      <p className="mt-auto flex items-baseline justify-between gap-4 border-t border-border pt-3 text-sm">
        <span className="font-medium">Total em contas</span>
        <Money cents={position.accountsTotalCents} className="font-semibold" />
      </p>
    </DashboardSection>
  );
}

export function CardsSection({ position, className }: SectionProps) {
  return (
    <DashboardSection
      title="Cartões de crédito"
      className={className}
      description={<PositionDate date={position.date} />}
    >
      {position.cards.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum cartão cadastrado.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {position.cards.map((card) => {
            const invoice = card.nextInvoice;
            return (
              <li key={card.id} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-accent"
                  >
                    <CreditCardIcon className="size-4" />
                  </span>
                  <h3 className="min-w-0 flex-1 text-sm font-medium break-words">{card.name}</h3>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg bg-muted/60 px-3 py-2.5">
                  {invoice ? (
                    <>
                      <span className="flex flex-col gap-1">
                        <span className="text-sm text-muted-foreground">Fatura atual</span>
                        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <Badge variant={invoice.status === "overdue" ? "danger" : "outline"}>
                            {INVOICE_STATUS_LABELS[invoice.status]}
                          </Badge>
                          <span className="whitespace-nowrap">
                            Vence em{" "}
                            <time dateTime={invoice.dueDate}>
                              {formatDayMonth(invoice.dueDate)}
                            </time>
                          </span>
                        </span>
                      </span>
                      <Money cents={invoice.remainingCents} className="text-base font-semibold" />
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">Nenhuma fatura em aberto</span>
                  )}
                </div>

                <ProgressBar
                  label="Limite utilizado"
                  currentCents={card.usedCents}
                  targetCents={card.limitCents}
                  kind="limit"
                />
                <p className="text-sm text-muted-foreground">
                  Disponível:{" "}
                  <Money
                    cents={card.availableCents}
                    tone={card.availableCents < 0 ? "expense" : "default"}
                    className="font-medium"
                  />
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardSection>
  );
}

export function GoalsSection({ position, className }: SectionProps) {
  return (
    <DashboardSection
      title="Metas financeiras"
      className={className}
      description={<PositionDate date={position.date} />}
    >
      {position.goals.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma meta cadastrada.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {position.goals.map((goal) => {
            const status = describeGoalStatus(goal.progress.status);
            return (
              <li key={goal.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="min-w-0 text-sm font-medium">{goal.name}</h3>
                  <Badge variant={status.tone}>{status.label}</Badge>
                </div>
                <ProgressBar
                  label="Progresso"
                  currentCents={goal.currentCents}
                  targetCents={goal.targetCents}
                />
                <p className="text-sm text-muted-foreground">
                  Prazo: {formatMonthYear(goal.deadline)} · {goal.accountName}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardSection>
  );
}

export function FinancialPositionSection({
  netWorth,
  className,
}: {
  netWorth: DashboardSummary["netWorth"];
  className?: string;
}) {
  return (
    <DashboardSection
      title="Posição financeira"
      className={className}
      description={<PositionDate date={netWorth.date} />}
    >
      <dl className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <dt className="text-sm text-muted-foreground">Saldo consolidado das contas</dt>
          <dd className="text-sm font-semibold">
            <Money cents={netWorth.assetsCents} />
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <dt className="text-sm text-muted-foreground">Dívida dos cartões</dt>
          <dd className="text-sm font-semibold">
            <Money cents={-netWorth.cardDebtCents} tone="expense" />
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
          <dt className="text-sm font-medium">Patrimônio líquido simplificado</dt>
          <dd className="font-display text-2xl leading-tight font-medium tracking-tight">
            <Money cents={netWorth.cents} tone={netWorth.cents < 0 ? "expense" : "gold"} />
          </dd>
        </div>
      </dl>
      <p className="mt-auto flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm leading-relaxed text-muted-foreground">
        <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
        <span>
          Cálculo simplificado: considera só os saldos das contas e as faturas de cartão ainda não
          pagas. Investimentos, empréstimos, financiamentos e outros bens e dívidas ainda não fazem
          parte do cálculo e entram nas próximas fases do Aurum.
        </span>
      </p>
    </DashboardSection>
  );
}
