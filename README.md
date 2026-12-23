# Aurum Finances

O Aurum Finances é uma plataforma de gestão financeira pessoal em português brasileiro. Hoje, o **Aurum Web** oferece um dashboard demonstrativo. O **Aurum Mobile** está no [planejamento](docs/PRODUCT.md#aurum-mobile), com prioridade para Android e publicação futura na Google Play Store. A meta é usar a mesma conta, os mesmos dados e as mesmas regras financeiras nos dois dispositivos.

> 🚧 **Em desenvolvimento.** A versão estável é a **v0.3.0** (Fases 1 a 3). No ciclo da v0.4.0, a infraestrutura local (04-A) e a visão multiplataforma (04-A.7) estão concluídas. Os [contratos financeiros da 04-B.1](docs/ARCHITECTURE.md#adr-020--contratos-e-decisões-de-modelagem-financeira) já estão no [schema Prisma](prisma/schema.prisma) da 04-B.2. A [04-B.3](docs/DATABASE.md#segurança-das-migrations-na-04-b3) isola as contas e verifica leituras da CLI no MySQL descartável. Ainda não há migration nem tabelas financeiras. Veja o [roadmap](docs/ROADMAP.md).

## O que já funciona (v0.3.0)

O **dashboard** (`/dashboard`) mostra um mês financeiro completo a partir de um **cenário demonstrativo fictício** (independe do MySQL e ainda não há login):

- filtro de período na URL (`?period=AAAA-MM`), com meses encerrados, o mês atual (realizado até a data de referência) e um mês futuro (só previsões);
- faixa de atenção com compromissos vencidos e os vencimentos dos próximos 7 dias;
- indicadores (saldo, receitas, despesas e próxima fatura), resultado do mês e posição financeira;
- gráficos interativos (fluxo de seis meses em barras e despesas por categoria em rosca), com tooltips, teclado e alternativa em tabela;
- transações recentes, próximos vencimentos, contas, cartões e metas;
- **ocultação de valores** (privacidade visual em público), temas claro e escuro, layout de 360px a desktop.

Os números vêm de um motor de cálculo em centavos inteiros, com datas sem fuso e sem dupla contagem (cartão, faturas e transferências). Detalhes e limitações em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (ADR-011 a ADR-017).

> A ocultação de valores é **privacidade visual**, não segurança: os valores continuam no HTML da página.

## Stack

| Camada      | Tecnologia                                                          |
| ----------- | ------------------------------------------------------------------- |
| Framework   | Next.js 16 (App Router) + React 19                                  |
| Linguagem   | TypeScript 6 (strict)                                               |
| Estilo      | Tailwind CSS 4, tokens semânticos com dark/light, shadcn/ui (Radix) |
| Ícones      | Lucide                                                              |
| Gráficos    | Recharts 3                                                          |
| Qualidade   | ESLint 9, Prettier 3, Vitest 4, Playwright                          |
| Banco local | MySQL 8.4 LTS, Docker Compose e Prisma ORM 7                        |
| Planejado   | Autenticação (decisão na Fase 05) e validação com Zod               |

As versões e os motivos de cada uma estão em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#adr-003--versões-fixadas-e-incompatibilidades-conhecidas).

## Pré-requisitos

- Node.js **24.x** (ver `.nvmrc`)
- npm 10+
- Git
- Para a infraestrutura local e os testes de integração, Docker Engine e Compose com suporte a `--wait` e `tmpfs` em Linux.

## Como rodar

```bash
git clone https://github.com/JsURN/Aurum-Finances.git
cd Aurum-Finances
npm ci
npm run db:generate
npm run dev
```

A geração do cliente, o dashboard, o build e os testes unitários funcionam sem credenciais e sem MySQL. Consulte o [guia do banco local](docs/DATABASE.md) antes de iniciar os serviços.

Para os testes de navegador, instale os navegadores do Playwright uma vez: `npx playwright install chromium firefox webkit`. Não rode `npm ci` com o `npm run dev` aberto na mesma pasta (no Windows, arquivos nativos em uso fazem a instalação falhar no meio).

Acesse <http://localhost:3000> e use o botão **Acessar plataforma** para entrar nas páginas internas (<http://localhost:3000/dashboard>). O logotipo do menu leva de volta à página inicial. A vitrine do Design System (só em desenvolvimento) fica em <http://localhost:3000/design-system>, e os estados-limite do dashboard (fixtures de teste) em <http://localhost:3000/design-system/dashboard-states>. As duas respondem 404 em produção.

## Scripts

| Script                                    | Descrição                                                        |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `npm run dev`                             | Servidor de desenvolvimento                                      |
| `npm run build`                           | Build de produção                                                |
| `npm run start`                           | Servidor de produção (após o build)                              |
| `npm run lint` / `lint:fix`               | ESLint                                                           |
| `npm run typecheck`                       | Gera os tipos de rota do Next e roda `tsc --noEmit`              |
| `npm run format` / `format:check`         | Prettier                                                         |
| `npm run test` / `test:watch`             | Testes unitários (Vitest)                                        |
| `npm run test:browser`                    | Navegador (Playwright: Chromium + Firefox e WebKit)              |
| `npm run check`                           | typecheck + lint + format:check + test                           |
| `npm run db:up` / `db:down` / `db:status` | Iniciar e parar o desenvolvimento ou consultar os dois serviços  |
| `npm run db:test:up` / `db:test:down`     | Iniciar ou parar o banco descartável de testes                   |
| `npm run db:test:provision`               | Provisionar bancos e contas no serviço descartável já verificado |
| `npm run db:migrate:check`                | Provar leitura da CLI, identidade e isolamento sem migration     |
| `npm run test:db:security`                | Validar as proteções da 04-B.3 em `mysql-test`                   |
| `npm run db:generate` / `db:validate`     | Gerar o Prisma Client ou validar o schema                        |
| `npm run db:check`                        | Verificar o MySQL de desenvolvimento                             |
| `npm run test:integration`                | Executar a suíte exclusiva do banco de testes                    |

## Estrutura

```
src/
├─ app/          rotas, layouts e estilos globais
├─ features/     módulos por domínio (contas, cartões, metas…)
├─ components/   UI compartilhada (ui/, brand/)
├─ lib/          utilitários transversais
└─ config/       configuração do site e da navegação
tests/           unit/, integration/, operations/ (Vitest) e browser/ (Playwright)
docs/            produto, arquitetura, design system, roadmap, changelog
```

## Documentação

- [Produto](docs/PRODUCT.md)
- [Arquitetura e ADRs](docs/ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Roadmap](docs/ROADMAP.md)
- [Changelog](docs/CHANGELOG.md)
- [Banco local](docs/DATABASE.md)
- [Instruções para o Codex](AGENTS.md) e [Claude Code](CLAUDE.md)

## Princípios de engenharia

- Valores monetários em **centavos inteiros**, nunca em ponto flutuante.
- Nenhuma despesa contada duas vezes (cartão, parcelas, transferências).
- Isolamento estrito dos dados entre usuários.
- Acessibilidade (WCAG AA), segurança e responsividade desde o início.
