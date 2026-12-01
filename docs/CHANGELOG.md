# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e o projeto adota o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

Fase 3 — Dashboard financeiro, em andamento. A versão continua 0.2.0 até a fase inteira terminar.

### Etapa 03-B — Interface e filtros

**Adicionado**

- `/dashboard` com a visão geral do mês, montada só a partir do `DashboardData` (ADR-014):
  - cabeçalho com o selo "Dados demonstrativos", a data de referência, a situação do mês e o filtro de período (Select + mês anterior e próximo);
  - quatro indicadores (saldo consolidado, receitas e despesas realizadas e próxima fatura), com comparações só quando o motor as calculou e o previsto separado do realizado;
  - resultado do mês, fluxo dos seis meses em tabela e despesas por categoria em lista (as áreas que recebem os gráficos na etapa 03-C);
  - transações recentes, com link para `/transactions`, e próximos vencimentos, sem ações de pagamento;
  - contas (com instituição fictícia), cartões (fatura atual, vencimento, limite utilizado), metas e a seção "Posição financeira", com o patrimônio líquido simplificado e o aviso do que ele ainda não inclui.
- Período na URL (`?period=AAAA-MM`): histórico do navegador, recarregar e compartilhar funcionam. Um período inválido mostra o mês de referência com um aviso, sem redirecionar.
- Troca de mês em transição: o conteúdo atual fica esmaecido e `aria-busy` até o novo chegar, sem esqueleto e sem salto de layout. A primeira carga usa um esqueleto com a mesma grade.
- `src/lib/format.ts`: datas em pt-BR sem `Date` nem fuso (`formatMonthYear` "Novembro de 2026", `formatDate` "26/11/2026", `formatDayMonth` "05 dez", `formatMonthShort` "Nov/26", `formatShortDate` "26/10").
- `features/dashboard/lib/presentation.ts`: textos de interface derivados do DTO (comparações, situação dos vencimentos, tipos de lançamento e de conta, metas), sem valores monetários.
- Campo `institution` nas contas (nulo para dinheiro em espécie), com nomes claramente fictícios ("Banco Exemplo", "Cooperativa Exemplo").
- ADR-014 (interface do dashboard: período, carregamento, estados vazios e posição financeira).
- 24 testes unitários novos (424 no total) e `tests/browser/dashboard.spec.ts`, que compara a tela com o DTO calculado pelo próprio motor: período e URL, histórico, períodos inválidos, estados vazios e mês futuro, ocultação de valores (texto, atributos e árvore de acessibilidade), 360/768/1280/1920px nos dois temas, tokens de tema e teclado.

**Alterado**

- `SummaryCard` aceita `cents: null` com um `emptyText`, para não mostrar "R$ 0,00" quando não há valor realizado.
- Os testes genéricos de tema e de teclado passaram de `/dashboard` para `/settings`, uma página estável que não depende de dados. Nenhum teste foi removido.
- As capturas de revisão visual passam a incluir o dashboard (mês atual e mês futuro).

**Verificado**

- `npm run check` (typecheck, lint, format:check e 424 testes unitários) e `npm run build` aprovados. `/dashboard` é gerada como Partial Prerender.
- 84 testes de navegador aprovados: os 46 anteriores e 38 novos.

### Etapa 03-A — Motor financeiro e dados demonstrativos

**Adicionado**

- Módulo `src/features/dashboard/`, com a fronteira entre obtenção de dados, cálculo e apresentação (ADR-011):
  - modelo dos dados de origem (`FinanceDataset`) e DTO serializável para os componentes (`DashboardData`);
  - fronteira de obtenção `getDashboardData` (`server-only`, `React.cache`), o único ponto que a Fase 4 troca pelo banco;
  - regras puras de período, livro-razão (saldos, receitas, despesas, dívida dos cartões, patrimônio líquido), faturas e compromissos;
  - seletores dos indicadores, do fluxo de seis meses, das despesas por categoria, das transações recentes, dos próximos vencimentos e da posição de contas, cartões e metas.
