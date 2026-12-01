"use client";

import { useId } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  Tooltip,
  XAxis,
  YAxis,
  type XAxisTickContentProps,
  type YAxisTickContentProps,
} from "recharts";

import { Money } from "@/components/finance/money";
import { isYearMonth, type CalendarDate, type YearMonth } from "@/lib/dates";
import { formatCompactCurrencyFromCents, formatMonthYear } from "@/lib/format";

import type { CashFlowMonth } from "../types/dashboard";
import { describeCashFlowMonth, type CashFlowMonthView } from "../lib/presentation";
import {
  ChartTooltipBox,
  LegendSwatch,
  SensitiveSvgText,
  type TooltipSlotProps,
} from "./chart-parts";

/*
 * Gráfico de barras agrupadas do fluxo financeiro (ADR-015). Mostra exatamente o
 * `cashFlow` do DTO: nenhum valor é recalculado aqui.
 *
 * - Mês sem histórico e mês futuro não têm barras (valores nulos, não zero) e o
 *   eixo diz por quê ("sem dados", "futuro"). Um mês fechado com zero tem barras
 *   de altura zero e o tooltip mostra R$ 0,00.
 * - O mês parcial leva "até 26/11" no eixo e no tooltip: nunca parece encerrado.
 * - O mês selecionado tem uma faixa de destaque e o rótulo em negrito.
 * - Despesas têm textura (listras a 45°), além da cor: o par receita/despesa não
 *   depende só de verde e vermelho.
 * - Valores do eixo e do tooltip somem com a ocultação (ver `chart-parts.tsx`).
 * - Animação "auto": o Recharts a desliga com `prefers-reduced-motion`.
 * - Teclado: o SVG é focável (camada de acessibilidade do Recharts) e as setas
 *   percorrem os meses, abrindo o mesmo tooltip do mouse.
 */

type ChartPoint = {
  month: YearMonth;
  view: CashFlowMonthView;
  hasData: boolean;
  income: number | null;
  expense: number | null;
  result: number | null;
};

function toPoint(month: CashFlowMonth, asOf: CalendarDate): ChartPoint {
  const view = describeCashFlowMonth(month, asOf);
  if (month.status === "no-history" || month.status === "future") {
    return { month: month.month, view, hasData: false, income: null, expense: null, result: null };
  }
  return {
    month: month.month,
    view,
    hasData: true,
    income: month.incomeCents,
    expense: month.expenseCents,
    result: month.resultCents,
  };
}

function CashFlowTooltip({
  active,
  label,
  points,
}: TooltipSlotProps & { points: ReadonlyMap<YearMonth, ChartPoint> }) {
  // Pelo rótulo (o mês), e não pelo payload: num mês sem barras (sem histórico ou
  // futuro) o Recharts entrega o payload vazio, mas o tooltip precisa explicar o mês.
  const point = isYearMonth(label) ? points.get(label) : undefined;
  if (!active || !point) return null;
  const { view } = point;
  return (
    <ChartTooltipBox title={view.fullLabel} subtitle={view.detail}>
      {point.hasData && point.income !== null && point.expense !== null && point.result !== null ? (
        <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1">
          <dt className="flex items-center gap-2 text-muted-foreground">
            <LegendSwatch colorClassName="bg-chart-income" />
            Receitas
          </dt>
          <dd className="text-right font-medium">
            <Money cents={point.income} />
          </dd>
          <dt className="flex items-center gap-2 text-muted-foreground">
            <LegendSwatch colorClassName="bg-chart-expense" textured />
            Despesas
          </dt>
          <dd className="text-right font-medium">
            <Money cents={point.expense} />
          </dd>
          <dt className="border-t border-border pt-1 text-muted-foreground">Resultado</dt>
          <dd className="border-t border-border pt-1 text-right font-semibold">
            <Money cents={point.result} signDisplay="always" />
          </dd>
        </dl>
      ) : null}
    </ChartTooltipBox>
  );
}

