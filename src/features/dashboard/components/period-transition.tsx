"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useOptimistic, useTransition, type ReactNode } from "react";

import type { YearMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";

/*
 * Troca de período do dashboard (ADR-014).
 *
 * O período vive na URL (`?period=AAAA-MM`, ADR-011). Trocar de mês é uma
 * navegação do App Router feita dentro de uma transição: enquanto o servidor
 * monta o novo mês, o conteúdo atual continua na tela, esmaecido e marcado com
 * `aria-busy`, em vez de ser trocado por um esqueleto. Assim o layout não salta.
 * O mês escolhido aparece no filtro na hora (`useOptimistic`) e volta ao valor
 * vindo do servidor quando a navegação termina.
 *
 * Cada troca cria uma entrada no histórico (`push`), então voltar e avançar no
 * navegador, recarregar e compartilhar o endereço mostram o mesmo mês. A rolagem
 * é mantida (`scroll: false`): quem troca o mês continua onde estava.
 */

type PeriodTransition = {
  /** Mês exibido no filtro: o pedido, enquanto carrega; depois, o do servidor. */
  value: YearMonth;
  pending: boolean;
  navigate: (period: YearMonth) => void;
};

const PeriodTransitionContext = createContext<PeriodTransition | null>(null);

export function usePeriodTransition(): PeriodTransition {
  const context = use(PeriodTransitionContext);
  if (!context) throw new Error("usePeriodTransition precisa de um PeriodTransitionProvider.");
  return context;
}

type ProviderProps = {
  /** Mês exibido, já resolvido no servidor. */
  value: YearMonth;
  /** Rota do dashboard (a página interna de estados-limite usa outra). */
  basePath?: string;
  children: ReactNode;
};

export function PeriodTransitionProvider({
  value,
  basePath = "/dashboard",
  children,
}: ProviderProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimisticValue, setOptimisticValue] = useOptimistic(value);

  const navigate = (period: YearMonth) => {
    if (period === optimisticValue) return;
    startTransition(() => {
      setOptimisticValue(period);
      router.push(`${basePath}?period=${period}`, { scroll: false });
    });
  };

  return (
    <PeriodTransitionContext value={{ value: optimisticValue, pending, navigate }}>
      <div
        data-pending={pending ? "" : undefined}
        className="group/period flex flex-col gap-4 lg:gap-5"
      >
        {children}
      </div>
    </PeriodTransitionContext>
  );
}

/** Conteúdo que depende do período: esmaece e fica `aria-busy` durante a troca. */
export function PeriodContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { pending } = usePeriodTransition();
  return (
    <div
      aria-busy={pending}
      data-period-content=""
      className={cn(
        "flex flex-col gap-4 transition-opacity duration-200 group-data-pending/period:opacity-55 lg:gap-5",
        className,
      )}
    >
      {children}
    </div>
  );
}
