import "server-only";

import { cache } from "react";

import type { DashboardData } from "../types/dashboard";
import { getDemoDataset } from "../demo/build-demo-dataset";
import { buildDashboard, resolveDashboardPeriod } from "../selectors/build-dashboard";

/*
 * Fronteira de obtenção dos dados do dashboard (ADR-011): o ÚNICO ponto que sabe de
 * onde os dados vêm. Roda só no servidor e devolve um DTO serializável.
 *
 * Hoje: o cenário demonstrativo (`demo/`), com data de referência fixa.
 * Fase 4 e 5: trocar `getDemoDataset()` por uma consulta ao banco filtrada pelo
 * `userId` da sessão no servidor, que devolve o mesmo `FinanceDataset`. Os cálculos
 * (`buildDashboard`) e os componentes não mudam.
 *
 * `React.cache` evita recalcular o mesmo período quando várias partes da página
 * pedem os dados na mesma requisição. Ele compara argumentos por identidade, por
 * isso o parâmetro chega normalizado como string.
 */

const loadDashboardData = cache(async (requestedPeriod: string): Promise<DashboardData> => {
  const dataset = getDemoDataset();
  return buildDashboard(dataset, resolveDashboardPeriod(dataset, requestedPeriod));
});

/**
 * Dados do dashboard para o período pedido (ex.: `searchParams.period`). Valor
 * ausente, inválido, repetido ou fora do intervalo → mês da data de referência.
 */
export function getDashboardData(requestedPeriod?: string | string[]): Promise<DashboardData> {
  return loadDashboardData(typeof requestedPeriod === "string" ? requestedPeriod : "");
}
