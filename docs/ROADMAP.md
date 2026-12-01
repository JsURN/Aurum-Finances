# Roadmap — Aurum Finances

Legenda: ✅ concluída · 🚧 em andamento · ⏳ planejada

**Situação atual:** Fase 3 — Dashboard financeiro em andamento. A etapa 03-A (motor financeiro e dados demonstrativos) está concluída e a 03-B (interface e filtros) está em revisão. Próxima: 03-C.

| #   | Fase                          | Status | Entregas principais                                                                                 |
| --- | ----------------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| 1   | Fundação do projeto           | ✅     | Next.js, TypeScript strict, Tailwind, ESLint/Prettier, arquitetura, documentação, página temporária |
| 2   | Design System                 | ✅     | shadcn/ui, componentes base, temas, App Shell, componentes financeiros, Vitest, Playwright          |
| 3   | Dashboard financeiro          | 🚧     | `/dashboard` com dados demonstrativos: filtro de período, indicadores, gráficos, vencimentos, metas |
| 4   | Banco de dados                | ⏳     | MySQL, Prisma (estável), schema inicial em centavos, seeds fictícios                                |
| 5   | Autenticação                  | ⏳     | Auth.js, sessão, proteção de rotas, isolamento por `userId`                                         |
| 6   | Contas e transações           | ⏳     | CRUD de contas, receitas, despesas, transferências, categorias, Zod                                 |
| 7   | Cartões de crédito e parcelas | ⏳     | Faturas por ciclo, parcelamento sem dupla contagem, pagamento de fatura                             |
| 8   | Recorrências                  | ⏳     | Regras de repetição e geração de lançamentos                                                        |
| 9   | Planejamento financeiro       | ⏳     | Orçamento mensal, previsto x realizado, valores a receber                                           |
| 10  | Metas e wishlist              | ⏳     | Metas com prazo e progresso, lista de desejos                                                       |
| 11  | Relatórios                    | ⏳     | Gráficos, filtros por período e categoria                                                           |
| 12  | Investimentos                 | ⏳     | Reservas e carteira consolidada                                                                     |
| 13  | Qualidade e segurança         | ⏳     | Playwright E2E, cobertura, headers de segurança, auditoria                                          |
| 14  | Deploy e lançamento           | ⏳     | CI/CD, ambiente de produção, monitoramento                                                          |

## Fase 3 — Dashboard financeiro

Substitui o estado "em desenvolvimento" de `/dashboard` por um dashboard completo, só com dados fictícios. Ficam de fora: banco de dados, autenticação (inclusive simulada: o App Shell da Fase 2 já é o layout interno), CRUD e integrações bancárias. A fase é entregue em quatro etapas, cada uma aprovada antes da seguinte.

| Etapa | Status          | Entregas                                                                                                                                                                                                                                   |
| ----- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 03-A  | ✅              | Motor financeiro e dados demonstrativos: tipos, cenário fictício determinístico, `money.ts` e `dates.ts`, regras puras (saldos, receitas, despesas, faturas, compromissos), seletores, fronteira de dados, testes unitários, ADR-011 a 013 |
| 03-B  | ✅ (em revisão) | Interface e filtros: cabeçalho com seletor de mês, os 4 indicadores, transações recentes, próximos vencimentos, contas, cartões e metas                                                                                                    |
| 03-C  | ⏳              | Gráficos e privacidade visual: Recharts, fluxo financeiro (barras) e despesas por categoria (rosca), tokens de gráfico, alternativas textuais e ocultação de valores                                                                       |
| 03-D  | ⏳              | Testes de navegador, documentação final e versão 0.3.0                                                                                                                                                                                     |

## Definição de pronto (todas as fases)

- Escopo da fase entregue, sem funcionalidades de fases futuras.
- `npm run check` e `npm run build` passando (e os testes, a partir da fase em que forem introduzidos).
- Documentação e `CHANGELOG.md` atualizados, com ADRs para as decisões relevantes.
- Revisão de acessibilidade e responsividade nas telas novas.
