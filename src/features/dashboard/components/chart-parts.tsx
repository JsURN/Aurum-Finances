import type { ReactNode, SVGProps } from "react";

import type { TooltipContentProps, TooltipValueType } from "recharts";

import { HIDDEN_VALUE_MASK } from "@/components/finance/money";
import { cn } from "@/lib/utils";

/*
 * Peças compartilhadas pelos gráficos do dashboard (ADR-015).
 *
 * Ocultação de valores dentro do SVG: o mesmo mecanismo do <Money> (ADR-008). O
 * valor e a máscara são renderizados juntos, com `data-sensitive`, e o CSS do
 * `globals.css` esconde um ou outro conforme `data-values` no <html>. Por isso
 * não há flash na hidratação nem salto de layout ao alternar a preferência.
 */

/** Texto de eixo que some com a ocultação de valores (o rótulo vira "•••"). */
export function SensitiveSvgText({
  value,
  className,
  ...props
}: { value: string } & Omit<SVGProps<SVGTextElement>, "children">) {
  return (
    <>
      <text data-sensitive="value" className={className} {...props}>
        {value}
      </text>
      <text data-sensitive="mask" aria-hidden="true" className={className} {...props}>
        {HIDDEN_VALUE_MASK.replace("R$ ", "")}
      </text>
    </>
  );
}

/** Props que os tooltips personalizados usam (o Recharts entrega mais). */
export type TooltipSlotProps = Pick<
  TooltipContentProps<TooltipValueType, string | number>,
  "active" | "payload" | "label"
>;

/** Caixa do tooltip dos gráficos: superfície elevada, borda e texto nos tokens. */
export function ChartTooltipBox({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string | null;
  children?: ReactNode;
}) {
  return (
    <div
      data-testid="chart-tooltip"
      className="flex min-w-44 flex-col gap-2 rounded-lg border border-border bg-popover px-3 py-2.5 text-sm text-popover-foreground shadow-lg"
    >
      <div className="flex flex-col">
        <span className="font-semibold">{title}</span>
        {subtitle ? <span className="text-xs text-muted-foreground">{subtitle}</span> : null}
      </div>
      {children}
    </div>
  );
}

/** Amostra de cor da legenda. `textured` repete a textura das barras de despesa. */
export function LegendSwatch({
  colorClassName,
  textured = false,
  shape = "square",
}: {
  colorClassName: string;
  textured?: boolean;
  shape?: "square" | "dot";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-3 shrink-0",
        shape === "dot" ? "rounded-full" : "rounded-[3px]",
        colorClassName,
        textured &&
          "bg-[repeating-linear-gradient(135deg,transparent_0_2px,color-mix(in_oklab,var(--surface)_45%,transparent)_2px_3.5px)]",
      )}
    />
  );
}
