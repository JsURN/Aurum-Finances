import { Skeleton } from "@/components/ui/skeleton";

/*
 * Esqueleto da primeira carga do dashboard. Reproduz a grade da página (barra de
 * período, quatro indicadores e as fileiras de seções) para o conteúdo entrar no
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
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Carregando a visão geral…</span>

      <div className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-52" />
        </div>
        <Skeleton className="h-10 w-full sm:w-80" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-4 rounded-xl border border-border p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Block className="h-96 lg:col-span-7" />
        <Block className="h-96 lg:col-span-5" />
      </div>
    </div>
  );
}
