import { ArrowDownRightIcon, ArrowUpRightIcon, CreditCardIcon, WalletIcon } from "lucide-react";

import { Money } from "@/components/finance/money";
import { SummaryCard } from "@/components/finance/summary-card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDayMonth, formatMonthYear, formatShortDate } from "@/lib/format";

import type { DashboardPeriod, DashboardSummary, FlowSummary } from "../types/dashboard";
import { INVOICE_STATUS_LABELS } from "../lib/presentation";
import { ComparisonLine } from "./comparison-line";

/*
 * Os quatro indicadores principais. Realizado e previsto nunca se misturam: o
 * valor em destaque é sempre o realizado até a data de corte, e o previsto aparece
 * à parte, com rótulo próprio. Num mês futuro não há realizado, então o card diz
 * isso em vez de mostrar um "R$ 0,00" que pareceria um resultado.
 */

/** Um pouco mais justo que o padrão: os quatro cards dividem a primeira tela (ADR-015). */
const CARD_CLASS = "gap-2 p-4 sm:p-5";

type SummaryIndicatorsProps = {
  summary: DashboardSummary;
  period: DashboardPeriod;
};

function ForecastLine({
  flow,
  summary,
  period,
}: {
  flow: "income" | "expense";
  summary: FlowSummary;
  period: DashboardPeriod;
}) {
  const income = flow === "income";
  if (summary.forecastCents > 0) {
    // Num mês encerrado, o que ainda está pendente já passou do vencimento.
    const label =
      period.status === "past"
        ? income
          ? "Não recebido"
          : "Não pago"
        : income
          ? "Previsto a receber"
          : "Previsto a pagar";
    return (
      <p className="text-sm leading-snug">
        {label}:{" "}
        <Money cents={summary.forecastCents} className="inline-block font-medium text-foreground" />
      </p>
    );
  }
  if (period.status === "past") return null;
  return (
    <p className="text-sm leading-snug">
      {income ? "Nenhuma receita prevista pendente" : "Nenhuma conta prevista pendente"}
    </p>
  );
}

function NothingRealized({
  flow,
  period,
}: {
  flow: "income" | "expense";
  period: DashboardPeriod;
}) {
  return (
    <p className="text-sm leading-snug">
      {flow === "income" ? "Nenhuma receita realizada" : "Nenhuma despesa realizada"} em{" "}
      {formatMonthYear(period.value)}
    </p>
  );
}

export function SummaryIndicators({ summary, period }: SummaryIndicatorsProps) {
  const future = period.status === "future";
  const { balance, income, expenses, nextInvoice } = summary;

  return (
    <section aria-labelledby="indicators-heading">
      <h2 id="indicators-heading" className="sr-only">
        Indicadores de {formatMonthYear(period.value)}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-4">
        <SummaryCard
          label="Saldo consolidado"
          cents={balance.cents}
          icon={WalletIcon}
          className={CARD_CLASS}
        >
          <div className="flex flex-col gap-1">
            <p className="text-sm leading-snug">
              {balance.accountCount === 1 ? "1 conta" : `${balance.accountCount} contas`}, em{" "}
              <time dateTime={balance.date}>{formatDate(balance.date)}</time>
            </p>
            {balance.variation ? (
              <p className="text-sm leading-snug">
                <Money
                  cents={balance.variation.cents}
                  signDisplay="always"
                  tone={
                    balance.variation.cents > 0
                      ? "income"
                      : balance.variation.cents < 0
                        ? "expense"
                        : "default"
                  }
                  className="font-semibold"
                />{" "}
                desde{" "}
                <time dateTime={balance.variation.since}>
                  {formatShortDate(balance.variation.since)}
                </time>
              </p>
            ) : (
              <p className="text-sm leading-snug">Saldo atual: o mês ainda não começou</p>
            )}
          </div>
        </SummaryCard>

        <SummaryCard
          label="Receitas realizadas"
          cents={future ? null : income.realizedCents}
          emptyText="Nada realizado"
          tone="income"
          icon={ArrowUpRightIcon}
          className={CARD_CLASS}
        >
          <div className="flex flex-col gap-1">
            {!future && income.realizedCents === 0 ? (
              <NothingRealized flow="income" period={period} />
            ) : null}
            <ComparisonLine comparison={income.comparison} flow="income" />
            <ForecastLine flow="income" summary={income} period={period} />
          </div>
        </SummaryCard>

        <SummaryCard
          label="Despesas realizadas"
          cents={future ? null : expenses.realizedCents}
          emptyText="Nada realizado"
          tone="expense"
          icon={ArrowDownRightIcon}
          className={CARD_CLASS}
        >
          <div className="flex flex-col gap-1">
            {!future && expenses.realizedCents === 0 ? (
              <NothingRealized flow="expense" period={period} />
            ) : null}
            {expenses.realizedCents > 0 ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-sm leading-snug">
                <dt>Na conta</dt>
                <dd className="text-right">
                  <Money cents={expenses.paidByAccountCents} className="text-foreground" />
                </dd>
                <dt>No cartão</dt>
                <dd className="text-right">
                  <Money cents={expenses.paidByCardCents} className="text-foreground" />
                </dd>
              </dl>
            ) : null}
            <ComparisonLine comparison={expenses.comparison} flow="expense" />
            <ForecastLine flow="expense" summary={expenses} period={period} />
          </div>
        </SummaryCard>

        <SummaryCard
          label="Próxima fatura"
          cents={nextInvoice ? nextInvoice.remainingCents : null}
          emptyText="Nenhuma em aberto"
          icon={CreditCardIcon}
          className={CARD_CLASS}
        >
          {nextInvoice ? (
            <div className="flex flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 text-sm leading-snug">
                <span className="font-medium text-foreground">{nextInvoice.cardName}</span>
                <Badge variant={nextInvoice.status === "overdue" ? "danger" : "outline"}>
                  {INVOICE_STATUS_LABELS[nextInvoice.status]}
                </Badge>
              </p>
              <p className="flex flex-wrap gap-x-1.5 text-sm leading-snug">
                {nextInvoice.status === "open" ? (
                  <span className="whitespace-nowrap">
                    Fecha em{" "}
                    <time dateTime={nextInvoice.closingDate}>
                      {formatDayMonth(nextInvoice.closingDate)}
                    </time>{" "}
                    ·
                  </span>
                ) : null}
                <span className="whitespace-nowrap">
                  Vence em{" "}
                  <time dateTime={nextInvoice.dueDate}>{formatDayMonth(nextInvoice.dueDate)}</time>
                </span>
              </p>
              {nextInvoice.status === "open" ? (
                <p className="text-sm leading-snug">Valor parcial: a fatura ainda recebe compras</p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm leading-snug">Nenhum cartão tem fatura a pagar</p>
          )}
        </SummaryCard>
      </div>
    </section>
  );
}
