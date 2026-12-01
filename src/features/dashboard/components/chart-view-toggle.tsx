"use client";

import { ChartColumnIcon, TableIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

/*
 * Alterna entre o gráfico e a sua alternativa textual (ADR-015). Os dois chegam
 * prontos do servidor; só um aparece por vez, para não duplicar a informação na
 * tela. O que não aparece fica com `hidden` (fora da tela e da árvore de
 * acessibilidade). O botão mantém o foco e tem o nome da ação que vai executar.
 */

export function ChartViewToggle({
  legend,
  chart,
  table,
}: {
  /** Legenda do gráfico (some junto com ele). */
  legend?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const chartId = useId();
  const tableId = useId();
  const showingTable = view === "table";

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 sm:px-6">
        <div className="min-w-0 flex-1">{showingTable ? null : legend}</div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-controls={showingTable ? chartId : tableId}
          onClick={() => setView(showingTable ? "chart" : "table")}
          className="-mr-2 shrink-0"
        >
          {showingTable ? <ChartColumnIcon aria-hidden="true" /> : <TableIcon aria-hidden="true" />}
          {showingTable ? "Ver gráfico" : "Ver dados em tabela"}
        </Button>
      </div>
      <div id={chartId} hidden={showingTable} className="px-3 sm:px-4">
        {chart}
      </div>
      <div id={tableId} hidden={!showingTable}>
        {table}
      </div>
    </div>
  );
}
