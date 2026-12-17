# Roadmap — Aurum Finances

Legenda: ✅ concluída · 🚧 em andamento · ⏳ planejada

**Situação atual:** Fase 4 — Banco de dados em andamento. Versão estável **v0.3.0**.

| #   | Fase                          | Status | Entregas principais                                                                                 |
| --- | ----------------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| 1   | Fundação do projeto           | ✅     | Next.js, TypeScript strict, Tailwind, ESLint/Prettier, arquitetura, documentação, página temporária |
| 2   | Design System                 | ✅     | shadcn/ui, componentes base, temas, App Shell, componentes financeiros, Vitest, Playwright          |
| 3   | Dashboard financeiro          | ✅     | `/dashboard` com dados demonstrativos: filtro de período, indicadores, gráficos, vencimentos, metas |
| 4   | Banco de dados                | 🚧     | MySQL, Prisma (estável), schema inicial em centavos, seeds fictícios                                |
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

## Fase 4 — Banco de dados

- ✅ **04-A** — [Infraestrutura local](DATABASE.md) com MySQL, Prisma, ambientes isolados e testes de conexão. O dashboard continua demonstrativo.
- ⏳ **04-B** — Modelagem, integridade por proprietário, centavos, datas de calendário e migrations.
- ⏳ **04-C** — Seed fictício, consultas e testes de equivalência com o motor financeiro.
- ⏳ **04-D** — Regressão, segurança, documentação e preparação da release.

A autenticação permanece na Fase 5. Até lá, os dados são fictícios e operações privadas ficam indisponíveis publicamente (ADR-018).

## Fase 3 — Dashboard financeiro

Substitui o estado "em desenvolvimento" de `/dashboard` por um dashboard completo, só com dados fictícios. Ficam de fora: banco de dados, autenticação (inclusive simulada: o App Shell da Fase 2 já é o layout interno), CRUD e integrações bancárias. A fase é entregue em quatro etapas, cada uma aprovada antes da seguinte.

| Etapa | Status | Entregas                                                                                                                                                                                                                                   |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 03-A  | ✅     | Motor financeiro e dados demonstrativos: tipos, cenário fictício determinístico, `money.ts` e `dates.ts`, regras puras (saldos, receitas, despesas, faturas, compromissos), seletores, fronteira de dados, testes unitários, ADR-011 a 013 |
| 03-B  | ✅     | Interface e filtros: cabeçalho com seletor de mês, os 4 indicadores, transações recentes, próximos vencimentos, contas, cartões e metas                                                                                                    |
| 03-C  | ✅     | Gráficos e refinamento: Recharts (fluxo em barras, categorias em rosca), tokens de gráfico, alternativas textuais, ocultação nos gráficos, faixa de atenção, vencimentos expansíveis, hierarquia e legibilidade (ADR-015)                  |
| 03-D  | ✅     | Finalização: seletor de período em 360px, foco não encoberto (WCAG 2.2), revisão arquitetural, instalação limpa, Firefox e WebKit, acessibilidade, desempenho, segurança, documentação e versão 0.3.0 (ADR-017)                            |

**Melhorias registradas para depois da Fase 3:**

- Identidade visual consistente por categoria financeira (cor e ícone que acompanham a categoria em todo o produto). Hoje as cores da rosca seguem a ordem das fatias (ADR-015). Avaliar junto com o cadastro de categorias (Fase 6).
- Atualizar o Next quando uma versão estável trouxer o `cross-spawn` compilado já corrigido (ADR-016).
- Avaliar carregar o Recharts sob demanda se o peso do JavaScript passar a pesar nas métricas (hoje não pesa, ADR-017).
- Validar em aparelhos reais (Safari no iOS, Chrome no Android). O WebKit do Playwright não substitui o Safari real.
- Auditoria manual com leitores de tela (NVDA, VoiceOver) antes do lançamento (Fase 13).

## Definição de pronto (todas as fases)

- Escopo da fase entregue, sem funcionalidades de fases futuras.
- `npm run check` e `npm run build` passando (e os testes, a partir da fase em que forem introduzidos).
- Documentação e `CHANGELOG.md` atualizados, com ADRs para as decisões relevantes.
- Revisão de acessibilidade e responsividade nas telas novas.
