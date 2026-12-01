import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { DashboardEdgeCasesView, DashboardSkeleton } from "@/features/dashboard";

/*
 * Página interna de desenvolvimento (ADR-015): o dashboard com fixtures de
 * estados-limite que o cenário demonstrativo não tem (mês sem despesas, categoria
 * única, nenhum compromisso). Existe só com `next dev`, como a /design-system; em
 * produção responde 404. Testada em tests/browser/dashboard-states.spec.ts.
 */

export const metadata: Metadata = {
  title: "Estados do dashboard",
  robots: { index: false, follow: false },
};

export default function DashboardStatesPage({
  searchParams,
}: PageProps<"/design-system/dashboard-states">) {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        eyebrow="Interno"
        title="Estados do dashboard"
        description="Fixtures de teste: mês sem despesas, categoria única e nenhum compromisso."
      />
      <Suspense fallback={<DashboardSkeleton />}>
        {searchParams.then(({ period }) => (
          <DashboardEdgeCasesView requestedPeriod={period} />
        ))}
      </Suspense>
    </div>
  );
}
