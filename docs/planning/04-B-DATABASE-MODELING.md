# Aurum Finances · Planejamento técnico da Fase 04-B

**Modelagem financeira, integridade referencial e isolamento por proprietário**

> **04-B.1 — contratos formalizados no [ADR-020](../ARCHITECTURE.md#adr-020--contratos-e-decisões-de-modelagem-financeira).** A aprovação cobre o modelo lógico e as diretrizes operacionais. A 04-B.1 foi aceita. A 04-B.2 implementou o [schema](../../prisma/schema.prisma) e [verificou a tipagem do Client](../DATABASE.md#schema-financeiro-da-04-b2). O SQL da seção 10 permanece uma proposta para a 04-B.4.

Análise original de 17 de dezembro de 2026 em `06e5aba` · Revisão documental da 04-B.1 sobre `91dc34c` · Branch `feature/database`

## 1. Resumo executivo

**Evidência preliminar** — é possível representar o cenário atual com sete entidades, um lançamento por movimento e uma identidade de domínio independente de login. A CLI do Prisma 7.10.1 aceitou em memória o texto da seção 9. O motor existente reproduziu 13 períodos sem acessar o banco.

**Decidido na 04-B.1** — os seis tipos financeiros pertencem a `User`. A chave primária inclui o proprietário e cada classificação referencia também o fluxo da categoria. A quitação individual é provisória. Ver as [decisões e seus limites](#27-decisões-da-04-b1).

**PENDENTE** — teste real do DDL, ensaio de concorrência, medição de espaço sob carga e regressão com banco. A 04-C continua responsável pela equivalência de dados persistidos. A 05 decide identidade de acesso. As validações preliminares registradas aqui são históricas.

**Escopo** — a credencial operacional continua limitada à leitura. A 04-B.1 não autoriza provisionamento, implementação ou implantação.

## 2. Estado do repositório e evidência

| Verificação               | Resultado                                                                                                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Origem e branch           | `JsURN/Aurum-Finances`, `feature/database`                                                                                                                                                              |
| HEAD e rastreamento local | `06e5abac0d1692caf59363f8d53223c011e0dc40`, mesma referência local de `origin/feature/database`, sem fetch                                                                                              |
| Estado inicial            | Árvore limpa. A tag estável é `v0.3.0` e o ciclo planejado é `v0.4.0`                                                                                                                                   |
| Ambiente observado        | Node.js 24.24.0, Next.js 16.4.6, React 19.3.0, TypeScript 6.0.3, Prisma CLI, Client e adapter 7.10.1                                                                                                    |
| Infraestrutura declarada  | MySQL Community 8.4.13.1 LTS em Compose. Desenvolvimento em loopback 3306 com volume e testes em 3307 com tmpfs de 512 MiB. Sem consulta aos serviços                                                   |
| Schema e conexão          | Generator ESM `prisma-client` em `src/generated/prisma`, datasource MySQL, sem modelos. `prisma.config.ts` só informa o caminho do schema. A fábrica usa adapter MariaDB, RSA local e bloqueia produção |
| Histórico informado       | 494 unitários + 160 navegador + 4 integração + 6 operacionais = 664. Últimas auditorias informadas sem vulnerabilidades. Nenhuma dessas verificações foi repetida como suíte                            |
| Decisões                  | ADR-001 a ADR-019 presentes. Aplicam-se especialmente 001, 002, 005, 010 a 015 e 017 a 019. Preservar overrides do ADR-018                                                                              |

A tabela retrata a análise original. A indicação da 04-A.7 foi corrigida no [roadmap](../ROADMAP.md#fase-4--banco-de-dados) na revisão da 04-B.1.

**Inspeções realizadas** — `git status --short --branch`, `git rev-parse HEAD`, `git log`, `git diff`, consulta a tags, manifesto, lockfile, AGENTS, README, documentos de produto, roadmap, arquitetura, operação do banco, organização das features e guia local do Next.js sobre segurança de dados. Inspeção dos tipos, demo, funções, seletores, testes unitários e infraestrutura. Apenas dados fictícios foram processados.

Links de referência apontam ao commit analisado. [Arquitetura](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/docs/ARCHITECTURE.md) · [Banco local](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/docs/DATABASE.md) · [Roadmap](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/docs/ROADMAP.md).

## 3. O que o domínio efetivamente usa

### Fonte e fronteira

[FinanceDataset](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/types/finance.ts) contém metadados temporais e seis coleções. [DashboardData](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/types/dashboard.ts) é uma projeção serializável. [getDashboardData](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/queries/get-dashboard-data.ts) é `server-only` e usa `React.cache`. Ele normaliza o parâmetro, obtém o dataset demonstrativo, resolve o período e chama `buildDashboard`. A 04-B preserva esse caminho.

Hoje ambos os tipos fixam `source: "demo"`. Na 04-C decidir se `source` identifica o cenário ou a origem física. Se representar a origem física, ampliar os tipos de forma explícita e comparar a diferença de metadado separadamente. Não rotular dados privados como demonstração. Validar a identidade no servidor antes de futuras leituras privadas. O escopo de qualquer cache privado deve considerar identidade, período e referência pertinentes.

### Cenário medido em memória

O [gerador](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/demo/build-demo-dataset.ts) expande regras mensais, exceções, avulsos, previsões e pagamentos de fatura. A futura carga deverá consumir a saída determinística. Não persistir as regras geradoras como recorrências reais.

| Conjunto     | Contagem | Maior ID observado |
| ------------ | -------: | -----------------: |
| Contas       |        4 |                 13 |
| Cartões      |        2 |                 12 |
| Categorias   |       12 |                 17 |
| Lançamentos  |      360 |                 39 |
| Compromissos |       90 |                 34 |
| Metas        |        2 |                 14 |

Há 26 receitas, 105 despesas em conta, 171 compras no cartão, 35 transferências e 23 pagamentos de fatura. Dos 90 compromissos, 80 apontam para 80 lançamentos distintos. Todos os 80 coincidem em fluxo, categoria, conta e valor no cenário. Dez estão pendentes. A conta de energia de novembro está vencida. O cenário não estabelece que toda quitação real ocorrerá no vencimento ou pelo valor exato previsto.

A referência é `2026-11-26`, o histórico começa em `2025-12-01` e a cobertura vai de `2025-12` a `2026-12`. O saldo inicial vale em `2025-11-30`. A cobertura inclui um mês futuro. A meta de viagem vence em `2027-07`, fora da navegação. Usar o menor ou maior lançamento para inferir cobertura ou início do histórico perderia informação.

### Referência para a futura equivalência

Valores em centavos obtidos do motor atual, via Node em memória. A última coluna conta os itens de `upcoming`. O zero do resultado futuro acompanha o status `future` e a interface indica ausência de realização.

| Período |   Saldo | Patrimônio | Resultado | Vencimentos |
| ------- | ------: | ---------: | --------: | ----------: |
| 2025-12 | 2229795 |    1884770 |     91770 |           8 |
| 2026-01 | 2328481 |    2132451 |    247681 |           9 |
| 2026-02 | 2665893 |    2451503 |    319052 |           9 |
| 2026-03 | 2869122 |    2646112 |    194609 |           9 |
| 2026-04 | 3112717 |    2870347 |    224235 |           9 |
| 2026-05 | 3342260 |    3104160 |    233813 |           9 |
| 2026-06 | 3702026 |    3429036 |    324876 |           9 |
| 2026-07 | 3902293 |    3390283 |    -38753 |           9 |
| 2026-08 | 3860320 |    3669490 |    279207 |           9 |
| 2026-09 | 4275909 |    4065409 |    395919 |           9 |
| 2026-10 | 4497780 |    4275680 |    210271 |          10 |
| 2026-11 | 4765415 |    4525180 |    249500 |          11 |
| 2026-12 | 4765415 |    4525180 |         0 |          12 |

A 04-C deve comparar o DTO completo, inclusive IDs, ordem, datas, nulos, status, percentuais e agrupamentos. Essa tabela é um controle adicional. Os resultados esperados devem continuar vindo da fonte determinística. Os [testes de cenário](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/tests/unit/dashboard/demo-scenario.test.ts) também cobrem julho negativo, agosto com saldo em queda apesar do resultado positivo, outubro encerrado, novembro parcial e dezembro futuro.

## 4. Matriz de correspondência

A matriz relaciona o [contrato do motor](../../src/features/dashboard/types/finance.ts) às sete entidades do ADR-020. Cada coleção financeira usa `(userId, id)` na persistência. O adaptador só reconstrói IDs simples depois de delimitar um único proprietário. O início do histórico é explícito. O mapeamento em `User.historyStart` segue a proposta da seção 6.

| Contrato atual                              | Persistência prevista | Reconstrução e cuidado                                                                                                |
| ------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Proprietário implícito da demo              | `User.id`             | Um usuário fictício da futura carga. A identidade de quem acessa virá da sessão verificada na 05                      |
| `historyStart`                              | `User.historyStart`   | Dia civil em `DATE`. O saldo inicial vale na véspera, independentemente da data do cadastro                           |
| `source`, `asOf`, `coverage.start/end`      | Contexto da consulta  | Na 04-C usar a configuração explícita do cenário. Futuramente referência do servidor e política de cobertura da fonte |
| `accounts[]: Account`                       | `FinancialAccount`    | `id, name, kind, institution, openingBalanceCents`. Preservar sinal e nulo                                            |
| `cards[]: CreditCard`                       | `CreditCard`          | `id, name, limitCents, closingDay, dueDay, paymentAccountId`                                                          |
| `categories[]: Category`                    | `Category`            | `id, name, flow`. Traduzir os enums do Client para os literais existentes                                             |
| `TransactionBase`                           | `Transaction`         | `id, date, description, amountCents` e discriminador `kind`. A data é civil                                           |
| `IncomeTransaction`                         | `income`              | `accountId, categoryId` e `categoryFlow=income`                                                                       |
| `ExpenseTransaction.payment.method=account` | `expense`             | `accountId, categoryId` e `categoryFlow=expense`. Montar `payment` com a conta                                        |
| `ExpenseTransaction.payment.method=card`    | `expense`             | `cardId, categoryId` e `categoryFlow=expense`. Montar `payment` com o cartão                                          |
| `TransferTransaction`                       | `transfer`            | `fromAccountId, toAccountId` distintos. Uma linha, dois efeitos                                                       |
| `InvoicePaymentTransaction`                 | `invoice-payment`     | `fromAccountId, cardId, invoiceDueDate`. A data efetiva fica em `date`                                                |
| `commitments[]: Commitment`                 | `Commitment`          | `id, description, dueDate, amountCents, flow, categoryId, accountId, settledByTransactionId` (0..1 por lançamento)    |
| `goals[]: Goal`                             | `Goal`                | `id, name, targetCents, deadline, accountId`. Prazo em `CHAR(7)` no formato `AAAA-MM`                                 |
| `InvoiceState` e `InvoiceSummary`           | Derivados             | Ciclos por cartão, compras e pagamentos até o corte. ID de exibição formado por cartão e vencimento                   |
| `period, navigation`                        | Derivados             | Cobertura, mês pedido e referência. Período inválido ou repetido recebe o mês padrão limitado à cobertura             |
| `summary, cashFlow, categories`             | Derivados             | Saldos, patrimônio, resultado, previsão, comparativos, janela de seis meses e até seis grupos de categoria            |
| `recentTransactions`                        | Derivado              | Total do período e seis primeiros por data decrescente e ID crescente                                                 |
| `upcoming, attention`                       | Derivados             | Pendências e faturas com valor aberto. Vencidos, hoje e próximos sete dias são avaliados no corte                     |
| `position`                                  | Derivado              | Saldos, utilização dos cartões, disponibilidade, progresso das metas, nomes e prazos                                  |

**Ordem e integridade da leitura** — `position` conserva a ordem de entrada. Na 04-C, ordenar contas, cartões e metas pela ordem explícita de IDs do cenário no adaptador da fixture e ordenar lançamentos e compromissos por data e ID como no gerador. Para dados reais definir ordem estável própria. Não depender da ordem física de inserção. Os seletores mantêm o desempate de categorias por nome em pt-BR e ID. Preservar o ID sintético `other` e o formato `cardId:dueDate` sem colisões com novos IDs.

## 5. Estratégia de identificadores

| Opção                   | Tamanho e índice                                                                                          | Uso, estabilidade e custo                                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BIGINT AUTO_INCREMENT` | 8 bytes, inserção localizada                                                                              | Maduro, compacto e simples no banco. Exige converter para strings no domínio, mapear os IDs da demo e evitar inferências por sequência na API. O escopo por usuário precisaria de chave adicional ou outra organização da PK |
| UUIDv4                  | 16 bytes binários ou 36 caracteres                                                                        | Criação distribuída e sem ordem temporal. Inserções dispersas e representação binária exige codec                                                                                                                            |
| UUIDv7                  | Mesmo tamanho do v4                                                                                       | Prefixo temporal favorece localidade dentro de cada usuário. Revela horário aproximado. Não representa data financeira, sequência estrita nem segredo                                                                        |
| CUID2                   | [Tipicamente 24 caracteres](https://github.com/paralleldrive/cuid2), tamanho a confirmar conforme gerador | Suporte `cuid(2)` no Prisma, boa ergonomia para URLs. Sem ordenação temporal e com convenção de geração menos interoperável que UUID                                                                                         |

**Mecanismo proposto para os IDs aprovados** — gerar UUIDv7 pelo Prisma com `@default(uuid(7))` em todos os modelos. Usar `VARCHAR(48)` em IDs e referências, com a mesma collation binária `utf8mb4_0900_bin` nas colunas de identificação. Admite os 39 caracteres já observados, evita codificar IDs binários e conserva a ordem dos identificadores ASCII do cenário. Preservar IDs predefinidos da demonstração apenas em fluxos internos controlados. Para novos registros, exigir o formato canônico minúsculo. A coluna sozinha não valida o formato. Um insert SQL direto precisa fornecer ID. Os tamanhos de texto diferem do tamanho total do índice.

`User.id` é global. Para os seis filhos, a chave de acesso é `(userId,id)`. `id` isolado pode se repetir entre usuários. O servidor acrescenta o escopo autenticado até quando o cliente conhece um UUID válido. A chave composta dispensa seis índices únicos adicionais sobre esses pares, mas amplia índices secundários do InnoDB. Medir antes de migrar para IDs binários. Não criar um segundo ID público agora.

Fontes oficiais sobre [geração de IDs no Prisma](https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference#uuid), [UUIDv7 na RFC 9562](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7), [índices do InnoDB](https://dev.mysql.com/doc/refman/8.4/en/innodb-index-types.html) e [collations binárias](https://dev.mysql.com/doc/refman/8.4/en/charset-binary-collations.html).

## 6. Dicionário de dados das sete entidades

Todos os campos são obrigatórios e sem valor implícito, salvo `?`, que indica coluna anulável com ausência representada por `NULL`, ou padrão indicado explicitamente. Tipos de relação no Prisma são campos de navegação, sem coluna extra. Nomes físicos de tabelas e colunas aparecem no schema da seção 9. Os limites de texto são propostas de armazenamento. A entrada deve rejeitar excesso sem truncar descrições.

### Campos comuns

| Campo                                     | Prisma e MySQL             | Justificativa e padrão                                                     |
| ----------------------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| `id`                                      | `String` → `VARCHAR(48)`   | Chave estável. Padrão do Prisma UUIDv7                                     |
| `userId` nos seis filhos                  | `String` → `VARCHAR(48)`   | Proprietário obrigatório, primeira parte da PK e FK direta para `users.id` |
| `createdAt`                               | `DateTime` → `DATETIME(3)` | Instante da criação. Padrão `now()` em sessão UTC                          |
| `updatedAt`                               | `DateTime` → `DATETIME(3)` | Padrão `now()` e atualização pelo Prisma com `@updatedAt`                  |
| `name` em conta, cartão, categoria e meta | `String` → `VARCHAR(120)`  | Rótulo visível. Não há unicidade por nome                                  |
| `description` em lançamento e compromisso | `String` → `VARCHAR(255)`  | Texto do movimento ou previsão. Permitir descrições repetidas              |

### Campos específicos e responsabilidade

| Entidade                     | Campos Prisma → MySQL                                                                                                 | Responsabilidade e invariantes                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`                       | `historyStart: DateTime → DATE`                                                                                       | Raiz de propriedade. Fixa o início do histórico completo. O identificador interno basta para a identificação básica. Sem nome pessoal, e-mail, senha, sessão ou vínculo OAuth antecipado |
| `FinancialAccount`           | `kind: AccountKind → ENUM`, `institution: String? → VARCHAR(120)`, `openingBalanceCents: BigInt → BIGINT`             | Conta do patrimônio. Tipo corrente, poupança ou dinheiro. Instituição pode faltar, inclusive em fixtures de poupança. Saldo inicial explícito, negativo, zero ou positivo                |
| `CreditCard`                 | `limitCents: BigInt → BIGINT`, `closingDay, dueDay: Int → TINYINT UNSIGNED`, `paymentAccountId: String → VARCHAR(48)` | Limite não negativo, dias de 1 a 31 e conta habitual de pagamento. A conta efetiva fica no lançamento                                                                                    |
| `Category`                   | `flow: Flow → ENUM`                                                                                                   | Classifica receita ou despesa. A chave única adicional vincula o fluxo aos consumidores                                                                                                  |
| `Transaction`                | `kind: TransactionKind → ENUM`, `date: DateTime → DATE`, `amountCents: BigInt → BIGINT`                               | Fato realizado. Data da operação e valor positivo. O tipo determina o sentido                                                                                                            |
| `Transaction`, classificação | `categoryId: String? → VARCHAR(48)`, `categoryFlow: Flow? → ENUM`                                                     | Par presente só para receita ou despesa. A redundância controlada do fluxo permite uma FK que valida a categoria sem trigger                                                             |
| `Transaction`, instrumentos  | `accountId, fromAccountId, toAccountId, cardId: String? → VARCHAR(48)`, `invoiceDueDate: DateTime? → DATE`            | Os papéis são distintos. A matriz da seção 14 define quando cada referência é obrigatória, inclusive vencimento da fatura paga                                                           |
| `Commitment`                 | `dueDate: DateTime → DATE`, `amountCents: BigInt → BIGINT`, `flow: Flow → ENUM`                                       | Previsão de entrada ou saída com vencimento e valor positivo                                                                                                                             |
| `Commitment`, vínculos       | `categoryId, accountId: String → VARCHAR(48)`, `settledByTransactionId: String? → VARCHAR(48)`                        | Classificação e conta previstas. Vínculo opcional ao lançamento efetivo. Nenhuma flag de pagamento armazenada                                                                            |
| `Goal`                       | `targetCents: BigInt → BIGINT`, `deadline: String → CHAR(7)`, `accountId: String → VARCHAR(48)`                       | Alvo não negativo, mês civil de prazo e conta cujo saldo determina o progresso. Zero representa ausência de alvo                                                                         |

**Identidade futura** — na 05, uma conta de acesso ou associação de provedor pode referenciar `User.id`. A unicidade de emissor e sujeito verificados pertence a essa associação. Uma troca de provedor não altera IDs financeiros. `historyStart` exige uma política explícita de inicialização no primeiro uso financeiro. Se a 05 precisar criar identidades sem histórico definido, rever a obrigatoriedade antes da integração. Nunca deduzir esse dia do timestamp de login.

## 7. Diagrama ER

O diagrama reflete o schema da 04-B.2. Cada relação financeira inclui `userId`. As seis referências diretas a `User` e as dez entre registros financeiros usam `Restrict` na atualização e na exclusão. As duas referências a `Category` incluem o fluxo. As chaves e os índices ainda não foram criados no MySQL.

```mermaid
erDiagram
  User ||--o{ FinancialAccount : possui
  User ||--o{ CreditCard : possui
  User ||--o{ Category : possui
  User ||--o{ Transaction : possui
  User ||--o{ Commitment : possui
  User ||--o{ Goal : possui
  FinancialAccount ||--o{ CreditCard : pagamento_habitual
  FinancialAccount o|--o{ Transaction : movimentacao_direta
  FinancialAccount o|--o{ Transaction : origem
  FinancialAccount o|--o{ Transaction : destino
  CreditCard o|--o{ Transaction : compra_ou_pagamento
  Category o|--o{ Transaction : classifica
  FinancialAccount ||--o{ Commitment : conta_prevista
  Category ||--o{ Commitment : classifica
  Transaction o|--o| Commitment : quita
  FinancialAccount ||--o{ Goal : referencia
  User {
    string id PK
    date historyStart
  }
  FinancialAccount {
    string userId PK,FK
    string id PK
    string name
    enum kind
    string institution
    bigint openingBalanceCents
  }
  CreditCard {
    string userId PK,FK
    string id PK
    string name
    bigint limitCents
    int closingDay
    int dueDay
    string paymentAccountId FK
  }
  Category {
    string userId PK,FK
    string id PK
    string name
    enum flow
  }
  Transaction {
    string userId PK,FK
    string id PK
    enum kind
    date date
    string description
    bigint amountCents
    string categoryId FK
    enum categoryFlow FK
    string accountId FK
    string fromAccountId FK
    string toAccountId FK
    string cardId FK
    date invoiceDueDate
  }
  Commitment {
    string userId PK,FK
    string id PK
    string description
    date dueDate
    bigint amountCents
    enum flow FK
    string categoryId FK
    string accountId FK
    string settledByTransactionId FK
  }
  Goal {
    string userId PK,FK
    string id PK
    string name
    bigint targetCents
    string deadline
    string accountId FK
  }
```

## 8. Cardinalidades e vínculos

- Um usuário pode ter zero ou muitos registros de cada tipo financeiro. Cada registro pertence a um único usuário.
- Uma conta pode pagar muitos cartões, sustentar muitas metas e ser usada em muitos compromissos. Cada cartão, meta ou compromisso referencia uma conta obrigatória.
- Cada papel de conta, cartão ou categoria no lançamento admite zero ou uma referência. No sentido inverso, o pai aceita muitos movimentos. A combinação depende do tipo.
- Uma categoria classifica muitos lançamentos e compromissos. O fluxo é parte da referência e obrigatório em cada classificação.
- Um compromisso admite zero ou uma quitação e cada lançamento quita no máximo um compromisso. A regra é provisória. Antes de admitir quitação em grupo, revisar a cardinalidade e a conciliação dos valores. A [validação da unicidade opcional](../DATABASE.md#prisma-e-quitação-individual) passou na geração e na tipagem. A execução no MySQL permanece pendente.
- O modelo prevê 16 FKs. Seis diretas para o usuário e dez entre registros financeiros. As FKs que chegam a categorias incluem também o fluxo. Todas devem usar `RESTRICT` para exclusões e alterações de chaves referenciadas.

## 9. Schema Prisma integral proposto

**Ensaio preliminar do planejamento.** O comando `prisma validate --schema /dev/stdin` leu o bloco em um descritor anônimo em memória, com saída 0. Não houve arquivo de schema novo, geração de cliente nem DDL. Essa checagem não demonstra o comportamento das escritas, das consultas relacionais ou do MySQL.

```prisma
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "esm"
}

datasource db {
  provider     = "mysql"
  relationMode = "foreignKeys"
}

enum AccountKind {
  CHECKING @map("checking")
  SAVINGS  @map("savings")
  CASH     @map("cash")
}

enum Flow {
  INCOME  @map("income")
  EXPENSE @map("expense")
}

enum TransactionKind {
  INCOME          @map("income")
  EXPENSE         @map("expense")
  TRANSFER        @map("transfer")
  INVOICE_PAYMENT @map("invoice-payment")
}

model User {
  id           String   @id @default(uuid(7)) @db.VarChar(48)
  historyStart DateTime @map("history_start") @db.Date
  createdAt    DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt    DateTime @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  accounts     FinancialAccount[]
  cards        CreditCard[]
  categories   Category[]
  transactions Transaction[]
  commitments  Commitment[]
  goals        Goal[]

  @@map("users")
}

model FinancialAccount {
  userId              String      @map("user_id") @db.VarChar(48)
  id                  String      @default(uuid(7)) @db.VarChar(48)
  name                String      @db.VarChar(120)
  kind                AccountKind
  institution         String?     @db.VarChar(120)
  openingBalanceCents BigInt      @map("opening_balance_cents") @db.BigInt
  createdAt           DateTime    @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt           DateTime    @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  user         User          @relation(fields: [userId], references: [id], onDelete: Restrict, onUpdate: Restrict)
  cards        CreditCard[]
  direct       Transaction[] @relation("Direct")
  outgoing     Transaction[] @relation("Origin")
  incoming     Transaction[] @relation("Destination")
  commitments  Commitment[]
  goals        Goal[]

  @@id([userId, id])
  @@map("financial_accounts")
}

model CreditCard {
  userId           String   @map("user_id") @db.VarChar(48)
  id               String   @default(uuid(7)) @db.VarChar(48)
  name             String   @db.VarChar(120)
  limitCents       BigInt   @map("limit_cents") @db.BigInt
  closingDay       Int      @map("closing_day") @db.UnsignedTinyInt
  dueDay           Int      @map("due_day") @db.UnsignedTinyInt
  paymentAccountId String   @map("payment_account_id") @db.VarChar(48)
  createdAt        DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt        DateTime @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  user           User             @relation(fields: [userId], references: [id], onDelete: Restrict, onUpdate: Restrict)
  paymentAccount FinancialAccount @relation(fields: [userId, paymentAccountId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)
  transactions   Transaction[]

  @@id([userId, id])
  @@index([userId, paymentAccountId])
  @@map("credit_cards")
}

model Category {
  userId    String   @map("user_id") @db.VarChar(48)
  id        String   @default(uuid(7)) @db.VarChar(48)
  name      String   @db.VarChar(120)
  flow      Flow
  createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt DateTime @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  user         User @relation(fields: [userId], references: [id], onDelete: Restrict, onUpdate: Restrict)
  transactions Transaction[]
  commitments  Commitment[]

  @@id([userId, id])
  @@unique([userId, id, flow])
  @@map("categories")
}

model Transaction {
  userId         String          @map("user_id") @db.VarChar(48)
  id             String          @default(uuid(7)) @db.VarChar(48)
  kind           TransactionKind
  date           DateTime        @map("occurred_on") @db.Date
  description    String          @db.VarChar(255)
  amountCents    BigInt          @map("amount_cents") @db.BigInt
  categoryId     String?         @map("category_id") @db.VarChar(48)
  categoryFlow   Flow?           @map("category_flow")
  accountId      String?         @map("account_id") @db.VarChar(48)
  fromAccountId  String?         @map("from_account_id") @db.VarChar(48)
  toAccountId    String?         @map("to_account_id") @db.VarChar(48)
  cardId         String?         @map("card_id") @db.VarChar(48)
  invoiceDueDate DateTime?       @map("invoice_due_date") @db.Date
  createdAt      DateTime        @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt      DateTime        @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  user        User              @relation(fields: [userId], references: [id], onDelete: Restrict, onUpdate: Restrict)
  category    Category?         @relation(fields: [userId, categoryId, categoryFlow], references: [userId, id, flow], onDelete: Restrict, onUpdate: Restrict)
  account     FinancialAccount? @relation("Direct", fields: [userId, accountId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)
  fromAccount FinancialAccount? @relation("Origin", fields: [userId, fromAccountId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)
  toAccount   FinancialAccount? @relation("Destination", fields: [userId, toAccountId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)
  card        CreditCard?       @relation(fields: [userId, cardId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)
  settlement  Commitment?

  @@id([userId, id])
  @@index([userId, date])
  @@index([userId, categoryId, categoryFlow])
  @@index([userId, accountId])
  @@index([userId, fromAccountId])
  @@index([userId, toAccountId])
  @@index([userId, cardId])
  @@map("transactions")
}

model Commitment {
  userId                 String   @map("user_id") @db.VarChar(48)
  id                     String   @default(uuid(7)) @db.VarChar(48)
  description            String   @db.VarChar(255)
  dueDate                DateTime @map("due_date") @db.Date
  amountCents            BigInt   @map("amount_cents") @db.BigInt
  flow                   Flow
  categoryId             String   @map("category_id") @db.VarChar(48)
  accountId              String   @map("account_id") @db.VarChar(48)
  settledByTransactionId String?  @map("settled_by_transaction_id") @db.VarChar(48)
  createdAt              DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt              DateTime @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  user      User             @relation(fields: [userId], references: [id], onDelete: Restrict, onUpdate: Restrict)
  account   FinancialAccount @relation(fields: [userId, accountId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)
  category  Category         @relation(fields: [userId, categoryId, flow], references: [userId, id, flow], onDelete: Restrict, onUpdate: Restrict)
  settledBy Transaction?     @relation(fields: [userId, settledByTransactionId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)

  @@id([userId, id])
  @@unique([userId, settledByTransactionId])
  @@index([userId, accountId])
  @@index([userId, categoryId, flow])
  @@index([userId, dueDate])
  @@map("commitments")
}

model Goal {
  userId      String   @map("user_id") @db.VarChar(48)
  id          String   @default(uuid(7)) @db.VarChar(48)
  name        String   @db.VarChar(120)
  targetCents BigInt   @map("target_cents") @db.BigInt
  deadline    String   @db.Char(7)
  accountId   String   @map("account_id") @db.VarChar(48)
  createdAt   DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt   DateTime @default(now()) @updatedAt @map("updated_at") @db.DateTime(3)

  user    User             @relation(fields: [userId], references: [id], onDelete: Restrict, onUpdate: Restrict)
  account FinancialAccount @relation(fields: [userId, accountId], references: [userId, id], onDelete: Restrict, onUpdate: Restrict)

  @@id([userId, id])
  @@index([userId, accountId])
  @@map("goals")
}
```

A [referência de chaves compostas do Prisma](https://www.prisma.io/docs/orm/v7/prisma-client/special-fields-and-types/working-with-composite-ids-and-constraints) descreve o uso dos seletores compostos. Na 04-B.2, o Client gerado expôs o seletor `userId_id`, os três enums e os dois sentidos da quitação opcional. Conferir no MySQL as escritas com `userId` compartilhado. Uma operação aninhada de desconexão não pode tentar anular o proprietário.

## 10. Constraints SQL complementares

**PENDENTE — proposta para revisão da primeira migration.** A [matriz de suporte do Prisma](https://www.prisma.io/docs/orm/v7/reference/database-features) distingue a execução de um `CHECK` no banco de sua expressão em Prisma Schema Language. O fragmento abaixo não foi aplicado. Acrescentar os checks à migration revisada e testar a reprodução completa. Nos `CREATE TABLE` gerados, especificar InnoDB, `utf8mb4` e `COLLATE utf8mb4_0900_bin` em cada coluna de ID e respectiva referência, antes de criar as FKs. Preservar a mesma definição de `ENUM('income','expense')` e collation em todas as colunas de fluxo. Usar a mesma definição nas execuções de criação, shadow e replay.

```sql
ALTER TABLE users
  ADD CONSTRAINT ck_user_history CHECK (history_start >= '1000-01-01');

ALTER TABLE financial_accounts
  ADD CONSTRAINT ck_account_opening
    CHECK (opening_balance_cents BETWEEN -9007199254740991 AND 9007199254740991),
  ADD CONSTRAINT ck_account_kind
    CHECK (kind IN ('checking', 'savings', 'cash'));

ALTER TABLE credit_cards
  ADD CONSTRAINT ck_card_limit CHECK (limit_cents BETWEEN 0 AND 9007199254740991),
  ADD CONSTRAINT ck_card_closing CHECK (closing_day BETWEEN 1 AND 31),
  ADD CONSTRAINT ck_card_due CHECK (due_day BETWEEN 1 AND 31);

ALTER TABLE categories
  ADD CONSTRAINT ck_category_flow CHECK (flow IN ('income', 'expense'));

ALTER TABLE transactions
  ADD CONSTRAINT ck_tx_amount CHECK (amount_cents BETWEEN 1 AND 9007199254740991),
  ADD CONSTRAINT ck_tx_dates CHECK (
    occurred_on >= '1000-01-01'
    AND (invoice_due_date IS NULL OR invoice_due_date >= '1000-01-01')
  ),
  ADD CONSTRAINT ck_tx_shape CHECK (
    CASE kind
      WHEN 'income' THEN
        category_id IS NOT NULL AND category_flow IS NOT NULL
        AND category_flow = 'income' AND account_id IS NOT NULL
        AND from_account_id IS NULL AND to_account_id IS NULL
        AND card_id IS NULL AND invoice_due_date IS NULL
      WHEN 'expense' THEN
        category_id IS NOT NULL AND category_flow IS NOT NULL
        AND category_flow = 'expense'
        AND from_account_id IS NULL AND to_account_id IS NULL
        AND invoice_due_date IS NULL
        AND ((account_id IS NOT NULL AND card_id IS NULL)
          OR (account_id IS NULL AND card_id IS NOT NULL))
      WHEN 'transfer' THEN
        category_id IS NULL AND category_flow IS NULL AND account_id IS NULL
        AND from_account_id IS NOT NULL AND to_account_id IS NOT NULL
        AND from_account_id <> to_account_id
        AND card_id IS NULL AND invoice_due_date IS NULL
      WHEN 'invoice-payment' THEN
        category_id IS NULL AND category_flow IS NULL AND account_id IS NULL
        AND from_account_id IS NOT NULL AND to_account_id IS NULL
        AND card_id IS NOT NULL AND invoice_due_date IS NOT NULL
      ELSE FALSE
    END
  );

ALTER TABLE commitments
  ADD CONSTRAINT ck_commitment_amount CHECK (amount_cents BETWEEN 1 AND 9007199254740991),
  ADD CONSTRAINT ck_commitment_due CHECK (due_date >= '1000-01-01');

ALTER TABLE goals
  ADD CONSTRAINT ck_goal_target CHECK (target_cents BETWEEN 0 AND 9007199254740991),
  ADD CONSTRAINT ck_goal_deadline CHECK (
    CHAR_LENGTH(deadline) = 7
    AND REGEXP_LIKE(deadline, '^[0-9]{4}-(0[1-9]|1[0-2])$')
    AND LEFT(deadline, 4) <> '0000'
  );
```

Um [CHECK do MySQL](https://dev.mysql.com/doc/refman/8.4/en/create-table-check-constraints.html) aceita o resultado desconhecido causado por `NULL`. Por isso as alternativas declaram presença e ausência explicitamente. Também é necessário considerar a [semântica de referências compostas com NULL](https://dev.mysql.com/doc/refman/8.4/en/constraint-foreign-key.html). Só a FK opcional da categoria deixaria passar pares incompletos. A expressão proposta deve rejeitar esses pares.

**Ponto de prova obrigatório** — conferir a [compatibilidade entre checks e FKs](../DATABASE.md#check-e-chaves-estrangeiras-no-mysql-84) na imagem fixada, inclusive após a reprodução da migration. Se houver rejeição, interromper a implantação e revisar a solução sem reduzir a proteção nem conceder privilégios por antecipação.

## 11. Estratégia monetária

`M = 9 007 199 254 740 991` centavos. Usar `BigInt @db.BigInt` assinado. O [BIGINT do MySQL](https://dev.mysql.com/doc/refman/8.4/en/integer-types.html) comporta o intervalo de −2⁶³ a 2⁶³−1. O contrato do motor é mais estreito.

| Campo                         | Intervalo inclusivo         | Interpretação                                                                 |
| ----------------------------- | --------------------------- | ----------------------------------------------------------------------------- |
| Saldo inicial                 | −M a M                      | Aceitar negativo e zero explícitos                                            |
| Limite do cartão              | 0 a M                       | Zero é válido                                                                 |
| Lançamento e compromisso      | 1 a M                       | Magnitude positiva. Tipo ou fluxo determina o sinal                           |
| Alvo da meta                  | 0 a M                       | Zero gera `no-target` com percentual nulo                                     |
| Saldos, variações e agregados | −M a M ao voltar ao domínio | Somar em inteiro de precisão arbitrária e rejeitar resultado fora do contrato |

Na escrita, `assertCents` ou `assertPositiveCents` antes de `BigInt(value)`. Rejeitar frações, NaN, infinito, valores inseguros e conversões permissivas antes de enviar ao servidor SQL. Uma coluna inteira pode receber uma coerção já arredondada. Na leitura usar `toSafeCents` antes de produzir `number`. Os checks individuais não limitam uma soma de várias linhas. Preservar `sumCents`, `addCents`, `subtractCents` e a falha por overflow. Não limitar por saturação um saldo incorreto.

Não arredondar valores financeiros. Preservar maior resto na distribuição de percentuais de categoria, metade afastada de zero na variação e piso no progresso, com barra visual limitada a 0–100. Parcelas e distribuição do resto em centavos pertencem à 07. Formatação em `src/lib/format.ts`. Para a API futura, avaliar strings inteiras canônicas em base 10, por exemplo `"12345"` para R$ 123,45, distinguindo `"0"` de `null`. O [Prisma documenta o tratamento de BigInt](https://www.prisma.io/docs/orm/v7/prisma-client/special-fields-and-types). Não repassar o registro Prisma ao cliente.

## 12. Estratégia temporal

- `User.historyStart`, `Transaction.date`, `Transaction.invoiceDueDate` e `Commitment.dueDate` usam `DateTime @db.Date`. Uma compra vale no dia da compra. Um pagamento vale no dia em que ocorreu e guarda à parte o vencimento que identifica a fatura. Dias de ciclo são inteiros. Fechamento concreto e vencimento calculado não são colunas adicionais.
- `Goal.deadline` conserva `AAAA-MM` em `CHAR(7)`. Validar com `assertYearMonth` e check. Não existe dia de início ou de conclusão da meta no domínio. A data de criação técnica não os substitui. O saldo pode cair novamente depois de atingir o alvo.
- Somente no adaptador, validar com `parseCalendarDate` antes de construir um `Date` em meia-noite UTC via componentes UTC. Ao ler, exigir representação canônica, extrair ano, mês e dia com getters UTC e reconstruir com `toCalendarDate`. Verificar ida e volta. Não usar getters locais, parsing regional ou normalização automática de datas impossíveis.
- `DATETIME(3)` para instantes técnicos. Garantir UTC no servidor e em cada conexão relevante, inclusive CLI e testes. Verificar o valor efetivo da sessão, sem mudar configurações globais. `DATETIME` não registra o fuso. O [Prisma](https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference#updatedat) controla `@updatedAt`, enquanto `now()` usa o banco. Escritas SQL diretas precisam atualizar o instante explicitamente. Milissegundos não garantem unicidade nem ordem total.
- Conferir modo estrito, rejeição de dias e meses zero e ausência de `ALLOW_INVALID_DATES`. Não depender de defaults nem usar `INSERT IGNORE`. Ver [modos SQL](https://dev.mysql.com/doc/refman/8.4/en/sql-mode.html) e [tipos temporais do MySQL](https://dev.mysql.com/doc/refman/8.4/en/datetime.html).

**Faixa aprovada na 04-B.1** — `src/lib/dates.ts` aceita anos 0001–9999. Para a persistência diária, exigir datas civis válidas de 1000 a 9999. Antes de oferecer um período, verificar separadamente se o motor pode calcular a véspera do histórico, os meses anteriores, o próximo ciclo e vencimento e o horizonte de 30 dias. Não normalizar datas inválidas nem aplicar o limite de `DATE` a meses em `CHAR(7)`.

**VALIDADO em JavaScript** — oito datas de 1000 a 9999, incluindo 2000-02-29, 2018-11-04 e virada do ano, em UTC, São Paulo, Kiritimati e Los Angeles. As 32 conversões UTC em memória preservaram o dia. **PENDENTE** — repetir via Prisma, adapter e MySQL. O adapter instalado usa componentes UTC para emitir datas e solicita `dateStrings` nas leituras. A inspeção do código não substitui esse teste.

## 13. Isolamento por proprietário

Um lançamento de A que aponte apenas para uma conta de B não encontra o par `(A, contaDeB)` e deve falhar no InnoDB. Se o mesmo ID existir sob os dois usuários, a FK resolve somente o registro do proprietário do filho. Exigir o mesmo escopo nas buscas, joins, agregações, alterações e exclusões. Na 05 derivar o usuário da identidade verificada. Não aceitar `userId` externo como autorização.

As [regras do MySQL 8.4 para FKs](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html) exigem índices compatíveis em ordem, tipos compatíveis e o mesmo charset e collation para strings relacionadas. Referenciar PKs completas ou a chave única completa de categoria. Não depender de índices não únicos como destino nem alterar `restrict_fk_on_non_standard_key`. Deixar verificações de FK e de checks habilitadas durante o uso e a validação. Conferir o SQL gerado e o catálogo final.

A FK protege vínculos. Ela não protege uma leitura sem filtro, um insert completo sob identidade alheia ou a mudança conjunta de `userId` e de todas as referências em uma folha. Impedir alteração de proprietário e ID no serviço e, para o futuro escritor, limitar permissões de atualização às colunas necessárias. A autorização deve preceder até operações com IDs opacos. Nenhuma operação privada pública antes dos controles de acesso e segurança.

## 14. Invariantes financeiros

Nesta matriz, “sim” significa obrigatório e “—” exige `NULL`. Os campos básicos, o proprietário e os instantes técnicos estão presentes em todos os movimentos.

| Tipo e método       | Categoria e fluxo | Conta direta | Origem | Destino       | Cartão | Vencimento da fatura |
| ------------------- | ----------------- | ------------ | ------ | ------------- | ------ | -------------------- |
| Receita             | income            | sim          | —      | —             | —      | —                    |
| Despesa por conta   | expense           | sim          | —      | —             | —      | —                    |
| Compra no cartão    | expense           | —            | —      | —             | sim    | —                    |
| Transferência       | —                 | —            | sim    | sim, distinta | —      | —                    |
| Pagamento de fatura | —                 | —            | sim    | —             | sim    | sim                  |

**VALIDADO logicamente** — avaliei somente a expressão `CASE` de `ck_tx_shape` com `SELECT` em SQLite em memória, sem criar tabelas. Das 1.600 combinações de tipo, fluxo, presença das seis referências/datas e igualdade das pontas, exatamente as cinco formas acima passaram, sem nenhum resultado `NULL`. Isso testa a lógica booleana. Sintaxe de DDL, coerções, collation, enums e FKs no MySQL seguem pendentes.

| Camada                    | O que garante                                                                                                                          | Limite                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Tipos, enums e `NOT NULL` | Identificação, campos essenciais e representações                                                                                      | A entrada ainda exige validação estrita antes de coerções                               |
| PK e `UNIQUE`             | Identidade no escopo, categoria e fluxo referenciáveis, no máximo um compromisso por lançamento                                        | Não detectam dois pedidos iguais com IDs diferentes                                     |
| FK                        | Existência e mesmo proprietário em todo vínculo, fluxo compatível da categoria                                                         | Não autentica nem verifica fórmulas ou somas                                            |
| `CHECK`                   | Intervalos, ciclo, mês de meta, forma válida de cada movimento e pontas distintas                                                      | Sem consultas a outras linhas e sem regra dinâmica de “hoje”                            |
| Transação InnoDB          | Confirmar ou desfazer em conjunto lançamento e quitação. Leitura consistente de várias tabelas                                         | Exige desenho explícito da concorrência e tratamento do conflito                        |
| Domínio e serviços        | Datas reais, período autorizado, classificação econômica da quitação, fechamento, conferência das somas e efeitos, idempotência futura | A 04-B testa as primitivas e preserva o motor. CRUD e escritas públicas são posteriores |

### Efeitos que a persistência deve preservar

1. Receita aumenta a conta. Despesa por conta a reduz. Compra no cartão entra uma vez nas despesas na data da compra e aumenta a dívida sem mexer no saldo bancário.
2. Transferir entre contas próprias debita uma e credita a outra. O saldo consolidado e o resultado permanecem iguais. Uma única linha evita uma ponta órfã.
3. Pagamento de fatura reduz o saldo da conta e a dívida, sem gerar despesa. A conta habitual do cartão não obriga toda quitação a sair dela. Não criar unicidade por cartão e vencimento. Pagamentos parciais distintos são possíveis.
4. A compra do dia do fechamento fica na fatura seguinte. Cada ciclo vai do fechamento anterior até a véspera do atual. Limitar dia ao fim do mês. Se o dia configurado de vencimento for maior que o de fechamento, vence no mesmo mês, senão no próximo. Dias iguais são válidos. Conferir no serviço o vínculo entre cartão e vencimento de uma fatura possível. Impedir alterações retroativas de ciclo que reclassifiquem compras sem política aprovada na 07.
5. O [motor de faturas](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/lib/invoices.ts) limita o restante a zero. O [razão](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/lib/ledger.ts) subtrai pagamentos integralmente e a [posição](https://github.com/JsURN/Aurum-Finances/blob/06e5aba/src/features/dashboard/selectors/position.ts) limita a utilização mínima a zero. Uma compra de 20.000 e pagamento de 25.000 podem produzir restante 0, dívida líquida −5.000 e utilização 0. Registrar a divergência como comportamento provisório, sem modelar crédito, bloquear excedentes por SQL ou modificar a regra antes da 07.
6. O compromisso é previsão até existir a transação referenciada com data menor ou igual ao corte. Antecipação e atraso são permitidos. A FK proposta valida existência e proprietário. Ela não confere se o lançamento é receita ou despesa compatível. Antes da escrita real, validar a natureza e a correspondência de conta e categoria, e decidir como tratar diferenças de valor. A coincidência de datas e valores na demonstração não impõe igualdade na persistência. Se a política futura exigir igualdade rígida de conta e categoria, reavaliar uma chave de destino ampliada. Evitar fixar essa política por inferência.
7. Quitação concorrente requer uma transação curta. Criar o movimento e vincular o compromisso do proprietário somente se o vínculo ainda estiver nulo. Se nenhuma linha for atualizada, desfazer toda a tentativa, inclusive o movimento. Testar dois escritores. A unicidade inversa, isolada, não resolve uma disputa de dois lançamentos para o mesmo compromisso.
8. Meta deriva do saldo da conta no corte. Saldo negativo, progresso acima de 100%, limite zero e disponibilidade negativa não se tornam erros por causa das características da demo. Não persistir progresso, saldo corrente, rótulo de atraso ou situação de fatura.

## 15. Exclusão e ciclo de vida

| Opção                     | Política proposta                                                                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RESTRICT`                | Padrão explícito nas 16 FKs, tanto para excluir quanto para alterar a chave do pai. Conta com dependentes, categoria em uso, cartão com movimentos, lançamento que quita previsão e usuário com dados ficam protegidos |
| `NO ACTION`               | Equivalente imediato no InnoDB. Preferir uma grafia única e explícita                                                                                                                                                  |
| `CASCADE`                 | Rejeitar para dados financeiros. Um comando sobre o usuário não deve apagar o histórico automaticamente                                                                                                                |
| `SET NULL`                | Rejeitar. Perde vínculos, pode reabrir previsões e conflita com o componente obrigatório `userId`                                                                                                                      |
| Arquivamento e inativação | Avaliar na 06 para impedir novos usos de contas e categorias mantendo o histórico, e na 07 para cartões                                                                                                                |
| Exclusão lógica           | Sem `deletedAt` generalizado. Só introduzir se houver requisitos concretos de auditoria, restauração ou sincronização                                                                                                  |

`RESTRICT` não impede apagar uma folha, como um lançamento sem dependentes. Manter as contas operacionais sem DELETE. Projetar as correções financeiras antes de disponibilizar CRUD. Distinguir encerramento de uma conta financeira da eliminação da identidade de acesso e dos dados da pessoa. A futura exclusão de usuário exige identidade verificada, revogação, política de retenção, tratamento de backups, ordem de dependências e validação jurídica. Sem declaração de conformidade.

## 16. Índices e consultas

| Tabela           | Índice lógico                                                           | Justificativa                                                                                            |
| ---------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `users`          | PK `id`                                                                 | Identidade única                                                                                         |
| Seis financeiras | PK `(userId,id)`                                                        | Listar por proprietário, localizar o registro, apoiar sua FK direta e receber referências compostas      |
| `credit_cards`   | `(userId,paymentAccountId)`                                             | FK e cartões vinculados à conta                                                                          |
| `categories`     | UNIQUE `(userId,id,flow)`                                               | Apesar de a PK já identificar a categoria, a FK de três partes exige uma chave única de destino completa |
| `transactions`   | `(userId,date)`                                                         | Intervalos, leitura acumulada até o corte, comparação e fluxo mensal                                     |
| `transactions`   | `(userId,accountId)`, `(userId,fromAccountId)` e `(userId,toAccountId)` | Uma FK para cada papel de conta. O segundo campo difere em cada índice                                   |
| `transactions`   | `(userId,cardId)`                                                       | FK de compras e pagamentos por cartão                                                                    |
| `transactions`   | `(userId,categoryId,categoryFlow)`                                      | FK completa e seleção por categoria                                                                      |
| `commitments`    | `(userId,dueDate)`                                                      | Vencidos e vencimentos até o horizonte, inclusive previsões do período                                   |
| `commitments`    | `(userId,accountId)` e `(userId,categoryId,flow)`                       | FKs e filtros de conta e categoria                                                                       |
| `commitments`    | UNIQUE `(userId,settledByTransactionId)`                                | Vínculo da quitação e unicidade inversa provisória. Dispensa índice não único igual                      |
| `goals`          | `(userId,accountId)`                                                    | FK e metas afetadas pelo saldo da conta                                                                  |

Total pretendido de sete PKs, duas chaves únicas secundárias e onze índices secundários não únicos. Verificar no catálogo se o MySQL ou o gerador criou índices implícitos equivalentes. Não adicionar um índice isolado de proprietário quando ele já é prefixo. Não indexar status calculado nem antecipar índice por tipo, mês, nome ou timestamp. Se a 04-C demonstrar custo, avaliar substituir o índice de cartão por `(userId,cardId,date)`, ou um índice apropriado à ordenação mista dos recentes. Medir com `EXPLAIN` em dados representativos antes de decidir.

**Consulta futura** — iniciar com leitura consistente por proprietário, sem N+1, com todas as linhas necessárias ao motor. Só o mês selecionado é insuficiente. O saldo acumula desde a véspera do histórico. A próxima fatura pode estar além do horizonte da lista. Incluir compromissos antigos vencidos e os que vencem até `max(fimDoMês,corte+30 dias)`. Não filtrar por `settledByTransactionId IS NULL` quando se pede uma posição histórica. Uma quitação posterior ao corte ainda precisa estar no mapa para `isSettledAt`, mesmo que o lançamento seja excluído do realizado daquele período. Para começar, carregar todo o conjunto limitado do cenário até `asOf` e todas as previsões. Manter o histórico coerente entre leituras, por exemplo com transação curta de leitura consistente em [REPEATABLE READ do InnoDB](https://dev.mysql.com/doc/refman/8.4/en/innodb-consistent-read.html). Não mover os cálculos para SQL nesta etapa.

## 17. Primeira migration versionada

**PENDENTE — sequência futura, após aprovação.** Preservar o fluxo atual de instalação, validação e geração sem credenciais. Toda atividade de escrita para desenvolver ou testar a migration ocorrerá no serviço descartável de testes. O volume de desenvolvimento permanece fora do ensaio.

1. Antes de disponibilizar DDL, validar o schema, gerar o cliente local e verificar os tipos sem banco. Usar a versão fixada do projeto. Não instalar uma CLI avulsa nem depender de downloads em tempo de execução.
2. Separar a configuração CLI de migration da configuração sem URL. No Prisma 7 declarar `datasource.url` e, somente no fluxo de autoria, `datasource.shadowDatabaseUrl` em [Prisma Config](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference). A CLI tem conexão própria. O adapter da aplicação e suas salvaguardas RSA não são automaticamente herdados.
3. No `mysql-test`, prever três bancos lógicos com nomes fixos e identidades de finalidade exclusiva. `aurum_author` para gerar o rascunho, `aurum_shadow` para a reconstrução do histórico pelo Prisma e `aurum_test` como destino vazio de implantação e integração. Os dois primeiros são descartáveis e isolados do destino de teste. Criá-los somente na etapa autorizada. A separação reduz o risco de executar o processo de autoria sobre o alvo de replay.
4. Verificar allowlist de host, porta, nome, identidade, serviço, perfil e armazenamento. Conferir `DATABASE()`, `CURRENT_USER()`, UUID do servidor esperado, versão, engine, collation, modo SQL, UTC, grants e espaço. Os três bancos no mesmo serviço compartilham o UUID, por isso o nome do banco é obrigatório. Rejeitar colisões e qualquer vínculo com desenvolvimento ou produção, inclusive por variável herdada. Não exibir URLs ou segredos.
5. Na futura autoria, usar `prisma migrate dev --create-only --name initial_financial_model` exclusivamente no banco de autoria com shadow explícito. Mesmo com `--create-only` o comando pode tocar a shadow e examinar histórico. Parar se houver pedido de reset ou divergência. Ver [customização de migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/customizing-migrations) e [shadow database](https://www.prisma.io/docs/orm/prisma-migrate/understanding-prisma-migrate/shadow-database).
6. Revisar tabelas, mapeamentos, tipos, timestamps, enums, chaves e nomes de índices e constraints. Aplicar ao texto do rascunho as definições de collation e os checks da seção 10 antes da primeira aplicação. Impedir SQL destrutivo e mudanças de permissões na migration. Versionar o SQL revisado e o lock do fornecedor em mudança futura expressamente autorizada.
7. Aplicar o artefato revisado em `aurum_test` vazio via `prisma migrate deploy`. Conferir `migrate status`, histórico e checksum, `SHOW CREATE TABLE`, índices, FKs, ações, checks ativos e definições de colunas. Executar deploy novamente sem pendências. Repetir em nova instância de testes vazia em ciclo autorizado e comparar catálogo normalizado. Incluir replay pela shadow. [Deploy não detecta drift e não usa shadow](https://www.prisma.io/docs/orm/v7/reference/prisma-cli-reference#migrate-deploy). Diferenças não representadas pelo Prisma exigem inspeção SQL própria.
8. Só após a aprovação dos critérios, considerar implantação separada em desenvolvimento com backup verificado, confirmação de identidade, usuário de migration dedicado e `migrate deploy`. Não executar testes de escrita nesse banco. A aplicação desse artefato em desenvolvimento exige autorização própria e não é condição para validar o ensaio descartável.

Não usar `db push`, reset de banco persistente, remoção de volume ou credencial de administrador na CLI. Não editar uma migration já compartilhada e aplicada com sucesso.

## 18. Credenciais e privilégios

| Identidade                         | Escopo futuro recomendado                                                                                                                                                                                                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aurum_dev_app` e `aurum_test_app` | Manter `SELECT` no próprio banco conforme a 04-A. Testes históricos de conexão continuam usando estas contas                                                                                                                                                           |
| Probes                             | Manter contas de saúde isoladas e sem DDL ou DML de escrita                                                                                                                                                                                                            |
| Administrador local                | Apenas provisionamento explícito e recuperação por canal administrativo local. Nunca exportar root à aplicação, ao runner ou ao Prisma                                                                                                                                 |
| Autor da migration                 | Apenas `aurum_author`. Leitura de catálogo, permissões do histórico e DDL estritamente necessárias à autoria e ao replay                                                                                                                                               |
| Operador da shadow                 | Apenas `aurum_shadow` pré-provisionado. `CREATE, ALTER, DROP, INDEX, REFERENCES` no escopo dessa base, mais `INSERT` necessário ao `ALTER TABLE` e `SELECT` para inspeção. Acrescentar DML somente quando uma migration efetivamente o exigir                          |
| Implantador de teste               | Apenas `aurum_test`. Para esta migration prever `CREATE, ALTER, INDEX, REFERENCES` e `INSERT` necessário aos ALTERs. `SELECT, INSERT, UPDATE` para o histórico de migrations. Limitar DML por tabela quando viável. Sem `DROP` genérico para o primeiro deploy aditivo |
| Escritor de testes                 | Apenas as sete tabelas do `aurum_test`. `SELECT, INSERT, UPDATE, DELETE` para fixtures, testes negativos e limpeza controlada. Sem acesso à shadow, desenvolvimento, DDL ou histórico do Prisma                                                                        |
| Implantador de desenvolvimento     | Separado e temporário, só após autorização de implantação. Apenas os direitos exigidos pelo SQL revisado em `aurum_dev`, sem shadow                                                                                                                                    |
| Futuro escritor da aplicação       | Decisão posterior por caso de uso. Sem DDL, sem administração e sem mudança livre de identidade ou proprietário                                                                                                                                                        |

A lista do implantador é uma hipótese de mínimo a provar em ambiente limpo, incluindo criação da tabela de histórico. Confirmar as instruções realmente emitidas. Se um privilégio adicional for necessário, justificar a instrução e conceder o mínimo para o alvo correto. Nunca recorrer a permissões globais, `GRANT OPTION` ou compartilhamento das contas entre ambientes. Usar o [manual de privilégios do MySQL](https://dev.mysql.com/doc/refman/8.4/en/privileges-provided.html) e a [orientação específica da shadow](https://www.prisma.io/docs/orm/prisma-migrate/understanding-prisma-migrate/shadow-database#mysqlmariadb-shadow-database-privileges).

- O Prisma pode limpar a shadow explicitamente configurada. O operador dela precisa de direitos destrutivos **apenas ali**. Não permitir criação automática de bancos aleatórios com privilégio global. Tratar `_` e `%` em grants de banco conforme [GRANT e partial_revokes](https://dev.mysql.com/doc/refman/8.4/en/grant.html). Confirmar isolamento por tentativa de acesso negado.
- Provisionar secrets independentes com permissões restritas, placeholders apenas e configuração de processo sem credenciais na linha de comando ou logs. Preservar o validador estrito do leitor e criar validação específica por papel. Não alterar o significado de `DATABASE_URL` ou `DATABASE_TEST_URL` para obter DDL.
- Provar conexão a frio da própria CLI com `caching_sha2_password`, sem depender do cache aquecido pelo teste de identidade. Avaliar TLS com certificado verificado se o transporte da CLI precisar de configuração adicional. Não reduzir as proteções do adapter nem mudar o plugin do servidor para contornar incompatibilidade.
- `scripts/db/init.sh` só atua em diretório novo. Para um volume persistente já inicializado, definir procedimento administrativo separado, auditável e autorizado. Alterar o script de início não atualiza as permissões desse volume.

## 19. Matriz de testes e capacidade

Todos os casos com escrita ou DDL abaixo são exclusivos da infraestrutura de teste descartável. Usar duas identidades financeiras fictícias e, onde necessário, duas conexões independentes. Separar o papel que valida a estrutura do papel que cria dados de teste. Conferir o motivo efetivo de cada rejeição e a ausência de alteração parcial. Não aceitar uma falha de conexão como prova de constraint.

| ID  | Caso e evidência de aprovação                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01 | Validar e gerar o Client sem credenciais e sem Docker. Tipar seletores compostos, enums mapeados, valores `bigint`, datas e vínculos opcionais                                                                                                        |
| B02 | Rejeitar ambiente herdado divergente, porta errada, identidade errada, shadow igual ao alvo e destino persistente antes de qualquer escrita                                                                                                           |
| B03 | Autenticação a frio e isolamento dos papéis. Leitor sem INSERT ou ALTER, escritor sem DDL, implantador sem acesso ao banco do outro ambiente. Confirmar grants                                                                                        |
| B04 | Deploy vazio e inspeção da estrutura. Sete tabelas de domínio além de `_prisma_migrations`, 16 FKs, sete PKs, duas unicidades secundárias, onze índices secundários não únicos e 14 checks previstos                                                  |
| B05 | Segundo deploy sem pendências. Nova instância vazia e replay da shadow produzem estruturas equivalentes, checks ativos e mesmo histórico versionado                                                                                                   |
| B06 | Criar e ler User, FinancialAccount, CreditCard, Category, Transaction, Commitment e Goal válidos com timestamps, IDs gerados e IDs fictícios de 39 caracteres                                                                                         |
| B07 | Rejeitar PK duplicada dentro do mesmo usuário. Aceitar o mesmo ID financeiro sob usuários diferentes. Permitir nomes e despesas legítimas repetidas                                                                                                   |
| B08 | Para cada uma das seis FKs diretas, rejeitar dono inexistente. Nas dez FKs entre financeiros, testar referência inexistente e cruzada em criação e alteração. Repetir com IDs iguais em A e B e conferir destino por proprietário                     |
| B09 | Testar as cinco formas válidas e permutações inválidas da seção 14 por Client e SQL parametrizado. Cobrir nulos parciais, duas formas de pagamento, campos extras, fluxo incompatível, categoria ausente e enum inválido                              |
| B10 | Validar `−M, 0, 1, M` conforme o campo. Rejeitar `±(M+1)`, negativo proibido, zero proibido, fração antes do banco, overflow agregado e conversão para DTO sem BigInt bruto                                                                           |
| B11 | Datas em quatro fusos, 1900 e 2000, 29/02 válido e inválido, dia 31, abril, virada de ano, datas zero, 0001, 0999, 1000 e 9999. Verificar limites das janelas antes de calcular                                                                       |
| B12 | Testar UTC e precisão de milissegundos, criação, atualização pelo Prisma e escrita SQL controlada. Admitir empates no mesmo milissegundo                                                                                                              |
| B13 | Verificar 1 e 31, rejeitar 0 e 32, dias iguais válidos, compra na véspera e no fechamento, fevereiro, pagamento parcial, atrasado e excedente provisório                                                                                              |
| B14 | Transferência com pontas distintas, mesmo proprietário e efeito consolidado zero. Rejeitar mesma conta e destino estrangeiro. Confirmar que pagamento de fatura não entra em despesas                                                                 |
| B15 | Várias previsões sem vínculo. Quitação antecipada, pontual ou atrasada, consulta antes e depois do corte, vínculo inexistente, tentativa de reaproveitar o mesmo lançamento e incompatibilidade semântica no domínio                                  |
| B16 | Duas tentativas simultâneas de quitar a mesma previsão com IDs distintos. Exigir um vínculo e só um novo lançamento confirmado. Falha induzida entre criação e vínculo desfaz ambos                                                                   |
| B17 | Zero de meta e limite, meta superada, saldo inicial negativo, instituição nula, rejeição de mês inválido, aceitação de prazo válido fora da cobertura e ausência de histórico distinta de zero                                                        |
| B18 | Tentar excluir ou mudar a chave de cada pai referenciado. Esperar rejeição sem cascata. Verificar comportamento de folha sem dependentes e restrições do papel operacional                                                                            |
| B19 | Verificar resultados idênticos entre escritas diretas autorizadas de fixture e leituras Prisma, inclusive `include` de múltiplas relações com `userId` compartilhado e troca de vínculo opcional sem anular o dono                                    |
| B20 | Medir espaço, duração, estabilidade e impacto no tmpfs durante autoria, shadow, deploy, repetição, fixtures mínimas e concorrência. Registrar pico e margem                                                                                           |
| B21 | Executar `npm run check`, `npm run build`, `npm run test:browser`, `npm run test:integration`, verificações operacionais pertinentes, `npm audit` e `npm audit --omit=dev`. Compartilhar resultados reais por suíte e preservar a cobertura histórica |
| B22 | Na 04-C, carregar o cenário autorizado e comparar os 13 DTOs, inclusive 360 lançamentos, 90 compromissos e as identidades de saldo, resultado, rosca, faturas e previsão. Repetir medição de espaço com o seed                                        |

Os testes B01 a B21 são critérios da implementação futura. B22 é contrato de transição. As verificações históricas que interrompem serviços ou reinicializam ambientes exigem janela autorizada. Não executá-las automaticamente com o banco de desenvolvimento em uso.

**Capacidade** — o guia documenta cerca de 209 MiB ocupados na instalação vazia. Restam aproximadamente 303 MiB dos 512 MiB, antes de autoria, shadow, migration e testes. Os três bancos lógicos de teste dividem o mesmo tmpfs. Medir o sistema de arquivos de `/var/lib/mysql` no contêiner de teste antes, durante e depois, além de dados e índices por tabela. Incluir temporários e crescimento de logs. A margem aprovada na 04-B.1 exige manter pelo menos 25% livres no pico, isto é, uso de até 384 MiB ou acréscimo de cerca de 175 MiB sobre a medição histórica. É um critério operacional do projeto. Se excedido, rever simultaneidade e orçamento de memória antes de propor ajuste do tmpfs. **PENDENTE** — nenhuma medição pós-migration existe.

## 20. Compatibilidade Web e Mobile

| Momento                               | Responsabilidade                                                                                                                                                                                                                                |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 04-B                                  | Uma base comum, uma identidade interna, chaves estáveis, transações atômicas testadas, isolamento por proprietário, datas e centavos independentes do dispositivo                                                                               |
| 04-C                                  | Adaptar persistência ao `FinanceDataset` no servidor e verificar equivalência. Preservar funções puras e DTO separado do Prisma                                                                                                                 |
| 05                                    | Autenticar, derivar identidade, autorizar por proprietário e testar a tentativa de leitura e escrita cruzada por serviços e rotas                                                                                                               |
| 06, antes da primeira escrita privada | Definir idempotência por proprietário, operação e chave de intenção. Salvar o resultado e a alteração na mesma transação, comparar o conteúdo, tratar reenvios e conflitos. Definir concorrência de edições e política para falhas transitórias |
| M01 e M04                             | Contrato versionado, representação segura de IDs, dinheiro e datas. Reconsulta ao retomar ou reconectar e invalidação após alterações. Cache segregado por identidade, limpo no logout                                                          |
| 07 e expansões                        | Rever faturas, mudanças de ciclos, excedentes, estornos e parcelas. Avaliar sincronização incremental somente quando houver caso concreto                                                                                                       |

O monólito modular Next.js continua responsável por autenticação, validação, autorização, regras e acesso ao MySQL. A web pode usar chamadas internas. O futuro cliente móvel acessa a API por HTTPS. Os identificadores não substituem a autenticação. `updatedAt` isolado perde empates e exclusões e não é cursor de sincronização nem precondição de escrita confiável. Não há tabelas de sessões, dispositivos, réplicas de dados por plataforma, offline, chaves de idempotência, faturas ou recorrências nesta proposta.

## 21. Estrutura de arquivos prevista

Caminhos indicativos para a implementação posterior. Somente criar o que a aprovação e os testes exigirem.

| Arquivo ou área                                                                                                 | Mudança planejada                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma/schema.prisma`                                                                                          | Sete modelos, enums, índices e FKs após aprovação                                                                                                     |
| `prisma/migrations/<timestamp>_initial_financial_model/migration.sql` e `prisma/migrations/migration_lock.toml` | SQL único revisado, checks e lock de fornecedor                                                                                                       |
| `prisma.config.ts`                                                                                              | Preservar validação e geração offline. Manter separado o carregamento de URLs de migration                                                            |
| `prisma.migrate.config.ts` e `scripts/db/`                                                                      | Configuração isolada da CLI, validação de alvo, provisionamento limitado e verificações de identidade, sem segredos em argumentos                     |
| `compose.yaml`, `.env.example` e `package.json`                                                                 | Somente se a etapa autorizada precisar de novos secrets, placeholders ou scripts. Nenhuma dependência nova prevista                                   |
| `src/lib/db/`                                                                                                   | Manter a fábrica restrita ao servidor. Isolar conversões técnicas de data e centavos se houver consumidor real. Regras financeiras ficam nas features |
| `tests/unit/db/`, `tests/integration/database/` e `tests/operations/`                                           | Testes de validação e conversão, integridade, concorrência, isolamento e replay. Escritor de testes separado do cliente operacional                   |
| `docs/ARCHITECTURE.md`, `docs/DATABASE.md`                                                                      | ADR-020, dicionário, papéis, operação, falhas, recuperação e evidências de capacidade                                                                 |
| `docs/ROADMAP.md`, `docs/CHANGELOG.md`, `README.md`                                                             | Aprovação da 04-A.7, progresso real da 04-B, comandos e limites. Manter `Unreleased` até autorização da release                                       |
| `docs/PRODUCT.md` e `AGENTS.md`                                                                                 | Atualizar apenas afirmações que ficarem desatualizadas e referência ao novo ADR se aprovado. Preservar o bloco gerenciado pelo Next.js                |

Nenhuma alteração prevista em `CLAUDE.md`, interface, motor ou dashboard na 04-B. O cliente gerado permanece ignorado. Os caminhos de implementação seguem como propostas.

## 22. Minuta de ADR-020 — Modelagem financeira, integridade referencial e isolamento por proprietário

**Minuta histórica** — substituída pelo [ADR-020](../ARCHITECTURE.md#adr-020--contratos-e-decisões-de-modelagem-financeira) na 04-B.1. O texto abaixo registra as alternativas consideradas na análise original.

**Contexto** — o dashboard determinístico precisa de uma fonte persistente sem perder precisão, sem expor dados entre pessoas e sem acoplar o produto a um provedor de autenticação ou dispositivo.

**Decisão proposta** — sete modelos normalizados, raiz `User`, UUIDv7 textual para novos registros, chaves financeiras compostas com proprietário, FKs reais e restritivas e validação de categorias pela chave de fluxo. Um movimento por linha com formas mutuamente exclusivas. Centavos assinados exatos dentro do intervalo seguro, dias em DATE, prazos mensais em texto canônico e instantes UTC em DATETIME(3). Histórico inicial explícito. Manter a projeção do dashboard e as regras no servidor.

**Alternativas** — ID sequencial com unicidade adicional por dono, UUID binário, validação apenas no serviço, tabelas diferentes por tipo de movimento, faturas e saldos materializados, prazo mensal convertido em data artificial e cascatas. O esquema preferido preserva as referências de demonstração e evita duplicação de saldos e perda acidental de histórico. A representação textual diária é alternativa se os anos anteriores a 1000 forem obrigatórios.

**Consequências** — índices mais largos, tratamento explícito de `bigint` e `Date`, campo redundante de fluxo protegido por FK e checks SQL que exigem revisão e replay. Uma quitação individual impede rateio entre vários compromissos e precisa de aceite. A recuperação de DDL requer plano próprio.

**Operação e compatibilidade** — Prisma Migrate com funções separadas, shadow dedicada e replay descartável. Acesso privado somente após autenticação. O backend continua único para web e mobile, com contratos públicos independentes da persistência. Rever equivalência na 04-C, identidade na 05, idempotência na 06 e regras de cartão na 07. Preservar integralmente os ADRs 001 a 019.

## 23. Ordem recomendada e critérios de saída

| Etapa  | Atividade                              | Evidência exigida para sair                                                                                                                                                          |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 04-B.1 | Contratos e decisões                   | ADR-020, matriz de correspondência e cardinalidades revisados, com faixa temporal e quitação definidas                                                                               |
| 04-B.2 | Implementação do schema                | Sete modelos e três enums validados. Geração local, typecheck e testes dos seletores compostos no Client, sem exigir URL                                                             |
| 04-B.3 | Credenciais e segurança das migrations | Confirmar destino isolado, conexão CLI a frio, shadow distinta, negações de privilégios e rejeição de configurações perigosas antes do primeiro DDL de domínio                       |
| 04-B.4 | Migration inicial e constraints        | SQL revisado. Aplicação em alvo vazio, replay, segundo deploy sem pendências e catálogo igual ao esperado, inclusive os 14 checks                                                    |
| 04-B.5 | Integridade financeira                 | Casos de referências cruzadas, dinheiro, tempo, exclusão e corridas aprovados. Provar atomicidade sem resíduos, espaço suficiente e ausência de acesso de escrita ao desenvolvimento |
| 04-B.6 | Documentação e regressão               | B01 a B21 com evidências, revisão de diff, ADR e documentação operacionais, dashboard demonstrativo independente do banco e nenhuma troca de versão                                  |

A 04-C só inicia mediante nova aprovação. A sequência mantém os privilégios de DDL indisponíveis até que a proposta do schema tenha passado pelas verificações locais.

## 24. Critérios de aceitação da 04-B

- [x] Sete modelos, três enums e nenhuma entidade especulativa ou credencial no domínio.
- [ ] Caminho de instalação, geração e build sem MySQL preservado. Sem atualização de dependências alheia ao escopo.
- [ ] Uma migration reprodutível, checks ativos e inventário completo de índices e chaves comparado com a proposta aprovada.
- [ ] Acesso a outro proprietário rejeitado nas dez relações de negócio. Sem confundir isso com teste de autorização de sessão, previsto para a 05.
- [ ] As cinco formas válidas de lançamento passam. Formas híbridas, montantes inválidos e ciclos impossíveis falham por razões verificadas.
- [ ] Leitura e escrita de centavos e datas via adapter comprovadas, com fusos, limites, negativos, zero e ausência de dados.
- [ ] Duas tentativas simultâneas produzem só uma quitação efetiva. Falha parcial não deixa lançamento órfão.
- [ ] Histórico protegido de cascatas. Contas operacionais mantêm somente leitura. Nenhum teste gravou no volume de desenvolvimento.
- [ ] Capacidade do tmpfs medida e margem aprovada. Falhas de migration e restauração ensaiadas em alvo descartável.
- [ ] Regressão e auditorias relatadas separadamente, com resultados reais. Dashboard demonstrativo e guia de equivalência para a 04-C preservados.

## 25. Rollback e recuperação

**Antes do deploy** — interromper por destino ambíguo, acesso inesperado, falta de espaço, divergência do histórico ou ausência de backup quando aplicável. Corrigir o rascunho apenas enquanto não aplicado e não compartilhado.

**Ensaio descartável** — coletar erro sanitizado, fase, checksum, tabelas e constraints já criadas. Preservar a evidência, corrigir a causa e repetir em destino descartável limpo sob autorização. Não trocar a URL para desenvolvimento para contornar uma falha.

**Ambiente persistente, se houver implantação posterior** — exigir antes da mudança backup protegido com restauração ensaiada, inventário e janela acordada. Se houver erro, suspender novas gravações, manter o dashboard demonstrativo, inspecionar histórico e catálogo e decidir entre correção progressiva ou restauração em destino isolado. Validar dados, isolamento e histórico antes de reabrir acesso. Não remover o volume original.

O [DDL atômico do InnoDB](https://dev.mysql.com/doc/refman/8.4/en/atomic-ddl.html) não transforma toda a migration em uma transação reversível. `migrate resolve` ajusta o histórico, sem desfazer o SQL. Usar apenas após reconciliação comprovada e aprovação, conforme o [guia de recuperação do Prisma](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/patching-and-hotfixing). Reverter somente o código não desfaz alterações do banco.

## 26. Riscos e limitações

| Estado    | Risco ou limite                                                                                             | Próxima evidência                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| VALIDADO  | Schema e tipos do Client 7.10.1, inclusive o seletor único de quitação com ID preenchido                    | Testar a unicidade no MySQL e as escritas aninhadas                    |
| ATENÇÃO   | Escopo de datas menor que o domínio, custo dos índices e limite de 48 caracteres                            | Testar janelas e medir índices com carga                               |
| ATENÇÃO   | Restrições de quitação inversa e de categoria, aderência das relações com `userId` compartilhado            | Exercitar criações, atualizações e relações opcionais por Prisma e SQL |
| ATENÇÃO   | Pagamento excedente produz leituras distintas de dívida e saldo de fatura                                   | Teste de caracterização, sem resolver antecipadamente a 07             |
| VALIDADO  | [Leitura a frio da CLI, grants e isolamento](../DATABASE.md#segurança-das-migrations-na-04-b3)              | Reavaliar o transporte e o aviso de segurança antes de escritas        |
| PENDENTE  | Permissões efetivas para migrations e fixtures, checks, FKs, UTC no percurso real e consumo máximo de tmpfs | 04-B.4 e 04-B.5                                                        |
| PENDENTE  | Prova de equivalência da fonte MySQL com o DTO, além da análise atual em memória                            | 04-C                                                                   |
| PENDENTE  | Autorização real por identidade, idempotência e clientes nativos                                            | 05, 06 e trilha M                                                      |
| CONCLUÍDA | Aceite da 04-B.1 e validação offline da 04-B.2                                                              | Segurança das migrations na 04-B.3                                     |

## 27. Decisões da 04-B.1

1. **Chaves e IDs** — UUIDv7 no servidor, `VARCHAR(48)` com collation binária nas referências e PK financeira `(userId,id)`. Preservar IDs explícitos do cenário apenas nas fixtures internas.
2. **Identidade e período** — `User` identifica o proprietário sem dados de login. A matriz propõe `User.historyStart` para o início explícito do histórico. Referência, cobertura e ordem da demonstração ficam a cargo da fonte.
3. **Dias civis** — `DATE` de `1000-01-01` a `9999-12-31`, com validação adicional das janelas de cálculo. `CHAR(7)` em `AAAA-MM` para o prazo de meta.
4. **Forma das operações** — uma tabela com cinco formas de lançamento, categoria com fluxo validado por FK, checks complementares, centavos em `BIGINT` assinado limitados ao intervalo seguro e `RESTRICT` nas relações.
5. **Quitação** — vínculo individual opcional nos dois sentidos, provisório. A data do lançamento determina a quitação no corte e pode diferir do vencimento.
6. **Operação** — separação de credenciais e bancos lógicos de autoria, shadow e integração no serviço de testes. Privilégios mínimos e 25% do tmpfs livres no pico. Aprovação exclusivamente arquitetural. Qualquer implantação persistente depende de autorização específica.
7. **Próximo passo** — a 04-B.2 foi aceita no escopo offline. A 04-B.3 foi aprovada no escopo funcional. A 04-B.3.1 investiga os avisos de segurança das dependências. A execução de migrations ainda depende de validação e autorização. Os [ensaios pendentes](../DATABASE.md#validações-pendentes-da-04-b) exigem as etapas correspondentes.

**Encerramento da análise em `06e5aba`** — o arquivo versionado de schema permanecia sem modelos. Nenhuma migration ou instrução DDL foi executada. Durante a análise, não houve geração de cliente, mudança de credenciais, instalação, seed, alteração da aplicação ou publicação. Na conferência final daquela etapa, `git status --short --branch` indicou a branch autorizada, sem alterações. `git diff HEAD --exit-code` e `git diff --cached --exit-code` não encontraram diferenças. Reconfirmar antes de qualquer futura implementação.
