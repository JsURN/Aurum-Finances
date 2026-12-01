import { Skeleton } from "@/components/ui/skeleton";

/*
 * Esqueleto da primeira carga do dashboard. Reproduz a grade da página (barra de
 * período, faixa de atenção, quatro indicadores e os gráficos) para o conteúdo entrar no
 * mesmo lugar, sem saltos. As trocas de período não usam o esqueleto: o mês
 * anterior fica na tela, esmaecido, até o novo chegar (ADR-014).
 */

function Block({ className }: { className: string }) {
  return (
    <div className={`flex flex-col gap-4 rounded-xl border border-border p-5 ${className}`}>
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-3 pt-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4 lg:gap-5">
      <span className="sr-only">Carregando a visão geral…</span>

      <div className="flex flex-col gap-3 rounded-xl border border-border px-4 py-3 sm:flex-row sm:items-end sm:justify-between sm:px-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-72 max-w-full" />
          <Skeleton className="h-5 w-56" />
        </div>
        <Skeleton className="h-10 w-full sm:w-80" />
      </div>

      {/* Faixa de atenção financeira (logo abaixo do período, ADR-015). */}
      <Skeleton className="h-14 w-full rounded-xl" />

      <div className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:p-5"
          >
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <Block className="h-96 lg:col-span-7" />
        <Block className="h-96 lg:col-span-5" />
      </div>
    </div>
  );
}
