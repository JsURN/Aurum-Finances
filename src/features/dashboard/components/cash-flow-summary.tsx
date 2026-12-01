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
import { formatMonthShort, formatMonthYear, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { CashFlow, DashboardPeriod } from "../types/dashboard";
import { DashboardSection } from "./dashboard-section";

/*
 * Fluxo financeiro dos seis meses até o selecionado, em tabela. Esta área recebe
 * o gráfico de barras na etapa 03-C; a tabela continua como a alternativa textual
 * dele. Mês sem histórico e mês futuro não viram zeros: aparecem como tais.
 */

export function CashFlowSummary({
  cashFlow,
  period,
}: {
  cashFlow: CashFlow;
  period: DashboardPeriod;
}) {
  const monthLabel = formatMonthYear(period.value);

  return (
    <DashboardSection
      title="Fluxo financeiro"
      description={`Receitas, despesas e resultado dos seis meses até ${monthLabel}`}
      contentClassName="px-0 sm:px-0"
    >
      <Table scrollLabel="Fluxo financeiro dos últimos seis meses" className="min-w-[30rem]">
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
                <TableHead scope="row" className="pl-5 font-normal sm:pl-6">
                  <span className={cn("block", selected && "font-semibold")}>
                    <span aria-hidden="true">{formatMonthShort(month.month)}</span>
                    <span className="sr-only">{formatMonthYear(month.month)}</span>
                  </span>
                  {month.status === "partial" ? (
                    <span className="block text-xs text-muted-foreground">
                      até {formatShortDate(period.cutoff)}
                    </span>
                  ) : null}
                </TableHead>
                {month.status === "no-history" || month.status === "future" ? (
                  <TableCell colSpan={3} className="pr-5 text-right text-muted-foreground sm:pr-6">
                    {month.status === "no-history"
                      ? "Sem histórico neste mês"
                      : "Mês futuro: nada realizado"}
                  </TableCell>
                ) : (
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
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </DashboardSection>
  );
}
