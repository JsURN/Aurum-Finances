<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Aurum Finances — Instruções para agentes

## Produto e escopo

O Aurum Finances é uma plataforma de gestão financeira pessoal em português brasileiro.
Hoje existe o Aurum Web. O Aurum Mobile depende de autorização própria.
Antes de começar, confira a branch, o estado do Git e o escopo autorizado. Consulte o
[README](README.md), a [visão do produto](docs/PRODUCT.md) e o [roadmap](docs/ROADMAP.md).
Apresente um plano antes de implementar uma nova fase. Não antecipe funcionalidades.

## Arquitetura e decisões

O projeto usa Next.js App Router, React, TypeScript strict, Tailwind CSS, Radix,
Lucide e Recharts. Confira as versões em `package.json` e `package-lock.json`.
Antes de escrever código, leia o guia pertinente em `node_modules/next/dist/docs/`
e observe os avisos de descontinuação.

Consulte obrigatoriamente os ADRs relevantes em [Arquitetura](docs/ARCHITECTURE.md)
antes de implementar mudanças.

- ADR-001 e ADR-005 orientam a arquitetura e a configuração do Next.js.
- ADR-002 e ADR-011 a ADR-013 definem contratos e regras financeiras.
- ADR-004 e ADR-006 a ADR-009 tratam de componentes, temas, preferências e navegação.
- ADR-014 e ADR-015 descrevem o comportamento do dashboard.
- ADR-010 e ADR-017 orientam testes, acessibilidade e compatibilidade.
- ADR-003 e ADR-016 registram decisões sobre versões e segurança das dependências.
- ADR-018 orienta o isolamento do MySQL local. O ADR-019 distingue as decisões
  multiplataforma das propostas que ainda dependem de aprovação.

Registre novas decisões arquiteturais ou revisões em ADRs. Identifique decisões
provisórias e quando devem ser revistas.

## Organização e convenções

Respeite a direção `app → features → components / lib / config` e as
[regras das features](src/features/README.md).

- `src/app/` compõe rotas, layouts e páginas. Mantenha as regras de negócio nas features.
- `src/features/<domínio>/` reúne componentes, consultas, tipos e regras do domínio.
  Consuma outras features pela API pública de cada `index.ts`.
- `src/components/` reúne a interface compartilhada, `src/lib/` os utilitários
  transversais e `src/config/` a configuração estática. Essas camadas não importam features.
- Prefira Server Components. Use `"use client"` para interatividade e APIs do navegador.
- Preserve o TypeScript strict, inclusive `noUncheckedIndexedAccess`, e o alias `@/*`
  para `src/*`. Siga ESLint, Prettier, EditorConfig e finais de linha LF.
- Escreva código, nomes de arquivos e rotas em inglês. Use português brasileiro
  na interface, na documentação e nas explicações técnicas.
- Restrinja o diff ao escopo autorizado. Evite abstrações prematuras e refatorações
  por preferência pessoal. Corrija as causas dos erros sem silenciar verificações.

## Integridade financeira

- Represente dinheiro em centavos inteiros. Use `src/lib/money.ts` para aritmética
  e preserve as verificações de limites e overflow. Formate com `src/lib/format.ts`.
- Trate datas financeiras como datas de calendário `AAAA-MM-DD`, sem hora nem fuso.
  Use `src/lib/dates.ts` e passe a data de referência explicitamente às regras.
- Reconheça a despesa no cartão na data da compra. Trate o pagamento da fatura
  como transferência. Exclua transferências próprias de receitas e despesas.
- Separe previsto de realizado. Evite dupla contagem em compromissos, parcelas
  e recorrências. Preserve a distinção entre ausência de dados e valor zero.
- No dashboard, obtenha os dados por `getDashboardData` no servidor. Mantenha
  `FinanceDataset`, cálculos puros, seletores e o DTO `DashboardData` separados
  da apresentação. As regras não devem importar `demo/`.
- Ao trocar a fonte de dados, teste a equivalência financeira com o cenário
  determinístico usando os mesmos períodos e a mesma data de referência.

