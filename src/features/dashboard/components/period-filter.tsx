"use client";

import { ChevronLeftIcon, ChevronRightIcon, LoaderCircleIcon } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isYearMonth, type YearMonth } from "@/lib/dates";
import { formatMonthYear } from "@/lib/format";
import { cn } from "@/lib/utils";

import { usePeriodTransition } from "./period-transition";

/*
 * Filtro de período: um Select com os meses que a fonte oferece e botões de mês
 * anterior e seguinte. Os botões usam o valor otimista, então cliques seguidos
 * avançam um mês por clique mesmo antes de o servidor responder. Nas pontas do
 * intervalo, o botão fica desabilitado (e continua anunciado).
 *
 * O indicador de carregamento fica na linha do rótulo "Período", num espaço
 * reservado (não empurra nada). Na linha dos botões ele tirava 28px do Select,
 * e em 360px o nome do mês ("Novembro de 2026") era cortado (03-D).
 */

type PeriodFilterProps = {
  options: readonly YearMonth[];
  className?: string;
};

export function PeriodFilter({ options, className }: PeriodFilterProps) {
  const labelId = useId();
  const { value, pending, navigate } = usePeriodTransition();

  const index = options.indexOf(value);
  const previous = index > 0 ? options[index - 1] : undefined;
  const next = index >= 0 && index < options.length - 1 ? options[index + 1] : undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center gap-2">
        <span id={labelId} className="text-xs font-medium text-muted-foreground">
          Período
        </span>
        {/* Espaço reservado para o indicador: ele aparece sem empurrar nada. */}
        <span
          aria-hidden="true"
          data-testid="period-loading"
          className="inline-flex size-4 shrink-0 items-center justify-center"
        >
          <LoaderCircleIcon
            className={cn(
              "size-3.5 text-muted-foreground transition-opacity",
              pending ? "animate-spin opacity-100 motion-reduce:animate-none" : "opacity-0",
            )}
          />
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={previous ? `Mês anterior: ${formatMonthYear(previous)}` : "Mês anterior"}
          disabled={!previous}
          onClick={() => previous && navigate(previous)}
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>

        <Select
          value={value}
          onValueChange={(period) => {
            if (isYearMonth(period)) navigate(period);
          }}
        >
          <SelectTrigger aria-labelledby={labelId} className="min-w-0 flex-1 sm:w-52 sm:flex-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {formatMonthYear(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={next ? `Próximo mês: ${formatMonthYear(next)}` : "Próximo mês"}
          disabled={!next}
          onClick={() => next && navigate(next)}
        >
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
      <span role="status" className="sr-only">
        {pending ? `Carregando ${formatMonthYear(value)}…` : ""}
      </span>
    </div>
  );
}
