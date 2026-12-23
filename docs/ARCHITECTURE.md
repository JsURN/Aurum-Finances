# Arquitetura — Aurum Finances

## Visão geral

O Aurum Web é um monólito modular em **Next.js (App Router)**. Server Components consultam os dados no servidor, onde a maior parte da interface é renderizada. As mutações por Server Actions estão planejadas.

```
Navegador ──► Next.js (App Router)
               ├─ Server Components  → leitura (queries)
               ├─ Server Actions     → mutações (Zod + userId da sessão)
               └─ Prisma ORM ──► MySQL          (Fase 4)
               Identidade → sessão / userId     (Fase 5)
```

O diagrama representa a web e inclui as fases futuras. Na 04-A, apenas as verificações locais usam MySQL. A fonte do dashboard continua sendo o cenário demonstrativo (ADR-011 e ADR-018). O [ADR-019](#adr-019--evolução-do-aurum-para-uma-plataforma-multiplataforma) descreve a evolução planejada e a avaliação de Auth.js na Fase 05.

## Estrutura de diretórios

```
src/
├─ app/                  rotas, layouts, metadata e estilos globais (composição apenas)
│  ├─ page.tsx           landing page (rota `/`)
│  └─ (app)/             páginas internas com o App Shell (/dashboard, /settings…)
│     └─ design-system/  vitrine do Design System (só em desenvolvimento)
├─ features/             módulos de domínio (ver src/features/README.md)
│  └─ dashboard/         motor financeiro e dados demonstrativos do dashboard (Fase 3, ADR-011)
├─ components/
│  ├─ ui/                primitivos de UI (shadcn/ui + Radix, personalizados)
│  ├─ brand/             logo e elementos de marca
│  ├─ layout/            App Shell: sidebar, menu mobile, header, trilha, PageHeader
│  ├─ finance/           Money, FlowIndicator, SummaryCard, ProgressBar, ocultação de valores
│  ├─ feedback/          estados vazio, carregando, erro e "em desenvolvimento"
│  └─ preferences/       script do <head>, sincronização, hooks e controles de tema
├─ lib/                  utilitários transversais (formatação, dinheiro, datas, progresso, preferências)
└─ config/               configuração estática (site, navegação, preferências)
tests/
├─ unit/                 Vitest (funções puras, ambiente Node; dashboard/ para o motor financeiro)
├─ integration/          Vitest, banco de testes
├─ operations/           verificações locais explícitas de desenvolvimento e isolamento
└─ browser/              Playwright (validação de navegador)
docs/                    documentação do produto e da engenharia
```

### Regras de dependência

```
app  ──►  features  ──►  components · lib · config
```

- `app` não contém regra de negócio: compõe as features.
- Uma feature só expõe o que está no seu `index.ts`. Importar `features/x/lib/...` de dentro de `features/y` é proibido.
- `components` e `lib` não importam de `features`.

## Decisões arquiteturais (ADRs)

### ADR-001 — Arquitetura orientada a funcionalidades

- **Status:** aceito (Fase 1)
- **Contexto:** o produto tem muitos domínios (contas, cartões, metas…), e uma organização por tipo técnico (`components/`, `services/` globais) se espalha rápido demais.
- **Decisão:** agrupar o código por domínio em `src/features/<domínio>`, deixando o compartilhamento real em `components/` e `lib/`. Pastas de features são criadas só quando a feature é implementada.
- **Consequências:** é fácil localizar e remover uma funcionalidade inteira, as fronteiras entre domínios ficam explícitas, e mantê-las exige disciplina de importação.

### ADR-002 — Dinheiro em centavos inteiros

- **Status:** aceito (Fase 1, implementação na Fase 4)
- **Contexto:** ponto flutuante (`0.1 + 0.2 !== 0.3`) é inaceitável para valores financeiros. O `Decimal` do Prisma vira objeto no JS e é fácil convertê-lo por engano para `number`.
- **Decisão:** guardar todos os valores monetários como **inteiros em centavos** (colunas `amountCents`; `Int` ou `BigInt` conforme a faixa esperada) e fazer a aritmética só com inteiros. A conversão para exibição acontece apenas na borda, via `formatCurrencyFromCents` (`src/lib/format.ts`), que rejeita valores não inteiros.
- **Consequências:** somas exatas e serialização simples. Divisões (parcelas) exigem uma regra explícita de distribuição do resto (ex.: a diferença em centavos vai para a primeira parcela), que será definida na Fase 7.

### ADR-003 — Versões fixadas e incompatibilidades conhecidas

- **Status:** aceito (Fase 1)
- **Contexto:** em 2026-11, algumas tags `latest` do npm eram incompatíveis entre si ou estavam em pré-release.
- **Decisão:**
  - **TypeScript 6.0.x** (não 7.x): o `typescript-eslint`, usado pelo `eslint-config-next`, exige `typescript <6.1`.
  - **ESLint 9.x** (não 10): o `eslint-plugin-react` aceita até `^9.7`. O npm marca o 9.x como deprecated, mas ele é o único compatível hoje. Reavaliar quando o `eslint-config-next` suportar o 10.
  - **Prisma:** a tag `latest` aponta para `8.0.0-rc`. Na Fase 4, usar a última estável 7.x com versão exata.
  - **Auth.js:** a v5 continua em beta. A decisão (v5 beta fixada ou alternativa) será tomada em ADR na Fase 5.
  - **Recharts 3.10.1 e react-is 19.3.0** (Fase 3, etapa 03-C), em versão exata. A `latest` do Recharts já era 3.11.3, mas a 3.10.1 foi a versão aprovada: os peers aceitam React 19, o `react-is` acompanha o React instalado (19.3.0) e o `npm audit` não aponta vulnerabilidades. A troca para 3.11 fica para um PR próprio.
  - **cross-spawn 7.1.2** (correção de segurança, etapa 03-C). Ver ADR-016.
  - Next, React e Tailwind fixados em versão exata. Ferramentas de desenvolvimento com `^` dentro da major compatível.
- **Consequências:** builds reproduzíveis. Atualizações de major são feitas de propósito, em PR próprio.

### ADR-004 — Tokens semânticos e tema

- **Status:** aceito (Fase 1)
- **Decisão:** as cores são definidas como CSS variables semânticas (`--background`, `--surface`, `--primary`, `--accent`, `--gold`…) em `src/app/globals.css` e expostas ao Tailwind v4 via `@theme inline`. O tema escuro (padrão) é ativado pela classe `.dark` no `<html>`, e o claro fica em `:root`. Os nomes seguem a convenção do shadcn/ui para facilitar a Fase 2.
- **Consequências:** trocar de tema não exige mudar componentes. Componentes com hex hard-coded são considerados bug.

### ADR-005 — Template oficial do Next.js 16.4

- **Status:** aceito (Fase 1)
- **Decisão:** seguir a configuração gerada pelo `create-next-app@16.4.6`: Tailwind via loader `@tailwindcss/turbopack` (sem PostCSS), `cacheComponents` e `partialPrefetching` ligados (serão o padrão na próxima major). O `AGENTS.md` com o bloco gerenciado pelo Next fica versionado.
- **Consequências:** com Cache Components, o acesso a dados dinâmicos em Server Components precisa de `<Suspense>` ou `"use cache"` explícitos, o que deve ser levado em conta nas fases de dados (4+).

### ADR-006 — shadcn/ui sobre Radix, com tokens do Aurum

- **Status:** aceito (Fase 2)
- **Contexto:** a Fase 2 precisa de primitivos acessíveis (modal, menu, select, abas) sem reinventar gerenciamento de foco e teclado. O shadcn/ui copia o código dos componentes para o projeto, o que permite personalizá-los por completo.
- **Decisão:**
  - shadcn/ui com base **Radix** (pacote unificado `radix-ui@1.8.1`), e não Base UI: o Radix é mais maduro em Select e Dialog, e o `@base-ui/react` traz peer de `date-fns`.
  - O CLI roda via `npx shadcn@4.23.1` e **não** é dependência. O `components.json` foi escrito à mão (sem `shadcn init`, que reescreve o `globals.css`). Cada `add` passa por `--dry-run` e revisão do diff.
  - Os nomes que o shadcn espera (`card`, `popover`, `secondary`, `destructive`) são **aliases** dos tokens existentes. Hover e seleção usam o token novo `highlight`, porque `accent` no Aurum é o rosé de ênfase.
  - Textos internos em pt-BR, foco pelo anel global (`:focus-visible`), sem variantes `dark:` (os tokens resolvem o tema).
  - Componentes que o escopo não pede ficam de fora (Sidebar, Breadcrumb e Progress do shadcn): o App Shell e a `ProgressBar` são próprios e menores.
- **Consequências:** atualizar um componente pelo CLI exige reaplicar as personalizações (o diff mostra o que mudou). Na instalação, o CLI adicionou ao `package.json` um pacote npm de terceiros chamado `cn` e importou dele; isso foi revertido e substituído por `src/lib/utils.ts` (`clsx` + `tailwind-merge`). Revise sempre o `package.json` depois de um `shadcn add`.

### ADR-007 — Tema sem dependência, aplicado por script inline

- **Status:** aceito (Fase 2)
- **Contexto:** o tema precisa de três opções (Claro, Escuro, Automático), persistência, sincronização entre abas, cor da barra do navegador coerente e nenhum flash nem erro de hidratação. O `next-themes` resolve parte disso, mas dispara o aviso de `<script>` do React 19 e não cobre as outras preferências de interface.
- **Decisão:** seguir o guia oficial do Next 16.4 ("Preventing flash before hydration"):
  - Uma função autocontida (`applyPreferences`, em `src/lib/preferences-script.ts`) lê o `localStorage`, valida os valores e aplica classe e atributos no `<html>` e a `meta theme-color`.
  - Ela roda **como script inline no `<head>`** (serializada com `toString()`), antes da primeira pintura, e **no cliente** pelo `PreferencesSync`, quando algo muda nesta aba, em outra aba (evento `storage`) ou no sistema operacional, e após o remount do Strict Mode.
  - O React lê as preferências com `useSyncExternalStore`, com snapshot do servidor `null`. Assim, a hidratação nunca diverge. O que é visual (ícone de sol/lua, máscara de valores) é resolvido por CSS a partir dos atributos.
  - O HTML do servidor sai com o tema escuro (padrão). `suppressHydrationWarning` fica só no `<html>`.
  - `localStorage` bloqueado ou com valores corrompidos não quebra nada: vale o padrão, e as escolhas ficam em memória durante a sessão.
  - A `viewport.themeColor` passou a ter uma única cor (a do padrão), ajustada pelo script. Antes ela seguia só o tema do sistema, o que ficaria errado com a escolha manual.
- **Consequências:** nenhuma dependência nova e as rotas continuam estáticas (o tema não é lido no servidor, então não há `cookies()` no layout). A função do script não pode usar imports nem helpers; isso é coberto por teste que executa a string gerada.

### ADR-008 — Preferências de UI como atributos no `<html>` e ocultação de valores

- **Status:** aceito (Fase 2)
- **Contexto:** sidebar recolhida e ocultação de valores também precisam persistir sem flash. A ocultação precisa valer para todos os componentes financeiros, inclusive Server Components, sem expor valores a tecnologias assistivas.
- **Decisão:**
  - Tema, sidebar e ocultação usam o mesmo mecanismo (ADR-007), refletidos como classe `dark`, `data-sidebar` e `data-values` no `<html>`. Variantes do Tailwind (`sidebar-collapsed:`, `values-hidden:`) estilizam a partir deles.
  - `Money` renderiza o valor e a máscara, e o CSS exibe um ou outro. O valor oculto recebe `display: none`, o que o remove também da árvore de acessibilidade; leitores de tela anunciam só "Valor oculto". Valores nunca vão para `title`, `aria-label`, `aria-valuetext` nem tooltips.
  - Percentuais (ex.: da `ProgressBar`) não são considerados valores monetários e continuam visíveis.
  - **A ocultação é privacidade visual, não segurança.** Os valores continuam no HTML. Isso está dito na interface (Configurações) e na documentação.
- **Consequências:** `Money`, `SummaryCard` e `ProgressBar` seguem como Server Components. Esconder valores de verdade (não enviá-los ao cliente) seria outra funcionalidade, a ser avaliada junto com autenticação.

### ADR-009 — Route groups e App Shell

- **Status:** aceito (Fase 2)
- **Decisão:** as páginas internas ficam no route group `src/app/(app)/`, com layout próprio (`AppShell`), e a landing continua em `src/app/page.tsx`, sem o shell. Rotas em inglês (`/dashboard`, `/credit-cards`…), rótulos em pt-BR, definidos em `src/config/navigation.ts`. Módulos não implementados mostram `InDevelopment` com a fase do roadmap, sem dados simulados. A página `/design-system` chama `notFound()` fora de `NODE_ENV=development`. A landing leva a `/dashboard` pelos botões de acesso, e o logotipo do shell leva de volta a `/`.
- **Consequências:** na Fase 5, a proteção por sessão se aplica ao grupo `(app)` inteiro. Todas as rotas atuais são estáticas, então o `usePathname` da navegação resolve no prerender sem `<Suspense>`. Quando surgir uma rota com parâmetro dinâmico sem `generateStaticParams`, a navegação vai precisar de um `<Suspense>` (ver a documentação de `usePathname` com Cache Components). Ícones (funções) não podem ser passados de Server para Client Components; por isso a `NavList` (cliente) lê a configuração diretamente.

### ADR-010 — Vitest e Playwright

- **Status:** aceito (Fase 2)
- **Decisão:**
  - **Vitest 4.1** (`^4.1.12`), em ambiente Node, para funções puras (`tests/unit/`). O Vitest 5 exige Node >= 22.12, incompatível com o `engines` do projeto (>= 20.9).
  - **Playwright** (`@playwright/test`, só Chromium) para a validação de navegador, versionada em `tests/browser/`. A Fase 13 amplia isso para testes E2E completos.
  - A configuração do Vitest é `vitest.config.mts`: o projeto não usa `"type": "module"`, e um `.ts` com ESM era carregado como CommonJS.
  - `npm run check` passa a incluir `npm run test`. O `test:browser` fica fora do `check`, porque faz build e sobe servidores.
- **Consequências:** `test-results/` e `playwright-report/` ficam fora do Git, do Prettier e do ESLint. No Windows, rode o Vitest a partir de um caminho com a letra do drive em maiúscula (`C:\…`): com `c:\…`, o Vitest 4 carrega dois módulos do runner e falha com "Vitest failed to find the current suite".

### ADR-011 — Fronteira de dados do dashboard e fonte demonstrativa

- **Status:** aceito (Fase 3, etapa 03-A)
- **Contexto:** o dashboard da Fase 3 usa só dados fictícios, mas a Fase 4 traz o banco e a Fase 5, a sessão. Trocar a fonte não pode exigir reconstruir os componentes. Ao mesmo tempo, o escopo veta ORM, repositórios genéricos e abstrações antecipadas.
- **Decisão:**
  - O módulo `src/features/dashboard/` tem três camadas, numa direção só: **obtenção** (`queries/get-dashboard-data.ts`) → **cálculo** (`lib/` e `selectors/`, funções puras) → **DTO** (`DashboardData`, em `types/dashboard.ts`). Os componentes (etapa 03-B) só recebem o DTO, que tem apenas centavos inteiros, datas de calendário, nomes e status, e é serializável.
  - O contrato entre a fonte e o cálculo é o `FinanceDataset` (`types/finance.ts`): contas, cartões, categorias, lançamentos, compromissos, metas, a data de referência (`asOf`), o início do histórico e o intervalo navegável (`coverage`).
  - `getDashboardData` é o **único** ponto que sabe de onde os dados vêm. Ele usa `import "server-only"` e `React.cache` (guias "Data Access Layer" e "Reusing data with React.cache" do Next 16.4). Na Fase 4, ele passa a montar o `FinanceDataset` com o Prisma, filtrado pelo `userId` da sessão, e nada abaixo dele muda. Não há interface de repositório nem injeção de dependência: a troca é editar uma função.
  - **Dados demonstrativos isolados em `demo/`:**
    - `config.ts` é o único lugar com a data de referência fixa (26/11/2026) e o intervalo navegável da demo (dez/2025 a dez/2026);
    - `scenario.ts` traz as tabelas explícitas do cenário, sem aleatoriedade;
    - `build-demo-dataset.ts` é o gerador, uma função pura.
  - As regras de negócio não importam `demo/`: recebem a data e o intervalo pelo `FinanceDataset`. Os testes rodam as mesmas regras com outras datas e outros intervalos.
  - O intervalo navegável é uma propriedade da fonte de dados, não uma limitação da aplicação. As funções de período (`lib/period.ts`) aceitam qualquer intervalo.
  - O período vem da URL (`?period=AAAA-MM`). Ele é validado por uma função pura e estrita: valor ausente, inválido, repetido ou fora do intervalo cai no mês da data de referência, sem erro e sem redirecionamento. O Zod ainda não está instalado. Quando for (Fase 6), esta validação pode migrar para ele.
- **Consequências:**
  - O `index.ts` da feature exporta uma função `server-only`, então Client Components só podem importar tipos dele.
  - O Vitest não consegue importar o módulo da query (o `server-only` é resolvido pelo compilador do Next). Por isso a query é só uma composição, e a lógica dela (`resolveDashboardPeriod` + `buildDashboard`) é testada diretamente.
  - O DTO leva os valores ao cliente; a ocultação continua sendo só visual (ADR-008).
  - Com a data fixa, os status de vencimento da demo ficam congelados. Isso acaba na Fase 4, quando "hoje" vier do relógio e do fuso do usuário (America/Sao_Paulo).
  - Quando contas, transações e cartões ganharem features próprias (Fases 6 e 7), os tipos de `types/finance.ts` migram para elas.

### ADR-012 — Critério temporal e regras de cálculo do dashboard

- **Status:** aceito (Fase 3, etapa 03-A)
- **Contexto:** o dashboard precisa separar saldo, resultado do mês, patrimônio líquido e compromissos futuros, e também realizado de previsto, sem contar nada duas vezes. Além disso, cards, gráficos e listas precisam mostrar números coerentes entre si.
- **Decisão:**

| Conceito                      | Regra                                                                                                                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Datas                         | Datas de calendário `AAAA-MM-DD`, sem hora e sem fuso (`src/lib/dates.ts`, só aritmética inteira). O período é o mês do calendário                                                                                             |
| Data de corte                 | Mês passado → último dia. Mês atual → data de referência. Mês futuro → data de referência (nada realizado). Todas as seções usam a mesma data de corte                                                                         |
| Realizado                     | Lançamentos com data entre o início do mês (ou do histórico) e a data de corte                                                                                                                                                 |
| Receitas e despesas           | `income` e `expense`. A compra no cartão é despesa **na data da compra**, não no pagamento da fatura                                                                                                                           |
| Transferência                 | Entre contas próprias. Não é receita nem despesa e não muda o saldo consolidado                                                                                                                                                |
| Pagamento de fatura           | Transferência da conta para o cartão. Reduz o saldo da conta e a dívida do cartão, mas **não** é despesa                                                                                                                       |
| Saldo consolidado             | Soma dos saldos das contas no corte (valor acumulado). Os saldos iniciais valem para a véspera do histórico                                                                                                                    |
| Variação do saldo             | Saldo no corte − saldo no fim do mês anterior. Nula no mês futuro                                                                                                                                                              |
| Resultado do mês              | Receitas realizadas − despesas realizadas (fluxo, não saldo)                                                                                                                                                                   |
| Patrimônio líquido            | Saldos das contas − dívida dos cartões (faturas abertas e fechadas não pagas). Não inclui compromissos futuros nem investimentos (Fase 12)                                                                                     |
| Previsto do mês               | Compromissos que vencem no mês e continuam pendentes no corte. Um compromisso só é quitado quando o lançamento ligado a ele tem data até o corte. O previsto nunca entra no realizado                                          |
| Próximos vencimentos          | Compromissos pendentes e faturas com valor em aberto (inclusive a aberta, com o valor parcial), até o fim do mês ou até 30 dias depois do corte, o que vier depois. Vencidos entram sempre. Ordem: vencimento, maior valor, id |
| Status de vencimento          | Vencido (antes do corte), vence hoje, em breve (até 7 dias) e previsto                                                                                                                                                         |
| Próxima fatura                | A fatura com valor em aberto de vencimento mais próximo, entre todos os cartões. É a mesma que aparece na lista de vencimentos                                                                                                 |
| Comparação com o mês anterior | Mês atual: do dia 1 ao dia do corte, contra o mesmo intervalo do mês anterior (limitado ao fim dele). Mês passado: mês inteiro contra mês inteiro. Anterior zero → "sem base". Antes do histórico ou mês futuro → indisponível |
| Despesas por categoria        | Maior valor primeiro, depois o nome. Com mais de 6 categorias, as 5 maiores aparecem e o resto vira "Outros". Os percentuais usam o método do maior resto e somam 100                                                          |
| Fluxo financeiro              | Os 6 meses que terminam no selecionado, cada um com a própria data de corte. Meses antes do histórico têm status "sem histórico", nunca zero                                                                                   |
| Transações recentes           | As 6 mais recentes do mês até o corte (data decrescente, depois id), incluindo transferências e pagamentos de fatura como movimentos                                                                                           |
| Segurança numérica            | Valores de lançamento são inteiros > 0 (o sentido vem do tipo). Somas e percentuais usam BigInt (`src/lib/money.ts`). Um resultado fora de ±(2^53 − 1) lança `RangeError` em vez de mostrar um número errado                   |

- **Identidades cobertas por teste, em todos os meses da demo:**
  - variação do saldo = receitas − despesas pagas pela conta − pagamentos de fatura;
  - variação do patrimônio líquido = resultado do mês;
  - soma das contas = saldo consolidado;
  - patrimônio = saldo − limite utilizado dos cartões;
  - despesas do card = total da rosca = barra do mês no gráfico de fluxo;
  - a próxima fatura tem o mesmo valor no card, na lista e no cartão;
  - o previsto do mês está todo na lista de vencimentos.
- **Consequências:**
  - Um mês pode ter resultado positivo e saldo em queda (ex.: a fatura de uma compra grande feita no mês anterior). Por isso a interface precisa rotular saldo e resultado de forma distinta.
  - Previsões só cobrem compromissos agendados; gastos variáveis do mês futuro não são estimados.
  - O "Outros" de categorias pode mudar de composição entre meses.

### ADR-013 — Regra provisória de faturas de cartão (revisar na Fase 7)

- **Status:** **provisório** (Fase 3, etapa 03-A). Será substituído na Fase 7, junto com o módulo de cartões e o parcelamento.
- **Contexto:** o dashboard precisa da próxima fatura, do limite utilizado e do patrimônio líquido antes de existir o módulo de cartões.
- **Decisão (`src/features/dashboard/lib/invoices.ts`):**
  - As faturas **não são armazenadas**: são calculadas a partir das compras no cartão. Na demo, os pagamentos de fatura são gerados com exatamente o total calculado pelo mesmo código.
  - A fatura é identificada pelo mês de fechamento. Fechamento e vencimento usam o dia configurado no cartão, limitado ao fim do mês (fechamento no dia 31 → 28/02).
  - A fatura inclui as compras do fechamento anterior até a **véspera** do fechamento. A compra feita no dia do fechamento vai para a fatura seguinte.
  - O vencimento cai no mesmo mês do fechamento quando o dia de vencimento vem depois do dia de fechamento; senão, no mês seguinte.
  - Status numa data: **aberta** (antes do fechamento), **paga** (nada em aberto), **vencida** (depois do vencimento) ou **fechada** (aguardando pagamento).
  - O pagamento se liga à fatura pelo cartão e pelo vencimento (`invoiceDueDate`). Pagamento parcial deixa o restante em aberto. Pagamento a mais não vira crédito.
  - Fatura sem compras conta como paga depois de fechada. Os cartões começam o histórico sem saldo devedor.
- **A revisar na Fase 7:**
  - parcelamento e a distribuição do resto em centavos (ADR-002);
  - rotativo, juros e pagamento mínimo;
  - crédito por pagamento a mais e estornos;
  - fechamento e vencimento em dias não úteis;
  - "melhor dia de compra" variável por emissor;
  - faturas persistidas em vez de calculadas;
  - cartões adicionais e limite compartilhado;
  - saldo devedor existente ao cadastrar o cartão.

### ADR-014 — Interface do dashboard: período, carregamento, estados e posição financeira

- **Status:** aceito (Fase 3, etapa 03-B)
- **Contexto:** a interface precisa mostrar o DTO da etapa 03-A sem recalcular nada. Ela tem de trocar de mês pela URL sem saltos de layout, respeitar a ocultação de valores em todos os lugares e não confundir "não há dado" com "o valor é zero".
- **Decisão:**
  - **Rota síncrona com `<Suspense>`.** `app/(app)/dashboard/page.tsx` só compõe: o título vai para o shell estático e o `searchParams` é resolvido dentro do `<Suspense>` (`searchParams.then(...)`). É o padrão do Next 16.4 com Cache Components ("Optimizing the static shell"). A rota sai do build como Partial Prerender. `DashboardView` (Server Component) chama `getDashboardData` uma vez e distribui o DTO.
  - **Período na URL, sem redirecionamento.**
    - `/dashboard` sem parâmetro mostra o mês da data de referência.
    - Um parâmetro inválido, repetido ou fora do intervalo mostra o mesmo mês, com um aviso discreto ("O período indicado no endereço não está disponível"). O endereço não muda.
  - **Troca de mês em transição** (guia "Building interactive apps", passo 3).
    - `PeriodTransitionProvider` (Client Component) faz `router.push("/dashboard?period=…", { scroll: false })` dentro de `startTransition`, com `useOptimistic`.
    - O filtro mostra o novo mês na hora. O conteúdo atual fica na tela, esmaecido (`group-data-pending`) e com `aria-busy="true"`, e um `role="status"` anuncia "Carregando…".
    - O esqueleto só aparece na primeira carga e reproduz a mesma grade. Assim, a troca de mês não muda a posição de nada.
    - Cada troca é uma entrada no histórico: voltar e avançar, recarregar e compartilhar o endereço funcionam.
  - **Ordem da página:**
    - cabeçalho e período;
    - quatro indicadores;
    - análise do mês (resultado, fluxo de seis meses e despesas por categoria);
    - movimento (transações recentes e próximos vencimentos);
    - posição (contas, cartões, metas e posição financeira).
      Até a etapa 03-C, as áreas dos gráficos mostram uma tabela e uma lista com os dados reais. Elas continuam depois como alternativa textual aos gráficos.
  - **Patrimônio líquido não é um quinto indicador.**
    - Ele fica na seção secundária "Posição financeira": saldo consolidado das contas, dívida dos cartões e "Patrimônio líquido simplificado".
    - Um aviso diz que investimentos, empréstimos, financiamentos e outros bens e dívidas ainda não entram no cálculo.
  - **Realizado, previsto e ausência de dados:**
    - o valor em destaque dos cards é sempre o realizado, e o previsto aparece à parte, com rótulo;
    - num mês futuro não há realizado, então o card mostra "Nada realizado" (`SummaryCard` com `cents: null`), não "R$ 0,00";
    - um mês sem histórico aparece como "Sem histórico neste mês", e listas vazias explicam o motivo (mês futuro ou nenhum lançamento);
    - um saldo zero calculado continua sendo mostrado como "R$ 0,00".
  - **Textos fora dos componentes.**
    - Rótulos e frases derivados do DTO ficam em `features/dashboard/lib/presentation.ts`, em funções puras testadas no Vitest.
    - Nenhum desses textos contém valores monetários, então podem ir para `aria-label` sem furar a ocultação.
    - Os valores passam sempre pelo `Money` (ADR-008).
  - **Datas em pt-BR sem `Date`.** `format.ts` monta os textos a partir das strings `AAAA-MM-DD` com tabelas fixas, sem `Intl.DateTimeFormat` nem fuso. "2026-12-01" nunca vira "30/11" em outro fuso, e o servidor e o navegador produzem o mesmo texto.
  - **Instituição das contas.** O modelo ganhou `institution: string | null`, nula para dinheiro em espécie. A demonstração usa nomes claramente fictícios ("Banco Exemplo", "Cooperativa Exemplo").
- **Consequências:**
  - Os testes de navegador comparam a tela com o DTO calculado pelo próprio motor (`buildDashboard` sobre o cenário), não com números digitados à mão.
  - Os testes genéricos de tema e teclado passaram para `/settings`, que não depende de dados. O dashboard tem testes próprios de tema, responsividade, acessibilidade e ocultação.
  - A tabela do fluxo rola na horizontal dentro da própria região (focável e nomeada) em telas estreitas. A página nunca rola na horizontal. _(Substituído na 03-C pelo ADR-015: abaixo de 640px a tabela vira uma lista empilhada.)_

### ADR-015 — Gráficos, faixa de atenção e refinamento do dashboard

- **Status:** aceito (Fase 3, etapa 03-C)
- **Contexto:** a revisão da 03-B no navegador mostrou que o cabeçalho e os indicadores ocupavam quase toda a primeira tela, que um compromisso vencido só aparecia depois de várias rolagens, que a lista de vencimentos de novembro (11 itens) alongava demais a página, que cards vizinhos esticavam para a mesma altura (vazios grandes) e que vários textos auxiliares eram pequenos demais. Faltavam também os gráficos previstos.
- **Decisão:**
  - **Hierarquia da página:** cabeçalho e período → faixa de atenção → quatro indicadores → gráficos (fluxo e categorias) → resultado do mês → transações e vencimentos → posição (contas, cartões, metas e posição financeira).
    - A faixa de atenção vem **antes** dos indicadores (revisão da 03-C). Atrás deles ela ficava a cerca de duas telas do topo em 360px. Agora cabe inteira na primeira tela em 360×640, 360×780, 390×664, 390×844 e 1280×720 (verificado em teste). Ela é o primeiro item do conteúdo do período, então a ordem visual, a do DOM e a do teclado coincidem: o link "Ver vencimentos" é o primeiro foco depois do filtro de período.
    - O resultado do mês virou uma faixa horizontal (três números lado a lado no desktop), em vez de um card alto ao lado dos gráficos.
    - Colunas lado a lado usam `items-start`: nenhum card estica para acompanhar o vizinho. Na posição, duas pilhas independentes no desktop (contas + cartões, metas + posição). A ordem do DOM é a da leitura em qualquer largura: nada é reordenado só com CSS, para o teclado e o leitor de tela seguirem a mesma ordem que se vê.
    - Espaçamentos menores no dashboard (seções com `gap-4`/`py-4`, cabeçalho mais perto da barra de período, barra de período numa linha) sem mexer no App Shell nem no Card base.
  - **Faixa de atenção financeira** (`AttentionStrip`), uma linha compacta logo abaixo do período.
    - Dados: novo campo `attention` no `DashboardData`, produzido por `selectAttention` a partir da lista de vencimentos. Ele **não reclassifica nada**: conta e soma os itens pelos status que `dueStatusAt` já atribuiu (vencido; vence hoje ou em até 7 dias). Como os vencidos entram sempre na lista e a janela de 7 dias cabe no horizonte dela, nada fica de fora.
    - A situação é avaliada na data de corte. **Mês atual:** "Hoje, 26/11/2026". **Mês passado:** "Em 31/10/2026, último dia de Outubro de 2026", com o selo "Histórico": é um retrato daquele dia, não uma pendência atual. **Mês futuro:** "Hoje, 26/11/2026. Dezembro de 2026 ainda não começou": os vencidos mostrados são os de hoje, e os compromissos do mês futuro continuam como previstos nos vencimentos.
    - Ícone, texto e cor em cada linha. Sem pendências, uma linha "Nenhuma pendência". O link "Ver vencimentos" leva à seção (âncora `#proximos-vencimentos`), que recebe o foco.
  - **Vencimentos expansíveis.** A lista mostra os 5 primeiros na ordem do motor (os vencidos vêm antes, por terem a data mais antiga) e um botão "Ver mais N vencimentos" / "Mostrar menos" (`aria-expanded`, `aria-controls`). Ao expandir, o foco vai para o primeiro item revelado; ao recolher, fica no botão. Trocar de período recolhe a lista (`key` pelo período). A contagem total de vencidos continua na faixa de atenção, mesmo se passar de cinco.
  - **Gráficos com Recharts** (Client Components que recebem só o DTO):
    - **Fluxo:** barras agrupadas de receitas e despesas dos seis meses. Mês sem histórico e mês futuro não têm barras (valores nulos, não zero), e o eixo diz "sem dados" ou "futuro". O mês parcial leva "até 26/11" no eixo e "Mês parcial: realizado até 26/11/2026" no tooltip. O mês selecionado tem uma faixa de destaque (`highlight`) e o rótulo em negrito. Despesas têm textura de listras a 45° além da cor. Eixo em pt-BR compacto (`formatCompactCurrencyFromCents`: "R$ 5 mil"); o valor exato está no tooltip e na tabela. Teclado pela camada de acessibilidade do Recharts: o SVG é focável, com nome (`<title>`) e descrição sem valores, e as setas percorrem os meses.
    - **Categorias:** rosca com as fatias do DTO (até 6; o ângulo vem do valor, o percentual exibido é o do motor). O centro mostra o total de despesas ou, com uma categoria destacada, o percentual e o valor dela. A lista da 03-B virou a legenda interativa: cada item é um botão (passar o mouse ou focar destaca; Enter/clique fixa, com `aria-pressed`; Esc desfaz). O SVG fica fora da árvore de acessibilidade, porque a legenda já diz tudo. Categoria única: anel inteiro, sem vão, com aviso por extenso. Sem despesas: estado vazio, sem rosca.
    - **Cores:** tokens novos `--chart-1` a `--chart-6` e `--chart-income`/`--chart-expense`, com valores próprios em cada tema (ver DESIGN_SYSTEM.md). As cores da rosca seguem a ordem das fatias (maior primeiro), não a categoria: com no máximo 6 cores e um número variável de categorias, não há como fixar uma cor por categoria sem repetir cores. A legenda sempre dá o nome. **Melhoria futura** (fora desta fase): uma identidade visual consistente por categoria financeira (cor e ícone que acompanham a categoria em todo o produto), a ser desenhada com o cadastro de categorias da Fase 6.
    - **Animação** `isAnimationActive="auto"` (o Recharts desliga com `prefers-reduced-motion`), com 0,5–0,6 s.
  - **Alternativas textuais.** No fluxo, o botão "Ver dados em tabela" troca o gráfico pela tabela da 03-B (só um dos dois aparece, sem duplicar a informação). Abaixo de 640px a tabela vira uma lista empilhada, um mês por bloco, sem rolagem horizontal. Nas categorias, a legenda é a alternativa.
  - **Privacidade nos gráficos.** Mesmo mecanismo do `Money` (ADR-008): os rótulos do eixo renderizam o valor e a máscara (`•••••`) como `<text data-sensitive>`, e o CSS mostra um ou outro conforme `data-values` no `<html>`. Tooltips, centro da rosca, legenda, tabela e faixa usam o próprio `Money`. Por isso não há flash na hidratação, no recarregamento nem na troca de período, e o layout não salta ao alternar. Barras e fatias continuam visíveis (proporções, tendências e percentuais). Nenhum `title`, `<title>`, `<desc>`, `aria-*` ou `name` leva valores.
  - **Legibilidade.** Datas, descrições secundárias, nomes de contas, situação dos vencimentos e explicações dos indicadores passaram de `text-xs` (12px) para `text-sm` (14px). Selos, rótulos de eixo e notas curtas continuam em 12px. Nomes longos quebram linha (`break-words`) em vez de serem cortados, e os valores ficam numa coluna própria à direita (grade `1fr auto`).
- **Consequências:**
  - `DashboardData` ganhou `attention` (com testes unitários do seletor e da apresentação). Nenhuma regra do motor mudou.
  - O Vitest passou a aceitar `.test.tsx` para renderizar no servidor estados que o cenário demonstrativo não tem (faixa sem pendências, categoria única).
  - **Estados-limite no navegador:** `demo/edge-cases.ts` é um conjunto de fixtures isolado (mês sem despesas, categoria única, nenhum compromisso), separado do cenário demonstrativo e fora da fronteira de dados (`getDashboardData` não o usa). Ele é exibido só na página interna `/design-system/dashboard-states`, que existe apenas em `next dev` (404 em produção, verificado em teste), e testado em `tests/browser/dashboard-states.spec.ts` (projeto "development"). Para isso, `DashboardView` foi dividido: ele busca os dados e entrega a `DashboardContent`, que só renderiza. O `PeriodTransitionProvider` recebe o caminho base da rota.
  - As larguras validadas passaram a ser 360, 390, 768, 1280 e 1920px.
  - Os dois gráficos só aparecem depois da hidratação (precisam medir o contêiner). A altura do contêiner é fixa, então nada se move quando eles aparecem.

### ADR-016 — Correção de segurança do cross-spawn

- **Status:** aceito (Fase 3, revisão da etapa 03-C, 2026-12-01)
- **Contexto:** o `npm audit` passou a acusar o `cross-spawn` 7.0.6 (dependência de desenvolvimento, via `eslint@9.39.5`, que pede `^7.0.6`). Pelos avisos oficiais do pacote (publicados em 28/11/2026), o 7.0.6 é afetado por três falhas no Windows:
  - GHSA-ghv9-86vm-4v8m / CVE-2026-137199 (crítica): injeção de comando ao executar arquivos `.bat`/`.cmd`. Corrigida no 7.1.0.
  - GHSA-m6qr-m48x-3xhh / CVE-2026-137198 (moderada): injeção de argumentos por barras invertidas antes de aspas. Corrigida no 7.1.0.
  - GHSA-w3gc-668g-rf8f / CVE-2026-137197 (alta): injeção de comando quando o comando não é um nome ou caminho simples. Corrigida só no **7.1.1**. Na data da correção, o banco de avisos do npm ainda não a listava.
- **Decisão:**
  - Atualização pontual do lockfile para o **7.1.2** com `npm update cross-spawn`, dentro da faixa `^7.0.6` do ESLint. Sem `overrides`, sem `--force` e sem `--legacy-peer-deps`. O `package.json` não mudou.
  - O 7.1.2 não é afetado por nenhum aviso conhecido, mantém as mesmas dependências (`which`, `path-key`, `shebang-command`) e o mesmo `engines` (`node >= 8`), e não tem mudanças incompatíveis no changelog.
  - **Não** migrar para o 8.0 (major, exige Node 22.13+ e muda a API).
  - Recharts 3.10.1 e react-is 19.3.0 continuam como estão.
- **Verificação:** só a entrada do `cross-spawn` mudou no lockfile (versão, URL e integridade). O `npm ci` reproduz a instalação. `npm audit` e `npm audit --omit=dev` dão 0 vulnerabilidades, e nenhuma cópia instalada do `cross-spawn` (`node_modules/`) é anterior ao 7.1.2.
- **Reverificado em 2026-12-01 (Fase 3, etapa 03-D):** `npm audit` e `npm audit --omit=dev` sem vulnerabilidades. `cross-spawn` continua no 7.1.2. A `latest` do Next continua 16.4.6; acima dela só há 16.5.0 em canary, preview e RC, que não são versões estáveis. Por isso não houve atualização.
- **Risco residual (documentado):** o `next@16.4.6` traz uma cópia **compilada** do `cross-spawn` em `next/dist/compiled/cross-spawn`, que o `npm audit` não enxerga. Pelo código, ela é da linha 7.0.3/7.0.4, anterior às correções. Ela é usada só por comandos de linha de comando do Next (`next info`, `next test`, `next upgrade`, o instalador de dependências e o TypeScript CLI), com argumentos do próprio desenvolvedor, e não pelo servidor que atende as requisições. Não dá para corrigi-la pelo lockfile nem por `overrides`, e o 16.4.6 é a versão mais recente do Next. **Ação:** acompanhar as versões do Next e atualizar quando uma delas trouxer o `cross-spawn` corrigido.

### ADR-017 — Finalização da Fase 3: compatibilidade, acessibilidade, desempenho e instalação

- **Status:** aceito (Fase 3, etapa 03-D, 2026-12-01)
- **Contexto:** antes da v0.3.0, a fase foi revisada como um todo: arquitetura, instalação limpa, outros navegadores, acessibilidade (WCAG 2.2 AA como referência), desempenho e segurança.
- **Decisão:**
  - **Navegadores.** A suíte completa continua no Chromium. Os projetos `firefox` e `webkit` do Playwright rodam só `tests/browser/cross-browser.spec.ts`, com cenários representativos (landing → dashboard, filtro, gráficos, tooltips, alternativa textual, ocultação, tema, 360/390/1280px e teclado), para não multiplicar a suíte. WebKit no Playwright não equivale ao Safari em aparelhos reais.
  - **Foco nunca embaixo do cabeçalho fixo** (WCAG 2.2, 2.4.11). `scroll-padding-top: 5rem` no `<html>`: ao rolar até um elemento focado ou uma âncora, o navegador desconta a altura do cabeçalho. Antes, voltando com Shift+Tab em 1280px, botões da legenda da rosca ficavam inteiros embaixo dele. O `scroll-mt-20` da seção de vencimentos saiu, porque somaria ao novo espaçamento.
  - **Seletor de período em 360px.** O indicador de carregamento passou da linha dos botões para a linha do rótulo "Período", em um espaço reservado do mesmo tamanho do texto. O Select ganhou 28px (de 170 para 198px) e nenhum nome de mês é mais cortado. Não foi preciso abreviar.
  - **`server-only`** é importado por `get-dashboard-data.ts` sem estar no `package.json`. A documentação do Next 16 diz que instalá-lo é opcional: o Next fornece o módulo. Ele continua sem declaração, para não acrescentar uma dependência desnecessária.
  - **Tipagem:** casts trocados por type guards nos callbacks do Recharts (`isYearMonth`) e por uma cópia (`[...slices]`) onde só removiam o `readonly`. O único cast restante é o `payload` do tooltip da rosca, que o Recharts tipa como `any`.
- **Consequências:**
  - Verificações sem novas dependências: o grafo de importações foi analisado com o TypeScript do projeto (sem ciclos em 117 arquivos), e o axe-core 4.14.1 foi baixado à parte e injetado só durante a auditoria (0 violações). Os itens que o axe não consegue avaliar (contraste de texto em SVG e sobre o gráfico) são medidos pelos testes de navegador.
  - Desempenho medido em produção local (detalhes no CHANGELOG da 0.3.0). O Recharts (com d3) é o maior chunk de JavaScript do app: 423 KB brutos, 122 KB em gzip. Não houve otimização especulativa (ex.: carregar os gráficos sob demanda), porque as métricas medidas não indicaram problema.
  - As páginas internas (`/design-system` e `/design-system/dashboard-states`) respondem 404 em produção e têm `noindex`. O payload do 404 ainda contém o título estático delas (ex.: "Estados do dashboard · Aurum Finances"), mas nenhum conteúdo nem dado das fixtures.

### ADR-018 — Infraestrutura MySQL local e isolamento das conexões

- **Status** — aceito na etapa 04-A. A integração com o dashboard fica para a 04-C.
- **Contexto** — introduzir persistência mantendo as regras dos ADRs 002 e 011 a 013 e a autonomia das suítes dos ADRs 010 e 017. O requisito de Node passa a ser 24.x. A faixa antiga incluía versões incompatíveis com o Prisma 7.
- **Decisão** — MySQL Community 8.4.13.1 LTS fixado também pelo digest. Cada serviço tem usuário, senha, chave RSA, rede e armazenamento próprios. Desenvolvimento usa volume nomeado. Testes usam profile explícito e tmpfs. As portas só são publicadas em loopback. O healthcheck tem conta separada para preservar a primeira autenticação da aplicação.
- **Servidor** — CLI, Client e adapter MariaDB na versão exata 7.10.1. O generator `prisma-client` emite ESM em `src/generated/prisma/`. A CLI valida e gera sem URL. A fábrica e a fachada usam `server-only`. A fábrica cria pools independentes e a fachada reutiliza o cliente no hot reload. Não há modelos ou migrations na 04-A.
- **Exceções de segurança temporárias** — o adapter fixa `mariadb@3.5.4`, atingido por [avisos do mantenedor](https://github.com/mariadb-corporation/mariadb-connector-nodejs/security/advisories/GHSA-xm4v-pwj4-92qv). O override sob `@prisma/adapter-mariadb@7.10.1` seleciona 3.5.6. O segundo override, sob `@prisma/config@7.10.1`, troca `effect@3.20.0` por 3.22.6 devido ao [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), corrigido a partir de 3.22.1. Ambos ficam limitados ao respectivo pacote pai. Remover cada exceção quando uma versão estável aprovada resolver uma versão segura nativamente, após revisar o lockfile, os avisos, as auditorias, a geração, o build e as suítes, inclusive autenticação a frio e encerramento dos pools.
- **Provisório até a Fase 5** — somente dados fictícios e operações internas. Não há rotas de diagnóstico nem operações públicas sobre dados privados. Na 04-B modelar a propriedade dos dados. Qualquer acesso privado futuro exige a identidade da sessão no servidor.
- **Consequências** — o dashboard, os unitários e o build funcionam sem banco. O cliente precisa ser gerado após a instalação. O acesso local é somente de leitura e a autenticação usa a chave pública obtida pelo daemon local. Veja [operação, limites e recuperação](DATABASE.md).

### ADR-019 — Evolução do Aurum para uma plataforma multiplataforma

**Status** — visão e limites arquiteturais aprovados na 04-A.7. As recomendações técnicas abaixo dependem de decisões nas fases indicadas. Esta etapa é documental. Ainda não há aplicativo nativo, API compartilhada, autenticação nem modelos de domínio no Prisma.

**Contexto** — um lançamento feito no celular deve produzir o mesmo resultado no navegador, inclusive quando a conexão cai depois de o servidor confirmar a gravação. Um aplicativo instalado também pode ficar várias versões atrás do servidor.

#### Decisões aprovadas

- Aurum Web e Aurum Mobile terão uma única conta por pessoa, dados sincronizados e uma base de produção comum. Manter o isolamento entre desenvolvimento, testes e produção (ADR-018).
- Manter o Next.js como monólito modular enquanto atender aos requisitos. Autenticar, validar as entradas, autorizar cada operação por proprietário e executar as regras financeiras no servidor. Somente o backend acessa o MySQL pelo Prisma.
- Preservar os módulos do ADR-001 e os cálculos dos ADRs 002 e 011 a 013. A compra é despesa na data da compra. Pagamento de fatura e transferência própria ficam fora de receitas e despesas. Um compromisso quitado não soma seu valor ao lançamento que o realizou.
- Priorizar Android e futura distribuição pela Google Play Store. Adaptar o [Design System](DESIGN_SYSTEM.md) a componentes nativos com Fraunces, Manrope, tokens semânticos, temas, ocultação de valores e acessibilidade. Adiar iOS.

Fluxo conceitual para dados privados, com a camada HTTP do aplicativo ainda em avaliação.

```text
Aurum Web (Server Components e Actions)     Aurum Mobile (API via HTTPS)
                   └───────────────┬─────────────────┘
                                   ↓
                Next.js · autenticação e validação de entradas
                                   ↓
            Serviços por domínio e autorização por proprietário
                                   ↓
            Regras financeiras e acesso a dados → Prisma → MySQL
```

O servidor web pode chamar as funções das features diretamente. Uma Server Action e um Route Handler que registrem a mesma despesa devem usar o mesmo serviço, com as mesmas verificações. O dashboard preserva `getDashboardData` no servidor, `FinanceDataset`, cálculos puros, seletores e `DashboardData`. A camada HTTP só adapta entradas e saídas. Isso evita uma chamada de rede interna, como orienta o [guia do Next.js](https://nextjs.org/docs/app/guides/backend-for-frontend).

#### Impactos na 04-B

**Recomendação** — manter as sete entidades previstas. A visão multiplataforma reforça a integridade do modelo desde a primeira migration. As estruturas específicas de autenticação e sincronização dependem de escolhas posteriores.

| Classificação                    | Impacto e critério de revisão                                                                                                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Necessário na Fase 04-B          | Definir identificadores estáveis, independentes de dispositivo, e-mail e provedor de login. `User` é a raiz de propriedade. Cada registro financeiro deve ter proprietário inequívoco.                                                                             |
| Necessário na Fase 04-B          | Assegurar integridade referencial, índices e ações de atualização e exclusão explícitas. Impedir vínculos cruzados também no banco, com chaves estrangeiras compostas onde apropriado.                                                                             |
| Necessário na Fase 04-B          | Dimensionar centavos inteiros e limites de somas. Preservar dias civis, meses de referência e instantes de criação e atualização definidos pelo servidor. Separar persistência, domínio e contrato público.                                                        |
| Necessário na Fase 04-B          | Definir as unidades atômicas e as restrições de unicidade de negócio já conhecidas. Planejar testes com dois proprietários, referências inválidas, falha parcial e operações concorrentes.                                                                         |
| Necessário em uma fase posterior | Na 04-C, comprovar equivalência com a demo. Na 05, definir vínculos de identidade e sessões. Na 06 e antes de cada escrita pública, implementar transações, controle de concorrência e idempotência. Em M01 e M04, validar contratos e atualização entre clientes. |
| Opcional                         | Avaliar IDs opacos gerados fora do banco, se houver necessidade concreta. Considerar revisão explícita por registro, histórico de mudanças e marcadores de exclusão somente se a estratégia de conflitos ou sincronização incremental exigir.                      |
| Desnecessário                    | Banco ou usuário por plataforma, conexão móvel ao MySQL, tabelas espelho, colunas de dispositivo em lançamentos e estruturas antecipadas para filas offline, notificações ou biometria.                                                                            |

Na revisão da 04-B, conferir os vínculos do [contrato financeiro atual](../src/features/dashboard/types/finance.ts).

- **User, FinancialAccount e Category** — manter a identidade interna estável. Vincular contas e categorias à pessoa e preservar o saldo inicial com sinal e o tipo de fluxo da categoria.
- **CreditCard** — exigir conta de pagamento do mesmo proprietário. Preservar dias de fechamento e vencimento. A regra de faturas continua provisória até a Fase 07 (ADR-013).
- **Transaction** — exigir valor positivo e vínculos compatíveis com o tipo do movimento. Transferências entre contas devem ligar contas distintas do mesmo proprietário. As duas pontas formam uma única operação. Compras no cartão e pagamentos de fatura devem apontar para cartões da mesma pessoa.
- **Commitment** — validar conta, categoria e eventual lançamento de quitação do mesmo proprietário. Impedir que duas confirmações concorrentes quitem a mesma previsão duas vezes.
- **Goal** — manter a conta vinculada sob o mesmo proprietário, o alvo em centavos e a precisão mensal do prazo.

Por exemplo, avaliar uma referência de `(userId, accountId)` para uma chave única `(userId, id)` de `FinancialAccount`. Validar a migration e os índices gerados contra as [regras do MySQL](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html) no ambiente de testes. A aplicação ainda precisa autorizar a leitura e a escrita. Dois gastos legítimos podem ter a mesma data, descrição e quantia. Essa combinação seria uma chave incorreta para deduplicação.

#### Direcionamento preliminar para a API e a sincronização

Em M01, avaliar REST versionada, por exemplo `/api/v1`, com [Route Handlers do Next.js](https://nextjs.org/docs/app/getting-started/route-handlers). Cada rota é uma entrada pública que exige proteção própria. As Server Actions continuam específicas da web.

| Tema            | Proposta de contrato                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entrada e saída | Documentar por operação em [OpenAPI](https://spec.openapis.org/oas/latest.html) os parâmetros, permissões, limites, exemplos fictícios, respostas e erros. Compartilhar esquemas e tipos de DTO, validar em tempo de execução no servidor e expor só campos necessários. Nunca retornar modelos Prisma diretamente.                                                                                                    |
| Identidade      | Obter o usuário da sessão ou credencial verificada. Aplicar esse escopo a consultas, agregações, alterações e a cada ID relacionado. Impedir cache compartilhado de respostas privadas.                                                                                                                                                                                                                                |
| Dinheiro        | Propor `amountCents` como string decimal inteira no JSON, por exemplo `"12345"` para R$ 123,45. Validar formato, sinal e faixa antes da conversão. Serializar [BigInt do Prisma](https://www.prisma.io/docs/orm/prisma-client/special-fields-and-types) explicitamente em base 10. Manter o tipo de cada campo estável. Ao entrar no motor, usar `toSafeCents` e rejeitar overflow. Preservar `null` e zero distintos. |
| Tempo           | Datas civis em `AAAA-MM-DD`, períodos em `AAAA-MM` e instantes técnicos em UTC com sufixo `Z`. O servidor fornece a data de referência. Evitar converter vencimentos para o fuso do dispositivo.                                                                                                                                                                                                                       |
| Erros           | Avaliar [Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html) com status HTTP, código estável, campos inválidos e identificador de correlação. Diferenciar sessão inválida, acesso negado, falha de validação e conflito. Omitir dados privados, SQL e detalhes internos.                                                                                                                                     |
| Paginação       | Limitar o tamanho da página. Usar cursor opaco e ordem determinística, por exemplo data e ID. Validar o vínculo do cursor com proprietário e filtros em cada leitura.                                                                                                                                                                                                                                                  |
| Compatibilidade | Evoluir a versão com adições opcionais compatíveis. Testar clientes anteriores. Para quebras, publicar nova versão, documentar migração e definir prazo de convivência antes de retirar a antiga.                                                                                                                                                                                                                      |

**Reenvio de uma despesa** — a partir da 06, gerar uma chave de idempotência por intenção e reutilizá-la após perda da resposta. No servidor, garantir unicidade por proprietário, operação e chave. Confirmar a gravação e o registro do resultado na mesma transação. Uma repetição com o mesmo conteúdo recupera o resultado. Conteúdo diferente com a mesma chave gera conflito. Tratar corridas entre pedidos simultâneos e documentar a janela de retenção. Após essa janela, reconciliar antes de reenviar.

**Edições concorrentes** — distinguir reenvio de duas edições independentes. Verificar a versão lida na própria gravação atômica ou usar bloqueio adequado à operação. Diante de uma edição desatualizada, retornar conflito e solicitar nova leitura antes de substituir dados. Testar rollback de transferências e quitações simultâneas.

**Sincronização inicial** — em M04, consultar o estado confirmado pelo servidor ao abrir, retomar, reconectar e atualizar manualmente. Após uma escrita, invalidar as consultas afetadas, inclusive saldos e dashboard. Separar caches por identidade e limpá-los ao sair ou trocar de conta. O outro dispositivo observará a mudança na próxima atualização. Para sincronização incremental futura, avaliar cursor de mudanças que cubra empates, exclusões e retomada. `updatedAt` isolado pode perder alterações.

#### Autenticação e alternativas para a Fase 05

O ADR-003 deixou a escolha em aberto. [Auth.js oferece sessões web por JWT ou banco](https://authjs.dev/concepts/session-strategies). A sessão em banco facilita revogação por dispositivo e saída global, com o custo de uma consulta adicional. A sessão web, por si só, não define um protocolo de acesso nativo à API. Os [mantenedores do Auth.js](https://github.com/nextauthjs/next-auth#readme) recomendam avaliar Better Auth para novos projetos.

| Alternativa                                                                           | Vantagem                                                                               | Custo ou risco a validar                                                                                                     |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Auth.js na web e provedor OpenID Connect comum aos dois clientes                      | Preserva a opção web original e delega o fluxo nativo ao provedor.                     | Conciliar sessões locais, tokens, recuperação e revogação entre duas integrações.                                            |
| Better Auth com [integração Expo](https://www.better-auth.com/docs/integrations/expo) | Uma solução para web e aplicativo com suporte documentado para Expo.                   | Validar o mecanismo nativo de sessão, redirecionamentos, armazenamento, compatibilidade com Prisma e manutenção dos plugins. |
| Provedor OpenID Connect gerenciado para ambos                                         | Centraliza autenticação e recuperação, com menos infraestrutura própria de identidade. | Avaliar custos, disponibilidade, portabilidade, tratamento de dados por terceiros e suporte a revogação.                     |

**Recomendação** — comparar primeiro Better Auth e um provedor OpenID Connect comum em uma prova de conceito autorizada na 05. Manter Auth.js entre os candidatos se trouxer uma vantagem concreta na web. Aprovar a solução em ADR próprio nessa fase, antes de M01, sem exigir a criação do aplicativo. Validar a integração em aparelho real em M04.

- **Web** — preferir sessão revogável no servidor, cookie com `HttpOnly`, `Secure` e `SameSite` adequado ao fluxo de login, expiração e proteção contra CSRF. Verificar a sessão em cada operação privada, inclusive fora do layout protegido. Ver [autenticação no Next.js](https://nextjs.org/docs/app/guides/authentication).
- **Aplicativo** — tratar o app como cliente público, sem segredo embutido. Para OAuth, usar Authorization Code com PKCE (S256) no navegador do sistema, retorno registrado e validado e proteção contra falsificação do fluxo. Usar [OpenID Connect](https://openid.net/specs/openid-connect-core-1_0.html) para identidade quando aplicável. Seguir a [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html) e o [guia do Expo](https://docs.expo.dev/guides/authentication/). Não copiar o cookie do navegador para o aplicativo.
- **Tokens, quando necessários** — usar acesso de curta duração e escopo restrito à API. Validar emissor, destinatário, validade e permissões, além da assinatura para tokens assinados. Recusar tokens de identidade como credencial da API. Para renovação em cliente público, usar rotação com detecção de reuso ou vínculo criptográfico à instância, com expiração e revogação ([RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)).
- **Ciclo de vida** — permitir sair deste dispositivo ou de todos. [Revogar no servidor](https://www.rfc-editor.org/rfc/rfc7009.html) sessões e credenciais de renovação correspondentes. Definir e testar o prazo máximo de validade residual do acesso já emitido, inclusive após perda do aparelho. Limpar segredos e dados locais ao sair. Biometria apenas complementa o desbloqueio local.
- **Recuperação e login social** — prever [recuperação de conta](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) com resposta que não revele a existência da conta, prova de uso único com expiração e revogação das sessões comprometidas. Para login social futuro, associar emissor e identificador do sujeito ao mesmo `User` com vinculação verificada. Não unir contas apenas pela coincidência de e-mail.

#### Stack mobile preliminar

Reavaliar compatibilidade, suporte, licenças e custos em M02. Nenhuma versão ou dependência mobile foi definida.

| Candidato                                                                                                                        | Adequação ao Aurum e limite                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [React Native e Expo](https://reactnative.dev/docs/environment-setup) com [TypeScript](https://docs.expo.dev/guides/typescript/) | Aproveitam experiência em React e tipos de contratos. Exigem componentes nativos e testes Android próprios. Verificar a compatibilidade de módulos nativos com o SDK escolhido.                            |
| [Expo Router](https://docs.expo.dev/router/introduction/)                                                                        | Rotas por arquivos facilitam organizar telas e links de retorno. Validar destinos e parâmetros antes de navegar, mantendo autorização no servidor.                                                         |
| [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)                                                       | Proteger pequenas credenciais com o Keystore no Android. Prever novo login se a chave ficar indisponível ou o app for reinstalado. Manter extratos e senhas fora desse armazenamento.                      |
| [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/react-native)                                            | Coordenar cache, invalidação e novas leituras com eventos de foco e conectividade. Evitar persistência financeira local por padrão. A biblioteca sozinha não resolve conflitos nem duplicação de escritas. |
| [Expo EAS Build](https://docs.expo.dev/build/introduction/) e [envio ao Google Play](https://docs.expo.dev/submit/android/)      | Avaliar builds Android assinados e distribuição por canais de teste. Comparar custo e custódia das chaves com CI própria. O envio do pacote não garante aprovação na loja.                                 |

#### Organização do repositório

| Critério                     | Repositórios separados                                                                               | Monorepo                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Complexidade e impacto atual | Preserva a raiz web e facilita separar permissões. Duplica parte da configuração.                    | Exige planejar caminhos, resolução de módulos, geração Prisma, builds e implantação da web.                         |
| Reuso e manutenção           | Compartilhar contratos e tokens por artefatos publicados. Coordenar mudanças em mais de uma revisão. | Permite revisar contrato e consumidores juntos. Exige limites de importação para excluir código de servidor do app. |
| Dependências                 | Cada cliente resolve sua árvore e pode atualizar em ritmo próprio. Maior chance de divergência.      | Facilita alinhar ferramentas. Requer verificar conflitos de React, bibliotecas nativas e ferramentas de build.      |
| Testes e CI/CD               | Pipelines independentes precisam verificar compatibilidade contra o contrato publicado.              | Testar pacotes e consumidores afetados. Separar credenciais, pipelines e entregas web e Android.                    |
| Versionamento                | Versionar artefatos e coordenar adoção em cada repositório.                                          | Mudanças atômicas no código, com versões e lançamentos independentes de API e aplicativos.                          |

**Recomendação** — manter a estrutura atual. Em M01, quando o segundo cliente estiver autorizado, medir a frequência das mudanças compartilhadas e o custo de migrar a web. Preferir [monorepo](https://docs.expo.dev/guides/monorepos/) se houver reuso frequente sob a mesma equipe e os builds isolados forem viáveis. Se permissões, dependências ou ciclos independentes prevalecerem, separar os repositórios e publicar contratos versionados.

Uma organização possível seria `apps/web`, `apps/mobile`, `packages/contracts` e `packages/design-tokens`. Só extrair `packages/domain` para funções puras com consumidores comprovados. As decisões financeiras continuam no servidor. Não há reorganização nem introdução de workspaces ou Turborepo nesta etapa.

#### Consequências, dependências e decisões adiadas

O backend único reduz o risco de divergência nos saldos e concentra a disponibilidade e a recuperação dos dois clientes. Contratos compatíveis e testes de isolamento passam a fazer parte da entrega de cada módulo exposto. Microserviços acrescentariam operação distribuída sem uma necessidade demonstrada. Reavaliar a separação apenas diante de requisitos concretos de escala, isolamento ou implantação.

A 04-B define integridade e a 04-C prova equivalência. A 05 decide identidade e autorização. M01 decide API e organização do código. M02 pode começar junto à 06 após a primeira leitura protegida de M01. M04 valida sincronização e M06 depende das escritas da 06. A [trilha completa](ROADMAP.md#expansão-mobile) condiciona a publicação à segurança e à operação do backend. Ficam adiados o protocolo incremental, o modo offline completo, as integrações avançadas e iOS.

### ADR-020 — Contratos e decisões de modelagem financeira

**Status** — decisões de domínio e diretrizes operacionais aceitas na 04-B.1. A quitação individual é provisória. A 04-B.2 implementou o [schema](../prisma/schema.prisma) e verificou os tipos do Client sem banco. A migration e a validação física continuam pendentes.

**Contexto** — o Aurum Web e o futuro aplicativo Android devem obter os mesmos resultados para a mesma pessoa, período e data de referência. A [matriz de impactos do ADR-019](#impactos-na-04-b) orienta a passagem do [contrato financeiro](../src/features/dashboard/types/finance.ts) para uma base comum, preservando o motor dos ADRs 002 e 011 a 013.

#### Fronteiras e identidade

- **Autenticação e autorização** — `User` identifica o proprietário no domínio, sem credenciais, sessões, e-mail ou dependência de provedor. A Fase 05 definirá o vínculo com a identidade de acesso. Para dados privados, o servidor deve derivar o `userId` da identidade verificada e autorizar cada leitura, agregação e escrita, inclusive dos registros relacionados. Uma FK não impede uma consulta sem filtro nem uma gravação inteira em nome de outra pessoa. Até validar esses controles, usar apenas dados fictícios em fluxos internos e manter operações privadas indisponíveis ao público.
- **Domínio** — os dois clientes compartilharão os serviços e cálculos do backend. No dashboard, `getDashboardData` obtém os dados no servidor. O motor e os seletores puros transformam `FinanceDataset` em `DashboardData`. Faturas, saldos correntes, dívida, patrimônio líquido, previsões pendentes, progresso e indicadores continuam derivados no corte. O saldo inicial e o início do histórico são entradas explícitas. A fonte informa referência e cobertura.
- **Persistência** — somente o backend acessa o MySQL via Prisma. O adaptador reconstrói os tipos do domínio conforme a [matriz de correspondência](planning/04-B-DATABASE-MODELING.md#4-matriz-de-correspondência). A API futura terá contrato próprio, sem expor registros do ORM. Na 04-C, comparar os 13 períodos da demonstração com a mesma referência, preservando IDs, ordem, valores, nulos e estados.

#### Chaves e cardinalidades

Gerar UUIDv7 canônico em minúsculas no servidor para novos registros. Usar `VARCHAR(48)` com a mesma collation binária em IDs e referências. Isso comporta os IDs da demonstração, de até 39 caracteres, ao custo de índices mais largos. Preservar esses IDs explícitos exclusivamente em cargas e testes internos controlados. Não aceitar do cliente o ID de criação nem usar o UUID como prova de acesso ou data financeira.

`User.id` é a chave primária global. Cada uma das seis entidades financeiras abaixo tem PK `(userId, id)` e uma FK obrigatória para `User.id`. Um usuário pode ter zero ou muitos registros de cada entidade. O mesmo ID financeiro pode existir sob outro proprietário. Em todo vínculo financeiro, o `userId` do filho integra a FK para o mesmo proprietário no destino.

| Entidade           | Vínculos financeiros e cardinalidades                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `FinancialAccount` | Uma conta pode atender a zero ou muitos cartões, metas, compromissos e lançamentos em cada papel de conta.                                                               |
| `CreditCard`       | Uma conta habitual de pagamento obrigatória. O cartão admite zero ou muitas compras e pagamentos. A conta efetiva de pagamento pode ser outra do mesmo usuário.          |
| `Category`         | Classifica zero ou muitos lançamentos e compromissos. A chave única `(userId, id, flow)` permite validar proprietário, categoria e fluxo em conjunto.                    |
| `Transaction`      | Até uma conta por papel (direta, origem, destino), um cartão e uma categoria por lançamento, conforme a forma. A classificação usa `(userId, categoryId, categoryFlow)`. |
| `Commitment`       | Uma conta e uma categoria obrigatórias, esta por `(userId, categoryId, flow)`. Zero ou um lançamento de quitação do mesmo usuário.                                       |
| `Goal`             | Uma conta obrigatória. O saldo dela no corte determina o progresso.                                                                                                      |

As seis referências ao proprietário e as dez entre entidades financeiras usam `ON DELETE RESTRICT` e `ON UPDATE RESTRICT`. Preservar os pais referenciados, sem cascatas ou anulação automática de vínculos. Cabe ao serviço impedir a troca de proprietário ou de ID e controlar exclusões de registros sem dependentes.

#### Dinheiro e calendário

- Persistir centavos inteiros em `BIGINT` assinado. Para `M = 9 007 199 254 740 991`, aceitar saldo inicial de −M a M, limite e alvo de zero a M e valores de lançamento e compromisso de 1 a M. Validar antes de qualquer coerção. Usar [money.ts](../src/lib/money.ts) e `toSafeCents` na volta a `number`. Mesmo linhas válidas podem produzir uma soma fora da faixa. Rejeitar overflow, preservar zero e ausência de dados.
- Usar `DATE` de `1000-01-01` a `9999-12-31` para início do histórico, data efetiva e vencimentos de compromissos e faturas pagas. Manter `AAAA-MM-DD` sem hora ou fuso no domínio. Separar instantes técnicos em UTC. O prazo da meta é `CHAR(7)` em `AAAA-MM`, validado por `assertYearMonth`, inclusive fora da cobertura, sem inventar um dia.
- Validar também as datas que [dates.ts](../src/lib/dates.ts) precisará calcular nos anos 0001–9999. Conferir a véspera do histórico, mês anterior, fluxo de seis meses, ciclos de fechamento e vencimento e os 30 dias após o corte. A véspera de `1000-01-01` cabe no motor como data derivada. Já um corte em `9999-12-31` inviabiliza o horizonte de vencimentos. Recusar janelas impossíveis antes do cálculo, sem truncar datas.

#### Movimentos e quitação

Uma única tabela `Transaction` representa cada movimento em uma linha. Os quatro valores de `kind` produzem [cinco formas mutuamente exclusivas](planning/04-B-DATABASE-MODELING.md#14-invariantes-financeiros). Exigir todos os vínculos indicados e `NULL` nos demais campos específicos. Transferências próprias e pagamentos de fatura ficam fora das receitas e despesas.

| Forma                 | Vínculos e efeito financeiro                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Receita               | Conta direta e categoria `income`. Credita a conta.                                                                                  |
| Despesa em conta      | Conta direta e categoria `expense`. Debita a conta.                                                                                  |
| Compra no cartão      | Cartão e categoria `expense`. Reconhece a despesa na compra e aumenta a dívida.                                                      |
| Transferência própria | Origem e destino distintos. Os dois efeitos são indivisíveis e preservam saldo consolidado, resultado e patrimônio.                  |
| Pagamento de fatura   | Conta de origem, cartão e `invoiceDueDate`. Reduz saldo e dívida como transferência. Admite pagamentos parciais para a mesma fatura. |

**Quitação individual provisória** — cada lançamento quita no máximo um compromisso. Exigir unicidade de `(userId, settledByTransactionId)` para vínculos preenchidos, permitindo várias previsões sem vínculo. O compromisso fica pendente até que o lançamento ligado a ele tenha data menor ou igual ao corte. Pode haver antecipação ou atraso. Só o lançamento entra no realizado.

Na mesma transação, criar o lançamento e vinculá-lo ao compromisso do proprietário somente se `settledByTransactionId` ainda for nulo. Se o vínculo falhar ou nenhuma linha for atualizada, desfazer também a criação do lançamento. A unicidade inversa sozinha não impede que dois lançamentos diferentes disputem a mesma previsão. Antes das escritas reais, revisar a compatibilidade de fluxo, conta, categoria e divergências de valor. Reavaliar a cardinalidade antes de admitir rateio ou quitação em grupo. Pagamentos excedentes de fatura continuam sujeitos à revisão do ADR-013 na Fase 07.

#### Consequências e validação

Manter o isolamento do ADR-018. Separar credenciais operacionais, de migration e de testes com privilégios mínimos. Reservar autoria, shadow e integração a bancos lógicos distintos no serviço descartável, com ao menos 25% do tmpfs livre no pico. Proibir credenciais administrativas na aplicação e testes de escrita no volume de desenvolvimento. Qualquer implantação persistente exige autorização específica.

A [verificação do vínculo opcional](DATABASE.md#prisma-e-quitação-individual) cobre a tipagem. As [provas pendentes](DATABASE.md#validações-pendentes-da-04-b) incluem a unicidade efetiva, a coexistência de `CHECK` e FKs restritivas no MySQL, isolamento, concorrência e capacidade. Se o mecanismo proposto falhar, interromper a implantação e revisar a solução preservando as garantias do contrato.

### ADR-021 — Isolamento das migrations e prova de leitura

**Status** — entrega funcional aprovada na 04-B.3. O ADR-022 registra a correção da dependência do Studio. A solução de transporte é provisória para Prisma 7.10.1 no Linux local. Revisar antes de qualquer migration e ao alterar a CLI, o motor, a imagem ou o driver.

**Decisão** — preservar o fluxo offline e os leitores do ADR-018. No serviço descartável, separar autoria, reconstrução da shadow e implantação em três bancos com credenciais individuais. O escritor só receberá permissões por tabela após a revisão física. Conferir serviço, armazenamento, capacidade, UUID, banco, conta, sessão e grants. Um UUID comum não distingue os três destinos. O [guia operacional](DATABASE.md#segurança-das-migrations-na-04-b3) detalha o procedimento e os limites.

**Motivo** — na versão instalada, a CLI serializa o datasource nos argumentos do processo filho. Ler a senha de uma variável na configuração ainda a exporia nessa etapa. O [arquivo isolado](../prisma.migrate.config.ts) usa endereços sem senha e só aceita o diagnóstico. A [ponte de leitura](../scripts/db/read-engine.mjs) entrega o segredo ao motor nativo por entrada padrão e restringe o SQL a uma consulta de identidade. A conta administrativa fica fora desse caminho.

**Consequências** — o protocolo interno não oferece garantia de compatibilidade entre versões. O ensaio confirma autenticação para leitura. A autorização e o transporte para operações de histórico, autoria, replay e implantação continuam pendentes. Priorizar uma interface oficial que mantenha segredos fora dos argumentos quando disponível. A restrição dos scripts protege o fluxo do projeto e pressupõe usuário local, repositório e daemon confiáveis.

### ADR-022 — Correção transitiva do mysql2 no Prisma Studio

**Status** — decisão aprovada na 04-B.3.1 e implementada em 23/12/2026. Exceção temporária aos pins do fornecedor, restrita a `prisma@7.10.1`.

**Contexto** — a CLI fixa `mysql2@3.24.4` e carrega `mysql2/promise` para o Studio com MySQL. A relação de peer opcional de `@prisma/client` mantém a CLI na árvore observada com `--omit=dev`. As auditorias anteriores reportavam o mesmo aviso no driver e no dependente. A consulta aos [avisos do mantenedor](https://github.com/sidorares/node-mysql2/security/advisories) identificou dez problemas distintos que abrangiam a versão instalada.

| Primeira correção | Problemas considerados                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.25.0            | Injeção SQL com `NO_BACKSLASH_ESCAPES` em [GHSA-f763-mv98-7rv9](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-f763-mv98-7rv9)                                                                                                                                                                                                                                                                                                                                                                     |
| 3.26.0            | Charsets em [GHSA-jxvc-9hcf-fw42](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-jxvc-9hcf-fw42), negociação TLS em [GHSA-mxg9-wm8p-75g7](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-mxg9-wm8p-75g7), senha em texto claro em [GHSA-mccj-fxgw-vqw2](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-mccj-fxgw-vqw2) e recuperação da chave RSA em [GHSA-cc6q-ch5m-cffx](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-cc6q-ch5m-cffx) |
| 3.26.2            | Divergência de charset em [GHSA-g674-6p6p-289q](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-g674-6p6p-289q) e processamento de `nestTables` em [GHSA-v93x-5vhm-8mm2](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-v93x-5vhm-8mm2)                                                                                                                                                                                                                                          |
| 3.26.3            | Limites de leitura de pacotes em [GHSA-c9h3-m48x-p3gh](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-c9h3-m48x-p3gh)                                                                                                                                                                                                                                                                                                                                                                              |
| 3.26.4            | Autorização no modo servidor em [GHSA-c9xp-j7v3-465c](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-c9xp-j7v3-465c)                                                                                                                                                                                                                                                                                                                                                                               |
| 3.26.5            | Memória no protocolo comprimido em [GHSA-c6cg-h79r-5wjp](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-c6cg-h79r-5wjp)                                                                                                                                                                                                                                                                                                                                                                            |

**Decisão** — usar o [override por pacote pai do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#overrides) para fixar [mysql2 3.27.0](https://github.com/sidorares/node-mysql2/releases/tag/v3.27.0). A versão cobre os dez avisos e traz correções adicionais em `changeUser` e no encerramento de pools. Na data da verificação não encontramos aviso aplicável à versão escolhida. Preservar CLI, Client e adapter 7.10.1, os overrides de MariaDB e Effect do ADR-018 e a ponte de leitura do ADR-021.

**Reprodutibilidade** — com Node 24.24.0 e npm 11.21.3, `npm install --ignore-scripts --no-audit --no-fund` atualizou apenas a entrada de `mysql2` e removeu `named-placeholders@1.1.6`. As versões já instaladas de `lru.min` e `sql-escaper` atendem às novas faixas. Em cópias dos manifestos anterior e corrigido, `--package-lock-only` acrescentou as mesmas seis entradas opcionais empacotadas em `@tailwindcss/oxide-wasm32-wasi`. A instalação normal dispensou essas entradas. O `npm ci` em cópia completa isolada preservou o lockfile byte a byte. Verificamos o SHA-512 do pacote oficial e os 145 arquivos de ambas as instalações.

**Compatibilidade** — uma única cópia de `mysql2@3.27.0`, ambas as auditorias sem vulnerabilidades reportadas e regressão aprovada. O executor `createMySQL2Executor` do Studio Core 0.33.0 da instalação limpa usou o pool de `mysql2/promise`, chave RSA fixada e a conta de leitura de `aurum_test`. Passaram consultas com parâmetros fictícios, sequência, transação de leitura, recusas de acesso a autoria e shadow e encerramento do pool. Nenhum servidor do Studio foi iniciado.

**Limites** — o ensaio cobre o executor, sem testar a interface do Studio. A instância ativa foi preservada, com autenticação já aquecida. A evidência a frio da 04-B.3 é anterior à correção. A validação de migrations permanece pendente.

**Reversão e remoção** — em caso de incompatibilidade, suspender o uso do Studio, restaurar em conjunto os dois manifestos de `36da39c` em mudança revisada e validar a instalação isolada. Essa reversão reintroduz a dependência vulnerável. Reavaliar o override quando uma versão estável compatível do Prisma incorporar um driver corrigido. Remover apenas após verificar a resolução nativa sem a exceção, os avisos atuais, as duas auditorias, instalação limpa, geração, build, regressão, executor do Studio e autenticação a frio em instância descartável autorizada.

## Segurança (diretrizes)

Estas diretrizes permanentes se aplicam a ambos os clientes. Até validar autenticação, isolamento e controles de segurança, usar exclusivamente dados fictícios e manter operações privadas indisponíveis publicamente.

- Exigir [HTTPS para toda comunicação externa em produção](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html). Manter MySQL em rede privada, sem exposição pública. Restringir permissões por serviço e ambiente.
- Derivar `userId` exclusivamente da identidade autenticada no servidor. Nunca confiar no valor enviado pelo cliente. Verificar propriedade em toda leitura e escrita, inclusive nos acessos internos.
- Validar toda entrada externa antes da persistência. Zod está previsto para a Fase 06. Limitar requisições conforme o risco, sobretudo em login, recuperação e operações financeiras.
- Proteger credenciais e permitir revogação por dispositivo e global. Minimizar dados no cliente, nas respostas e em telemetria. Excluir tokens, informações financeiras e dados pessoais desnecessários de logs, relatórios de falha e notificações.
- Proteger backups com criptografia e acesso restrito. Definir retenção, objetivos de recuperação e testes periódicos de restauração isolada. Prever como reaplicar exclusões após restauração.
- Para a [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), mapear finalidades, bases legais, operadores, retenção e atendimento aos direitos dos titulares. Planejar exclusão da conta única e dos dados associados em todas as plataformas, com verificação de identidade, revogação, confirmação e comunicação de eventuais retenções justificadas.
- Antes do beta e da publicação, revisar as políticas vigentes da Google Play, permissões, SDKs, política de privacidade e declarações de [Segurança dos dados](https://support.google.com/googleplay/android-developer/answer/10787469?hl=pt-BR). Se o app permitir criar conta, prever solicitação de [exclusão no app e por link web](https://support.google.com/googleplay/android-developer/answer/13327111?hl=pt-BR). A conformidade jurídica e regulatória depende de validação específica.
- Manter segredos do servidor em variáveis de ambiente ou arquivos privados de secrets, conforme o [guia do banco local](DATABASE.md). Nunca versionar credenciais nem distribuí-las com o aplicativo.
- Header `x-powered-by` desabilitado. Headers de segurança (CSP etc.) entram na Fase 13.
