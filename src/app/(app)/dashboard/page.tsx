import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { DashboardSkeleton, DashboardView } from "@/features/dashboard";

export const metadata: Metadata = { title: "Visão geral" };

/*
 * Visão geral (ADR-014). A página é síncrona: o título entra no shell estático, e
 * o período (`?period=AAAA-MM`, ADR-011) é lido dentro do <Suspense>, como o Next
 * 16 pede para dados da requisição com Cache Components. `/dashboard` sem
 * parâmetro mostra o mês da data de referência, sem redirecionar.
 */
export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    // Cabeçalho e período mais próximos que o espaçamento padrão do shell (ADR-015).
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Visão geral"
        description="Saldos, fluxo do mês, vencimentos, cartões e metas em um só lugar."
      />
      <Suspense fallback={<DashboardSkeleton />}>
        {searchParams.then(({ period }) => (
          <DashboardView requestedPeriod={period} />
        ))}
      </Suspense>
    </div>
  );
}
