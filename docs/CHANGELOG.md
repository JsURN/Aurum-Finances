# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e o projeto adota o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Etapa 04-B.3.1 — Correção de segurança do mysql2

**Segurança**

- Atualizado `mysql2` de 3.24.4 para 3.27.0 exclusivamente sob `prisma@7.10.1`. Removida a dependência transitiva `named-placeholders`. O [ADR-022](ARCHITECTURE.md#adr-022--correção-transitiva-do-mysql2-no-prisma-studio) registra os dez avisos, a validação do executor do Studio e o critério de remoção do override. As duas auditorias retornaram zero vulnerabilidades em 23/12/2026.

### Etapa 04-B.3 — Segurança das migrations

**Adicionado**

- [Provisionamento de testes](DATABASE.md#segurança-das-migrations-na-04-b3) com três bancos lógicos, credenciais por finalidade e validação de serviço, privilégios e capacidade.
- Prova de leitura da CLI isolada do fluxo offline, 12 testes unitários e oito operacionais. O [ADR-021](ARCHITECTURE.md#adr-021--isolamento-das-migrations-e-prova-de-leitura) registra o limite da verificação.

**Segurança**

- As auditorias de 23/12/2026 apontam [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9) na dependência transitiva `mysql2@3.24.4`. A pendência identificada na 04-B.3 foi corrigida na 04-B.3.1.

### Etapa 04-B.2 — Schema financeiro do Prisma

**Adicionado**

- [Sete modelos e três enums](../prisma/schema.prisma) com UUIDv7, chaves compostas por proprietário, fluxo de categoria, quitação individual opcional e relações restritivas.
- [Testes estruturais](../tests/unit/db/prisma-schema.test.ts) e [testes de tipos do Client](../tests/unit/db/prisma-client.types.ts) para seletores, relações, leitura e escrita.

**Verificado**

- O Prisma 7.10.1 validou o schema e gerou o Client sem credenciais ou servidor. O seletor único de quitação exige o ID do lançamento preenchido. [Collation, checks e integridade no MySQL](DATABASE.md#validações-pendentes-da-04-b) aguardam a migration e os ensaios posteriores.
- `npm run check` com 499 testes unitários, build de produção e 160 testes de navegador aprovados. As duas auditorias do npm reportaram zero vulnerabilidades. As suítes de integração e operação com MySQL ficaram fora desta etapa.

### Etapa 04-B.1 — Contratos e decisões de modelagem financeira

**Adicionado**

- [ADR-020](ARCHITECTURE.md#adr-020--contratos-e-decisões-de-modelagem-financeira) com sete entidades, chaves por proprietário, cinco formas de movimentação, limites de centavos e datas e quitação individual provisória.
- [Critérios de validação no Prisma e no MySQL](DATABASE.md#validações-pendentes-da-04-b) para unicidade, checks, FKs restritivas, concorrência, isolamento e capacidade.

**Alterado**

- [Planejamento da 04-B](planning/04-B-DATABASE-MODELING.md) e [roadmap](ROADMAP.md#fase-4--banco-de-dados) passam a distinguir contratos aprovados de implementação pendente. A 04-A.7 consta como concluída. A entrega é exclusivamente documental.

### Etapa 04-A.7 — Evolução estratégica e preparação multiplataforma

**Adicionado**

- [ADR-019](ARCHITECTURE.md#adr-019--evolução-do-aurum-para-uma-plataforma-multiplataforma) sobre backend compartilhado, identidade única, segurança e impacto na modelagem da 04-B.
- [Trilha complementar M01 a M09](ROADMAP.md#expansão-mobile) e proposta de [MVP Android](PRODUCT.md#aurum-mobile), com publicação futura na Google Play Store.

**Alterado**

- Visão de produto e planejamento da Fase 05 para avaliar autenticação web e nativa em conjunto. A etapa é exclusivamente documental. A versão, o banco, o dashboard e as dependências permanecem inalterados.

### Etapa 04-A — Infraestrutura local de persistência

**Adicionado**

- MySQL Community 8.4.13.1 LTS em dois serviços locais isolados. Desenvolvimento usa volume persistente e testes usam tmpfs descartável. O [guia de operação](DATABASE.md) descreve as credenciais locais, os comandos e as verificações.
- Prisma ORM 7.10.1 com geração sem banco, fábrica de conexões restrita ao servidor e reutilização do cliente em desenvolvimento. O schema ainda não tem modelos. O dashboard continua demonstrativo.

**Alterado**

- Node.js padronizado em 24.x. O [ADR-018](ARCHITECTURE.md#adr-018--infraestrutura-mysql-local-e-isolamento-das-conexões) registra os overrides restritos de segurança para `mariadb@3.5.6` e `effect@3.22.6`.

**Verificado**

- Aos 469 testes unitários e 160 de navegador somam-se 25 unitários, 4 de integração e 6 verificações operacionais. A reinicialização confirmou a retenção do diretório de desenvolvimento e o descarte do diretório de testes. A persistência de registros financeiros será verificada em etapa posterior.

### Etapa 04-0 — Transição do Claude Code para o OpenAI Codex

**Alterado**

- Instruções permanentes de desenvolvimento consolidadas no `AGENTS.md`, com o bloco gerenciado pelo Next.js e o `CLAUDE.md` preservados. A transição manteve a arquitetura e as regras de cálculo financeiro.

**Corrigido**

- Vulnerabilidade de baixa severidade [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) no `minimatch`, dependência transitiva de desenvolvimento do `@typescript-eslint/typescript-estree`. Atualização pontual de 11.0.9 para 11.0.13 no lockfile, sem alteração no `package.json`.

**Verificado**

- Após a correção, a validação da v0.3.0 no Ubuntu 24.04 LTS confirmou a aprovação do `npm run check`, do build de produção e dos 629 testes (469 unitários e 160 de navegador).
- `npm audit` e `npm audit --omit=dev` reportaram zero vulnerabilidades.

## [0.3.0] — 2026-12-01

Fase 3 — Dashboard financeiro concluída: `/dashboard` com motor financeiro demonstrativo, filtros de período, gráficos interativos, alertas de vencimento e privacidade visual. Ainda sem banco de dados, login ou CRUD (Fases 4 a 6).

### Etapa 03-D — Finalização e versão 0.3.0

**Corrigido**

- Seletor de período em 360px: o nome do mês ("Novembro de 2026") era cortado. O indicador de carregamento passou para a linha do rótulo "Período", e o Select ganhou 28px (de 170 para 198px), sem abreviar nem aumentar o cabeçalho (ADR-017). Teste de regressão com todos os meses em 360 e 390px.
- Foco encoberto pelo cabeçalho fixo (WCAG 2.2, 2.4.11): voltando com Shift+Tab em 1280px, botões da legenda da rosca ficavam inteiros embaixo do cabeçalho. Agora há `scroll-padding-top` no `<html>`, com teste de regressão em 1280 e 360px.
- Teste de teclado do `Select` (03-B) sincronizado com o foco da opção, por uma condição de corrida que aparecia sob carga (feito na revisão da 03-C).

**Adicionado**

- Projetos `firefox` (Firefox 159.0) e `webkit` (WebKit 27.2) no Playwright, com os cenários representativos de `tests/browser/cross-browser.spec.ts`. A suíte completa continua no Chromium.
- ADR-017 (finalização da Fase 3: compatibilidade, acessibilidade, desempenho e instalação).

**Alterado**

- Versão 0.3.0 (`package.json` e `package-lock.json`).
- Tipagem: casts trocados por type guards nos callbacks do Recharts. `DashboardEdgeCasesView` deixou de ser `async` sem necessidade.
- Documentação revisada para a v0.3.0: README, CLAUDE.md, PRODUCT, ARCHITECTURE, DESIGN_SYSTEM, ROADMAP e o README das features. A ocultação de valores está reforçada como privacidade visual, não segurança.

**Verificado**

- Revisão arquitetural: sem dependências circulares (grafo de importações de 117 arquivos analisado com o TypeScript do projeto), sem código morto, sem números financeiros fixos nem cálculos nos componentes, `"use client"` só nos 6 componentes interativos, `app/` usando só a API pública da feature e regras sem importar `demo/`.
- Instalação limpa numa cópia isolada do projeto: `npm ci` com os scripts de instalação, lockfile inalterado, e `npm run build` e `npm run check` a partir dela. Nenhuma dependência importada sem declaração, exceto `server-only`, que o Next 16 fornece (instalação opcional segundo a documentação dele).
- Acessibilidade (WCAG 2.2 AA como referência): axe-core 4.14.1 com 0 violações em 8 cenários (meses atual, futuro e passado, dois temas, valores ocultos, tabela e lista expandidas, 360px e landing). Contraste de texto em SVG e sobre o gráfico medido pelos testes de navegador. Isso não equivale a uma auditoria manual completa.
- Desempenho em build de produção local (Windows 11, Chromium do Playwright, `next start`, sem limitação de rede ou CPU, mediana de 5 carregamentos frios do `/dashboard` em 1280×800): FCP e LCP de 144 ms, CLS 0 no carregamento e 0 na troca de período, gráficos visíveis em ~295 ms, troca de período em ~140 ms, 16 arquivos JavaScript (345 KB transferidos, 1,12 MB descompactados) e nenhum erro ou aviso no console. O Recharts com d3 é o maior chunk (423 KB brutos, 122 KB gzip). Ocultar valores e trocar o tema não renderizam os gráficos de novo (só CSS).
- Segurança: `npm audit` e `npm audit --omit=dev` sem vulnerabilidades, `cross-spawn` 7.1.2, Recharts 3.10.1 e react-is 19.3.0 mantidos. `/design-system` e `/design-system/dashboard-states` respondem 404 em produção. Risco residual do ADR-016 reverificado (não há Next estável mais novo).
- `npm run check` (469 testes unitários) e `npm run build` aprovados. 160 testes de navegador aprovados em duas rodadas completas seguidas: 142 no Chromium (os 138 anteriores e 4 novos) e 18 no Firefox e no WebKit.

### Etapa 03-C — Gráficos e refinamento do dashboard

**Adicionado**

- Dependências: `recharts` 3.10.1 e `react-is` 19.3.0, em versão exata (ADR-003). `npm audit`: 0 vulnerabilidades.
- Gráfico de barras do fluxo financeiro (receitas e despesas dos seis meses), com mês selecionado em destaque, mês parcial identificado ("até 26/11"), meses sem histórico e futuros sem barras e com rótulo próprio, textura nas despesas, legenda, tooltip em pt-BR e navegação pelo teclado.
- Gráfico de rosca das despesas por categoria, com o total no centro, legenda interativa (mouse, foco, Enter para fixar, Esc para desfazer), tooltip, categoria única e estado vazio.
- "Ver dados em tabela": alterna o gráfico de fluxo com a tabela da 03-B. Abaixo de 640px a tabela vira uma lista empilhada, sem rolagem horizontal.
- Faixa de atenção financeira logo abaixo do período, antes dos indicadores: compromissos vencidos, recebimentos atrasados, vencimentos nos próximos 7 dias ou "Nenhuma pendência", com a data de avaliação explícita (retrato do último dia nos meses passados, "hoje" nos futuros) e link para os vencimentos.
- `attention` no `DashboardData` e o seletor `selectAttention`, que resume a lista de vencimentos pelos status já calculados pelo motor.
- Próximos vencimentos com os 5 primeiros visíveis e "Ver mais N vencimentos" / "Mostrar menos" (`aria-expanded`, foco no primeiro item revelado, recolhe ao trocar de período).
- Tokens `--chart-1` a `--chart-6`, `--chart-income` e `--chart-expense` nos dois temas, validados para daltonismo e contraste.
- `formatCompactCurrencyFromCents` ("R$ 5 mil") para eixos de gráfico.
- ADR-015 (gráficos, faixa de atenção e refinamento do dashboard) e ADR-016 (correção de segurança do `cross-spawn`).
- Página interna `/design-system/dashboard-states` (só em `next dev`) com fixtures isoladas de estados-limite (`demo/edge-cases.ts`): mês sem despesas, categoria única e nenhum compromisso.
- Testes: 45 unitários novos (469 no total), incluindo `.test.tsx` com renderização estática, e `tests/browser/dashboard-charts.spec.ts` (gráficos x DTO, meses parciais, futuros e sem histórico, rosca, tooltips, alternativas textuais, faixa de atenção, vencimentos, ocultação em SVG e tooltips, persistência, contraste medido nos dois temas, teclado, `prefers-reduced-motion` e as cinco larguras), mais `tests/browser/dashboard-states.spec.ts` (estados-limite no navegador) e uma jornada completa com valores ocultos (recarregar, trocar período, tooltips, teclado e tema).

**Alterado**

- Hierarquia do dashboard: faixa de atenção → indicadores → gráficos → resultado do mês (agora uma faixa horizontal) → transações e vencimentos → posição. Colunas sem altura forçada e posição em duas pilhas independentes no desktop. No desktop, a página ficou cerca de 400px mais curta mesmo com os gráficos.
- Barra de período numa linha só, cabeçalho mais próximo, espaçamentos verticais e internos menores (seções, indicadores, contas e cartões).
- Legibilidade: datas, descrições, nomes de contas, situação dos vencimentos e explicações dos indicadores em 14px. Nomes longos quebram linha em vez de serem cortados e os valores ficam alinhados à direita.
- Larguras validadas nos testes de navegador: 360, 390, 768, 1280 e 1920px.
- Testes da 03-B ajustados ao novo comportamento: ordem dos títulos (nova faixa), lista de vencimentos recolhida, tabela do fluxo atrás do botão e lista empilhada em 360px. O teste do `Select` pelo teclado passou a esperar o foco na opção antes de usar as setas (havia uma condição de corrida que aparecia sob carga). Nenhum teste foi removido.
- As capturas de revisão incluem a primeira tela, um mês passado e os valores ocultos.

**Segurança**

- `cross-spawn` 7.0.6 → **7.1.2** (dependência de desenvolvimento, via ESLint), corrigindo GHSA-ghv9-86vm-4v8m (CVE-2026-137199), GHSA-m6qr-m48x-3xhh (CVE-2026-137198) e GHSA-w3gc-668g-rf8f (CVE-2026-137197). Atualização pontual do lockfile, sem `overrides` e sem mudar o `package.json` (ADR-016). Risco residual documentado: a cópia compilada dentro do `next@16.4.6`, usada só pela linha de comando do Next.

**Corrigido**

- Em 768px, com o texto mais longo do mês futuro, o filtro de período encolhia e o indicador de carregamento saía 11px da tela (encontrado pelo teste de responsividade).

**Verificado**

- `npm run check` (typecheck, lint, format:check e 469 testes unitários) e `npm run build` aprovados.
- 138 testes de navegador aprovados (duas rodadas completas seguidas): os 84 anteriores (alguns ajustados) e 54 novos.
- `npm audit` e `npm audit --omit=dev`: 0 vulnerabilidades. `npm ci` reproduz a instalação a partir do lockfile.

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