- Cenário demonstrativo determinístico de dezembro/2025 a dezembro/2026, só com nomes fictícios. São 360 lançamentos e 90 compromissos, gerados por tabelas explícitas. A data de referência (26/11/2026) e o intervalo navegável ficam numa configuração exclusiva da demonstração (`demo/config.ts`).
- `src/lib/money.ts`: soma, adição e subtração em centavos com BigInt e `RangeError` fora do intervalo seguro, percentuais pelo método do maior resto e variação percentual.
- `src/lib/dates.ts`: datas de calendário e meses sem fuso, com aritmética só de inteiros (virada de mês e de ano, anos bissextos, dia 31 limitado ao fim do mês).
- ADR-011 (fronteira de dados e fonte demonstrativa), ADR-012 (critério temporal e regras de cálculo) e ADR-013 (regra provisória de faturas, a revisar na Fase 7).
- 288 testes unitários novos, entre eles as verificações cruzadas entre indicadores nos 13 meses da demonstração.

**Alterado**

- ROADMAP: a Fase 3 passa a descrever o escopo real (dashboard financeiro, sem autenticação simulada) e é dividida nas etapas 03-A a 03-D.
- `src/features/README.md`, `docs/ARCHITECTURE.md` e `CLAUDE.md`: estrutura da feature do dashboard e uso de `money.ts` e `dates.ts`.

**Verificado**

- `npm run check` (typecheck, lint, format:check e 400 testes unitários) e `npm run build` aprovados.
- 46 testes de navegador da Fase 2 aprovados, sem regressão.
- Mutações propositais nas regras (pagamento de fatura contado como despesa, ciclo de fatura incluindo o dia do fechamento) derrubam os testes. Os arquivos foram restaurados em seguida.

## [0.2.0] — 2026-11-26

Fase 2 — Design System concluída.

### Adicionado

- shadcn/ui (base Radix) com 14 componentes personalizados para os tokens do Aurum: Button, Card, Input, Label, Select, Dialog, Dropdown Menu, Tooltip, Badge, Table, Separator, Skeleton, Sheet e Tabs (ADR-006).
- Sistema de temas Claro, Escuro (padrão) e Automático, com persistência, sincronização entre abas, cor da barra do navegador coerente e sem flash nem erro de hidratação, via script inline no `<head>` (ADR-007).
- Preferências de interface (tema, sidebar recolhida, ocultação de valores) tolerantes a `localStorage` bloqueado ou corrompido (ADR-008).
- App Shell para as páginas internas (route group `(app)`): sidebar retrátil no desktop, menu mobile acessível, header, trilha de navegação, página ativa destacada e link para pular a navegação (ADR-009).
- Páginas internas em desenvolvimento: Visão geral, Transações, Contas bancárias, Cartões de crédito, Planejamento, A receber, Metas e wishlist, Investimentos e Relatórios, sem dados simulados.
- Página de Configurações com tema e ocultação de valores.
- Componentes financeiros: `Money`, `FlowIndicator`, `SummaryCard`, `ProgressBar` e `ValuesVisibilityToggle`, com ocultação de valores compartilhada (privacidade visual, não segurança).
- Estados reutilizáveis: vazio, carregando, erro e "em desenvolvimento"; `error.tsx` para as páginas internas.
- Página `/design-system` (apenas em desenvolvimento; 404 em produção) com tipografia, cores, botões, formulários, tabelas, modais, estados, componentes financeiros e prévia dos temas.
- Tokens `highlight`, `success-foreground`, `danger-foreground` e `overlay`, e aliases `card`, `popover`, `secondary` e `destructive` para o shadcn/ui.
- `formatCurrencyPartsFromCents`, `formatPercent`, `assertCents` e `calculateProgress` (aritmética com BigInt, exata até `Number.MAX_SAFE_INTEGER`).
- Vitest (testes de funções puras) e Playwright (validação de navegador), com os scripts `test`, `test:watch` e `test:browser` (ADR-010).
- Ícones com Lucide.
- Botões de acesso na landing page: "Acessar Aurum" no cabeçalho e "Acessar plataforma" abaixo da descrição, ambos com `Button` + `next/link` para `/dashboard`.
- Testes de navegador da navegação landing → dashboard → landing (`tests/browser/landing.spec.ts`), com a sidebar expandida, recolhida e no menu mobile, e pelo teclado.
- Capturas da landing page (360 e 1280 px, dois temas) em `tests/browser/screenshots.spec.ts`.

