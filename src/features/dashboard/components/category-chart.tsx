"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, Tooltip } from "recharts";

import { Money } from "@/components/finance/money";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { CategoryBreakdown, CategorySlice } from "../types/dashboard";
import { ChartTooltipBox, LegendSwatch, type TooltipSlotProps } from "./chart-parts";

/*
 * Despesas por categoria em rosca (ADR-015).
 *
 * - As fatias, os valores e os percentuais são os do DTO (maior resto, somam
 *   100): nada é recalculado aqui. O ângulo de cada fatia vem do valor.
 * - Cores: `--chart-1` a `--chart-6`, na ordem das fatias (maior primeiro). A
 *   paleta foi validada para qualquer quantidade de 1 a 6 fatias, inclusive o par
 *   que fecha o círculo. Entre fatias há um vão na cor da superfície.
 * - A legenda é a alternativa textual: nome, valor e percentual de cada fatia.
 *   Cada item é um botão: passar o mouse ou focar destaca a fatia; clicar (ou
 *   Enter/Espaço) fixa o destaque, e Esc o desfaz. O centro mostra o total ou,
 *   com uma categoria destacada, o percentual e o valor dela.
 * - O SVG fica fora da árvore de acessibilidade (a legenda já diz tudo) e o
 *   tooltip só aparece com o mouse, como reforço.
 */

const SLICE_COLORS = [
  { fill: "var(--color-chart-1)", swatch: "bg-chart-1" },
  { fill: "var(--color-chart-2)", swatch: "bg-chart-2" },
  { fill: "var(--color-chart-3)", swatch: "bg-chart-3" },
  { fill: "var(--color-chart-4)", swatch: "bg-chart-4" },
  { fill: "var(--color-chart-5)", swatch: "bg-chart-5" },
  { fill: "var(--color-chart-6)", swatch: "bg-chart-6" },
] as const;

function colorAt(index: number) {
  // O DTO garante no máximo 6 fatias; o módulo só protege o tipo.
  return SLICE_COLORS[index % SLICE_COLORS.length] ?? SLICE_COLORS[0];
}

function CategoryTooltip({ active, payload }: TooltipSlotProps) {
  const slice = payload?.[0]?.payload as CategorySlice | undefined;
  if (!active || !slice) return null;
  return (
    <ChartTooltipBox
      title={slice.name}
      subtitle={slice.kind === "other" ? `${slice.categoryIds.length} categorias agrupadas` : null}
    >
      <p className="flex items-baseline justify-between gap-4">
        <Money cents={slice.amountCents} className="font-medium" />
        <span className="font-semibold text-gold tabular-nums">{formatPercent(slice.percent)}</span>
      </p>
    </ChartTooltipBox>
  );
}

export function CategoryChart({ categories }: { categories: CategoryBreakdown }) {
  const { slices, totalCents } = categories;
  const [pinned, setPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const activeKey = hovered ?? pinned;
  const active = slices.find((slice) => slice.key === activeKey) ?? null;
  const single = slices.length === 1;

  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <div className="flex flex-col items-center gap-5 @md:flex-row @md:items-start">
        <div className="relative size-48 shrink-0" data-testid="category-chart">
          <div aria-hidden="true" className="size-full">
            <PieChart
              responsive
              style={{ width: "100%", height: "100%" }}
              accessibilityLayer={false}
            >
              <Pie
                data={slices as CategorySlice[]}
                dataKey="amountCents"
                nameKey="name"
                innerRadius="64%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                paddingAngle={single ? 0 : 1}
                stroke="var(--color-surface)"
                strokeWidth={single ? 0 : 2}
                rootTabIndex={-1}
                animationDuration={600}
                onMouseEnter={(_, index) => setHovered(slices[index]?.key ?? null)}
                onMouseLeave={() => setHovered(null)}
              >
                {slices.map((slice, index) => (
                  <Cell
                    key={slice.key}
                    fill={colorAt(index).fill}
                    fillOpacity={activeKey === null || activeKey === slice.key ? 1 : 0.3}
                    className="transition-[fill-opacity] duration-150"
                  />
                ))}
              </Pie>
              <Tooltip content={CategoryTooltip} isAnimationActive={false} />
            </PieChart>
          </div>
          <div
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-9 text-center"
            data-testid="category-center"
          >
            {active ? (
              <>
                <span className="line-clamp-2 text-xs font-medium text-muted-foreground">
                  {active.name}
                </span>
                <span className="font-display text-2xl leading-tight font-medium tabular-nums">
                  {formatPercent(active.percent)}
                </span>
                <Money cents={active.amountCents} className="text-sm font-semibold" />
              </>
            ) : (
              <>
                <span className="text-xs font-medium text-muted-foreground">Total de despesas</span>
                <Money
                  cents={totalCents}
                  className="font-display text-lg leading-tight font-medium tracking-tight"
                />
              </>
            )}
          </div>
        </div>

        <ol
          aria-label="Categorias, do maior para o menor valor"
          className="flex w-full min-w-0 flex-col"
          onKeyDown={(event) => {
            if (event.key === "Escape") setPinned(null);
          }}
        >
          {slices.map((slice, index) => {
            const isActive = activeKey === slice.key;
            return (
              <li key={slice.key}>
                <button
                  type="button"
                  aria-pressed={pinned === slice.key}
                  onClick={() => setPinned(pinned === slice.key ? null : slice.key)}
                  onMouseEnter={() => setHovered(slice.key)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(slice.key)}
                  onBlur={() => setHovered(null)}
                  className={cn(
                    "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                    "hover:bg-highlight",
                    isActive && "bg-highlight",
                  )}
                >
                  <span className="pt-1">
                    <LegendSwatch colorClassName={colorAt(index).swatch} shape="dot" />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium break-words">{slice.name}</span>
                    {slice.kind === "other" ? (
                      <span className="text-sm text-muted-foreground">
                        {slice.categoryIds.length} categorias agrupadas
                      </span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2.5">
                    <Money cents={slice.amountCents} />
                    <span className="w-10 text-right font-semibold text-gold tabular-nums">
                      {formatPercent(slice.percent)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {single ? (
        <p className="text-sm text-muted-foreground">
          Todas as despesas do mês estão em uma única categoria.
        </p>
      ) : null}
    </div>
  );
}
