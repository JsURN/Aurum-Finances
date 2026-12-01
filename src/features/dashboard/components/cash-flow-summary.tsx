import { Money } from "@/components/finance/money";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CalendarDate } from "@/lib/dates";
import { formatMonthYear } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { CashFlow, CashFlowMonth, DashboardPeriod } from "../types/dashboard";
import { describeCashFlowMonth } from "../lib/presentation";
import { CashFlowChart, CashFlowLegend } from "./cash-flow-chart";
import { ChartViewToggle } from "./chart-view-toggle";
import { DashboardSection } from "./dashboard-section";

/*
 * Fluxo financeiro dos seis meses até o selecionado (ADR-015): gráfico de barras,
 * com a tabela da etapa 03-B como alternativa textual ("Ver dados em tabela").
 * Mês sem histórico e mês futuro não viram zeros: aparecem como tais.
 *
 * Em telas estreitas a tabela vira uma lista empilhada (um mês por bloco), para
 * que o resultado de cada mês possa ser lido sem rolagem horizontal. Só uma das
 * duas formas existe na árvore de acessibilidade por vez (`hidden`/`sm:hidden`).
 */

function hasValues(month: CashFlowMonth): month is Extract<CashFlowMonth, { incomeCents: number }> {
  return month.status === "complete" || month.status === "partial";
}

function MonthName({ month, asOf }: { month: CashFlowMonth; asOf: CalendarDate }) {
  const view = describeCashFlowMonth(month, asOf);
  return (
    <>
      <span aria-hidden="true">{view.label}</span>
      <span className="sr-only">{view.fullLabel}</span>
      {month.status === "partial" ? (
        <span className="block text-sm font-normal text-muted-foreground">{view.note}</span>
      ) : null}
    </>
  );
}

function CashFlowTable({ cashFlow, period, asOf }: CashFlowViewProps) {
  const monthLabel = formatMonthYear(period.value);
  return (
    <Table scrollLabel="Fluxo financeiro dos últimos seis meses">
      <TableCaption className="sr-only">
        Receitas, despesas e resultado realizados, mês a mês, até {monthLabel}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="pl-5 sm:pl-6">
            Mês
          </TableHead>
          <TableHead scope="col" className="text-right">
            Receitas
          </TableHead>
          <TableHead scope="col" className="text-right">
            Despesas
          </TableHead>
          <TableHead scope="col" className="pr-5 text-right sm:pr-6">
            Resultado
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {cashFlow.months.map((month) => {
          const selected = month.month === period.value;
          return (
            <TableRow key={month.month} className={cn(selected && "bg-highlight/60")}>
              <TableHead scope="row" className={cn("pl-5 sm:pl-6", !selected && "font-normal")}>
                <MonthName month={month} asOf={asOf} />
              </TableHead>
              {hasValues(month) ? (
                <>
                  <TableCell className="text-right">
                    <Money cents={month.incomeCents} tone="income" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money cents={month.expenseCents} tone="expense" />
                  </TableCell>
                  <TableCell className="pr-5 text-right font-medium sm:pr-6">
                    <Money cents={month.resultCents} signDisplay="always" />
                  </TableCell>
                </>
              ) : (
                <TableCell colSpan={3} className="pr-5 text-right text-muted-foreground sm:pr-6">
                  {month.status === "no-history"
                    ? "Sem histórico neste mês"
                    : "Mês futuro: nada realizado"}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** A mesma informação da tabela, um mês por bloco, para telas estreitas. */
function CashFlowStack({ cashFlow, period, asOf }: CashFlowViewProps) {
  return (
    <ul
      aria-label={`Fluxo financeiro mês a mês, até ${formatMonthYear(period.value)}`}
      className="flex flex-col divide-y divide-border px-5"
    >
      {cashFlow.months.map((month) => {
        const selected = month.month === period.value;
        return (
          <li
            key={month.month}
            className={cn("flex flex-col gap-1.5 py-2.5", selected && "-mx-5 bg-highlight/60 px-5")}
          >
            <p className={cn("text-sm", selected ? "font-semibold" : "font-medium")}>
              <MonthName month={month} asOf={asOf} />
            </p>
            {hasValues(month) ? (
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 text-sm">
                <dt className="text-muted-foreground">Receitas</dt>
                <dd className="text-right">
                  <Money cents={month.incomeCents} tone="income" />
                </dd>
                <dt className="text-muted-foreground">Despesas</dt>
                <dd className="text-right">
                  <Money cents={month.expenseCents} tone="expense" />
                </dd>
                <dt className="font-medium">Resultado</dt>
                <dd className="text-right font-semibold">
                  <Money cents={month.resultCents} signDisplay="always" />
                </dd>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                {month.status === "no-history"
                  ? "Sem histórico neste mês"
                  : "Mês futuro: nada realizado"}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

type CashFlowViewProps = { cashFlow: CashFlow; period: DashboardPeriod; asOf: CalendarDate };

export function CashFlowSummary({
  cashFlow,
  period,
  asOf,
  className,
}: CashFlowViewProps & { className?: string }) {
  const monthLabel = formatMonthYear(period.value);

  return (
    <DashboardSection
      title="Fluxo financeiro"
      className={className}
      description={`Receitas e despesas realizadas nos seis meses até ${monthLabel}`}
      contentClassName="px-0 sm:px-0"
    >
      <ChartViewToggle
        legend={<CashFlowLegend />}
        chart={<CashFlowChart months={cashFlow.months} selected={period.value} asOf={asOf} />}
        table={
          <>
            <div className="hidden sm:block">
              <CashFlowTable cashFlow={cashFlow} period={period} asOf={asOf} />
            </div>
            <div className="sm:hidden">
              <CashFlowStack cashFlow={cashFlow} period={period} asOf={asOf} />
            </div>
          </>
        }
      />
    </DashboardSection>
  );
}
