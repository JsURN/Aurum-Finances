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
    <>
      <PageHeader
        title="Visão geral"
        description="Seu mês em um só lugar: saldos, receitas e despesas, vencimentos, cartões e metas."
      />
      <Suspense fallback={<DashboardSkeleton />}>
        {searchParams.then(({ period }) => (
          <DashboardView requestedPeriod={period} />
        ))}
      </Suspense>
    </>
  );
}
