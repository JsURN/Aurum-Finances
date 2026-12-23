# Roadmap — Aurum Finances

Legenda: ✅ concluída · 🚧 em andamento · ⏳ planejada

**Situação atual** — Fase 4 em andamento no ciclo da v0.4.0. A versão estável continua em **v0.3.0**. A correção de segurança da 04-B.3.1 foi concluída. A execução de migrations aguarda validação do transporte e autorização. A trilha mobile aguarda autorização.

## Trilha principal

| #   | Fase                          | Status | Entregas principais                                                                                 |
| --- | ----------------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| 1   | Fundação do projeto           | ✅     | Next.js, TypeScript strict, Tailwind, ESLint/Prettier, arquitetura, documentação, página temporária |
| 2   | Design System                 | ✅     | shadcn/ui, componentes base, temas, App Shell, componentes financeiros, Vitest, Playwright          |
| 3   | Dashboard financeiro          | ✅     | `/dashboard` com dados demonstrativos: filtro de período, indicadores, gráficos, vencimentos, metas |
| 4   | Banco de dados                | 🚧     | MySQL, Prisma (estável), schema inicial em centavos, seeds fictícios                                |
| 5   | Autenticação                  | ⏳     | Auth.js ou alternativa, sessões web e nativas, proteção de rotas e isolamento por `userId`          |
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
- ✅ **04-A.7** — Visão multiplataforma e [ADR-019](ARCHITECTURE.md#adr-019--evolução-do-aurum-para-uma-plataforma-multiplataforma) aprovados. Etapa exclusivamente documental.
- 🚧 **04-B** — Modelagem e integridade financeira.
  - ✅ **04-B.1** — Decisões aprovadas e formalizadas no [ADR-020](ARCHITECTURE.md#adr-020--contratos-e-decisões-de-modelagem-financeira). [Matriz de correspondência](planning/04-B-DATABASE-MODELING.md#4-matriz-de-correspondência), cardinalidades e regras financeiras registradas.
  - ✅ **04-B.2** — [Schema Prisma](../prisma/schema.prisma) com sete modelos e três enums implementado. [Geração e tipagem](DATABASE.md#prisma-e-quitação-individual) verificadas sem conexão.
  - ✅ **04-B.3** — [Contas, bancos e diagnóstico da CLI](DATABASE.md#segurança-das-migrations-na-04-b3) implementados. Leituras a frio verificadas. A prova de leitura não habilita migrations.
  - ✅ **04-B.3.1** — [Correção do mysql2](ARCHITECTURE.md#adr-022--correção-transitiva-do-mysql2-no-prisma-studio) aplicada ao Prisma 7.10.1. Instalação limpa, auditorias e executor do Studio verificados.
  - ⏳ **04-B.4 a 04-B.6** — Revisar e reproduzir a migration, [comprovar a integridade no MySQL](DATABASE.md#validações-pendentes-da-04-b) e executar a regressão. Qualquer implantação persistente exige autorização específica.
- ⏳ **04-C** — Seed fictício, consultas e testes de equivalência com o motor financeiro.
- ⏳ **04-D** — Regressão, segurança, documentação e preparação da release.

Na 04-C, comparar os resultados das duas fontes com os mesmos períodos e a mesma data de referência. A autenticação permanece na Fase 05. Até validar autenticação, isolamento e segurança, usar apenas dados fictícios e manter operações privadas indisponíveis publicamente.

## Expansão mobile

**Primeiro momento recomendado** — concluir a Fase 04 e aprovar na 05 uma solução de identidade que atenda aos dois clientes. Com o isolamento por usuário testado, iniciar M01. Assim que M01 validar o contrato e uma primeira leitura autenticada com dados fictícios, iniciar o aplicativo em M02, em paralelo à Fase 06. Cada etapa requer aprovação própria. O início do aplicativo independe da conclusão das Fases 07 a 14.

| Etapa | Fase                                       | Status | Dependências e entrega                                                                                                                                                                   |
| ----- | ------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M01   | Arquitetura e API compartilhada            | ⏳     | 04 e 05. Aprovar organização do código, contratos versionados, erros e compatibilidade. Validar uma leitura autenticada e a recusa de acesso cruzado.                                    |
| M02   | Fundação React Native e Expo               | ⏳     | M01. Confirmar a stack e gerar o primeiro build Android com navegação, ambientes e testes básicos.                                                                                       |
| M03   | Design System Mobile                       | ⏳     | M02 e 02. Adaptar tokens, tipografia, temas, ocultação, alvos de toque e acessibilidade nativa.                                                                                          |
| M04   | Autenticação e sincronização               | ⏳     | M01 a M03 e 05. Testar login, recuperação, revogação, troca de conta e atualização entre dispositivos.                                                                                   |
| M05   | Dashboard Mobile                           | ⏳     | M04, 03, 04-C e consultas autorizadas de contas da 06. Conferir saldos, movimentos e resumo mensal com o motor web.                                                                      |
| M06   | Operações financeiras                      | ⏳     | M05 e escritas da 06. Entregar receitas, despesas e transferências do MVP com idempotência e testes de concorrência.                                                                     |
| M07   | Recursos nativos, notificações e biometria | ⏳     | M04 e contratos de vencimentos disponíveis. Avaliar permissões e exposição em tela bloqueada. Pode seguir em paralelo a M05 e M06 ou ficar para depois do MVP.                           |
| M08   | Testes e beta fechado                      | ⏳     | M06 e recursos de M07 selecionados. Verificar em aparelhos reais acessibilidade, falhas de rede, compatibilidade com clientes antigos, privacidade e controles da 13 aplicáveis ao beta. |
| M09   | Publicação na Google Play Store            | ⏳     | M08 aprovado, segurança da 13 e backend em produção da 14. Revisar assinatura, políticas, dados declarados, exclusão de conta, monitoramento e plano de reversão antes do lançamento.    |

**Depois do [MVP](PRODUCT.md#aurum-mobile)** — liberar cada ampliação quando a regra e o contrato correspondentes estiverem validados no servidor. Cartões, faturas e parcelas dependem da 07, recorrências da 08, orçamentos da 09, metas da 10, relatórios da 11 e investimentos da 12. A gestão de compromissos exige operações próprias além da consulta da 04-C. A publicação Android não exige uma versão iOS.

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