export function CashFlowChart({
  months,
  selected,
  asOf,
}: {
  months: readonly CashFlowMonth[];
  selected: YearMonth;
  asOf: CalendarDate;
}) {
  const patternId = `expense-texture-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const data = months.map((month) => toPoint(month, asOf));
  const byMonth = new Map(data.map((point) => [point.month, point]));
  const first = data[0];
  const last = data.at(-1);

  const renderMonthTick = ({ x, y, payload }: XAxisTickContentProps) => {
    if (!isYearMonth(payload.value)) return null;
    const point = byMonth.get(payload.value);
    if (!point) return null;
    const isSelected = point.month === selected;
    // Só o mês ("Jun"), para caber em 360px; o ano aparece no primeiro mês e em
    // janeiro, onde desfaz a ambiguidade. O nome completo está no tooltip e na tabela.
    const showYear = point.month === first?.month || point.month.endsWith("-01");
    const label = showYear
      ? point.view.label
      : (point.view.label.split("/")[0] ?? point.view.label);
    return (
      <g transform={`translate(${x},${y})`}>
        <text
          dy={14}
          textAnchor="middle"
          data-month-label=""
          className={isSelected ? "fill-foreground font-semibold" : "fill-muted-foreground"}
          fontSize={12}
        >
          {label}
        </text>
        {point.view.note ? (
          <text dy={29} textAnchor="middle" className="fill-muted-foreground" fontSize={11}>
            {point.view.note}
          </text>
        ) : null}
      </g>
    );
  };

  const renderValueTick = ({ x, y, payload }: YAxisTickContentProps) => (
    <SensitiveSvgText
      value={formatCompactCurrencyFromCents(Math.round(Number(payload.value)))}
      x={x}
      y={y}
      dy={4}
      textAnchor="end"
      fontSize={12}
      className="fill-muted-foreground tabular-nums"
    />
  );

  return (
    <div className="h-64 w-full sm:h-72 lg:h-96" data-testid="cash-flow-chart">
      <BarChart
        responsive
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
        barGap={2}
        barCategoryGap="22%"
        style={{ width: "100%", height: "100%" }}
        title="Gráfico de barras: receitas e despesas por mês"
        desc={
          first && last
            ? `De ${formatMonthYear(first.month)} a ${formatMonthYear(last.month)}. Os valores estão em "Ver dados em tabela".`
            : undefined
        }
      >
        <defs>
          <pattern
            id={patternId}
            width={6}
            height={6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width={6} height={6} fill="var(--color-chart-expense)" />
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={6}
              stroke="var(--color-surface)"
              strokeOpacity={0.45}
              strokeWidth={2}
            />
          </pattern>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <ReferenceArea
          x1={selected}
          x2={selected}
          fill="var(--color-highlight)"
          fillOpacity={1}
          ifOverflow="hidden"
        />
        <XAxis
          dataKey="month"
          tick={renderMonthTick}
          tickLine={false}
          axisLine={{ stroke: "var(--color-border)" }}
          interval={0}
          height={40}
        />
        <YAxis
          tick={renderValueTick}
          tickLine={false}
          axisLine={false}
          width={56}
          tickCount={5}
          allowDecimals={false}
        />
        <Tooltip
          content={(props) => <CashFlowTooltip {...props} points={byMonth} />}
          cursor={{ fill: "var(--color-muted)", fillOpacity: 0.6 }}
          isAnimationActive={false}
        />
        <Bar
          dataKey="income"
          name="Receitas"
          fill="var(--color-chart-income)"
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          animationDuration={500}
        />
        <Bar
          dataKey="expense"
          name="Despesas"
          fill={`url(#${patternId})`}
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          animationDuration={500}
        />
      </BarChart>
    </div>
  );
}

/** Legenda do gráfico de fluxo, em HTML (texto nos tokens de texto). */
export function CashFlowLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <li className="flex items-center gap-2">
        <LegendSwatch colorClassName="bg-chart-income" />
        Receitas
      </li>
      <li className="flex items-center gap-2">
        <LegendSwatch colorClassName="bg-chart-expense" textured />
        Despesas
      </li>
      <li className="flex items-center gap-2">
        <LegendSwatch colorClassName="bg-highlight border border-border" />
        Mês selecionado
      </li>
    </ul>
  );
}