### Alterado

- `--input` mais forte nos dois temas: o contorno dos campos tinha 1,4:1–1,5:1 e agora tem >= 3:1 (WCAG 1.4.11).
- `formatCurrencyFromCents` usa o sinal de menos tipográfico (U+2212) e aceita `signDisplay`; a conversão para reais deixou de usar divisão em ponto flutuante.
- `viewport.themeColor` passou a ter uma única cor, ajustada ao tema aplicado.
- `Logo` aceita `wordmarkClassName` e exporta `HOME_LINK_LABEL`, o rótulo acessível dos links do logotipo.
- O logotipo do App Shell (sidebar expandida ou recolhida, menu mobile e header mobile) leva à landing page (`/`), não mais a `/dashboard`. A trilha de navegação continua começando em `/dashboard`, e a indicação da página ativa não mudou.
- No menu mobile, o título do diálogo ("Menu de navegação") passou a ser só para leitores de tela, separado do link do logotipo.
- Landing page: o selo "Em construção" fica oculto abaixo de 640 px, para o botão do cabeçalho caber a partir de 360 px.
- `npm run check` agora também roda os testes unitários.
- README: URL de clone corrigida para `JsURN/Aurum-Finances`.
- CLAUDE.md: stack, comandos e a observação sobre sincronização de pastas atualizados.

### Verificado

- `npm run check` (typecheck, lint, format:check e 112 testes unitários) e `npm run build` aprovados.
- 46 testes de navegador aprovados no Chromium: 360, 768, 1280 e 1920 px nos dois temas, sem scroll horizontal e sem erros de console ou de hidratação.
- A landing page mudou de forma intencional (botões de acesso); as capturas desta versão são a nova referência visual.
- `npm audit`: 0 vulnerabilidades.

## [0.1.0] — 2026-11-25

Fase 1 — Fundação do projeto concluída.

### Adicionado

- Projeto Next.js 16.4 (App Router, Turbopack) com React 19.3 e TypeScript 6.0 em modo strict (incluindo `noUncheckedIndexedAccess`).
- Tailwind CSS 4.3 com configuração em CSS e tokens semânticos para os temas escuro (padrão) e claro.
- ESLint 9 (`next/core-web-vitals` + `next/typescript` + `eslint-config-prettier`) e Prettier 3 com `prettier-plugin-tailwindcss`.
- Scripts `dev`, `build`, `start`, `lint`, `lint:fix`, `typecheck`, `format`, `format:check` e `check`.
- Estrutura orientada a funcionalidades (`src/app`, `src/features`, `src/components`, `src/lib`, `src/config`).
- Página inicial temporária com a identidade visual, página 404 em pt-BR e ícone da marca.
- Utilitário `formatCurrencyFromCents` para formatar valores em centavos inteiros.
- Documentação: `CLAUDE.md`, `AGENTS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` (ADR-001 a 005), `docs/DESIGN_SYSTEM.md`, `docs/ROADMAP.md`, este changelog.
- `.env.example`, `.gitattributes`, `.editorconfig`, `.nvmrc`, `.prettierrc.json`, `.prettierignore`.

### Alterado

- `README.md` reescrito com a visão geral, a stack, o setup e os scripts.
- `.gitignore` ampliado com entradas de Next.js, Playwright, Prisma, chaves e sistema operacional.

### Verificado

- Build de produção, lint, typecheck e format:check aprovados.
- Responsividade validada em 360px, 768px e 1280px (sem scroll horizontal), nos temas escuro e claro.
- Foco visível por teclado e contraste WCAG AA dos tokens de texto.
- Revisão dos arquivos versionados: nenhuma credencial ou dado sensível.
