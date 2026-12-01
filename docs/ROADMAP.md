# Roadmap — Aurum Finances

Legenda: ✅ concluída · 🚧 em andamento · ⏳ planejada

**Situação atual:** Fase 3 — Dashboard financeiro em andamento. As etapas 03-A (motor financeiro) e 03-B (interface e filtros) estão concluídas e a 03-C (gráficos e refinamento) está em revisão. Próxima: 03-D.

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
| 03-B  | ✅              | Interface e filtros: cabeçalho com seletor de mês, os 4 indicadores, transações recentes, próximos vencimentos, contas, cartões e metas                                                                                                    |
| 03-C  | ✅ (em revisão) | Gráficos e refinamento: Recharts (fluxo em barras, categorias em rosca), tokens de gráfico, alternativas textuais, ocultação nos gráficos, faixa de atenção, vencimentos expansíveis, hierarquia e legibilidade (ADR-015)                  |
| 03-D  | ⏳              | Testes de navegador, documentação final e versão 0.3.0                                                                                                                                                                                     |

**Melhorias registradas para depois da Fase 3:**

- Identidade visual consistente por categoria financeira (cor e ícone que acompanham a categoria em todo o produto). Hoje as cores da rosca seguem a ordem das fatias (ADR-015). Avaliar junto com o cadastro de categorias (Fase 6).
- Atualizar o Next quando uma versão trouxer o `cross-spawn` compilado já corrigido (ADR-016).

## Definição de pronto (todas as fases)

- Escopo da fase entregue, sem funcionalidades de fases futuras.
- `npm run check` e `npm run build` passando (e os testes, a partir da fase em que forem introduzidos).
- Documentação e `CHANGELOG.md` atualizados, com ADRs para as decisões relevantes.
- Revisão de acessibilidade e responsividade nas telas novas.