## Segurança e privacidade

- Mantenha segredos em variáveis de ambiente. Nunca versione credenciais.
  Use apenas placeholders em `.env.example` e dados fictícios em seeds, testes e exemplos.
- Não exponha dados privados em logs, erros ou respostas desnecessárias ao cliente.
  A ocultação visual mantém os valores no HTML e não controla o acesso aos dados.
- Até validar a autenticação e os controles de segurança necessários, use somente
  dados fictícios e mantenha operações privadas indisponíveis publicamente.
  Para dados privados, derive o `userId` da identidade autenticada no servidor e verifique o
  proprietário em toda leitura e escrita. Nunca confie na identidade enviada pelo cliente.
- Valide entradas externas antes da persistência. Use Zod quando incorporado ao projeto.
- Mantenha desenvolvimento e testes isolados. Não execute testes destrutivos
  sobre dados de desenvolvimento ou de produção.

## Design system e acessibilidade

Consulte o [Design System](docs/DESIGN_SYSTEM.md) e `src/app/globals.css`.

- Preserve a identidade visual, Fraunces, Manrope e os tokens semânticos.
  Não use cores hexadecimais nos componentes. Nos gráficos, use `--chart-*`.
- Reutilize os componentes compartilhados, inclusive `Money` para valores sensíveis.
  Preserve temas, preferências, ocultação de valores e alternativas textuais dos gráficos.
- Mantenha HTML semântico, navegação por teclado, foco visível, contraste WCAG AA,
  responsividade a partir de 360px e respeito a `prefers-reduced-motion`.
- Antes de adicionar componentes shadcn/ui, consulte o ADR-006, simule a alteração
  com `--dry-run` e revise o diff e as dependências.

## Desenvolvimento e validação

- Use `npm run dev` para desenvolvimento e `npm run start` após o build de produção.
- `npm run check` executa `npm run typecheck`, `npm run lint`,
  `npm run format:check` e `npm run test`.
- Execute separadamente `npm run build`, `npm run test:browser`, `npm audit`
  e `npm audit --omit=dev` conforme o escopo.
- Use Vitest em `tests/unit/` para regras puras e renderização estática.
  O Playwright em `tests/browser/` sobe servidores de produção e desenvolvimento.
  A suíte completa roda no Chromium, com cenários representativos em Firefox e WebKit.
- Preserve a cobertura e inclua testes de regressão para mudanças de comportamento.
  Não modifique as expectativas apenas para fazer testes passarem.
- Não rode `npm ci` com o servidor de desenvolvimento ativo na mesma pasta.
  Para testar uma instalação limpa, use uma cópia isolada.

## Versionamento e autonomia

- Trabalhe na branch autorizada. Preserve as alterações locais e não modifique
  `main` diretamente. Não altere o bloco gerenciado pelo Next.js neste arquivo.
- Exija autorização explícita para commits, pushes, merges, tags e pull requests.
  Não avance para outra fase sem aprovação.
- Não execute comandos destrutivos, encerre processos do usuário, instale pacotes
  de sistema, altere configurações globais ou eleve privilégios sem autorização.
- Não atualize dependências fora do escopo nem aplique correções automáticas
  sem autorização. Revise o manifesto e o lockfile após alterações.
- Siga o versionamento semântico. Registre mudanças relevantes no
  [changelog](docs/CHANGELOG.md) seguindo o formato existente.

## Critérios de conclusão

1. Confira o escopo entregue e revise o diff, preservando as alterações preexistentes.
2. Para concluir uma fase, confirme que `npm run check` e `npm run build` passaram.
   Execute também as suítes pertinentes às mudanças.
3. Verifique as invariantes financeiras afetadas e, em alterações de interface,
   revise acessibilidade e responsividade.
4. Atualize a documentação e os ADRs pertinentes dentro do escopo autorizado.
5. Informe em português brasileiro os comandos, resultados reais, riscos e limitações.
   Diferencie verificações aprovadas, pendentes e bloqueadas.
