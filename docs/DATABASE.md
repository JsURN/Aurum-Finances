# MySQL local e schema financeiro

O [ADR-018](ARCHITECTURE.md#adr-018--infraestrutura-mysql-local-e-isolamento-das-conexões) descreve as decisões e as exceções de versões. Use apenas dados fictícios. O dashboard continua usando o cenário demonstrativo. Não há conexão de produção, tabelas de domínio, migrations, seeds ou endpoints de diagnóstico.

## Primeira instalação

Use Git, Node.js 24.x (`.nvmrc`) e npm. Em um clone novo, na raiz do repositório, execute o fluxo abaixo. Não rode `npm ci` com um servidor de desenvolvimento ativo na mesma pasta.

```bash
npm ci
npm run db:generate
npm run db:validate
npm run check
npm run build
```

O fluxo independe do Docker e das credenciais. A CLI do Prisma está nas dependências de desenvolvimento. Não há hook de geração. Gere novamente após instalar as dependências ou mudar o schema. O `prisma.config.ts` só aponta para `prisma/schema.prisma`. O generator `prisma-client` gera ESM em `src/generated/prisma/`, ignorado pelo Git. Os testes unitários usam a configuração padrão do Vitest.

Para testar a conexão, use Docker Engine local em Linux e Compose com suporte a profiles, secrets, tmpfs e `up --wait`. Confirme que o contexto Docker aponta para o host local e que as portas estão livres. Os serviços só iniciam sob demanda. O projeto Compose é `aurum-finances` e a imagem MySQL Community 8.4.13.1 LTS está fixada por versão e digest em [compose.yaml](../compose.yaml).

| Serviço                       | Destino no host  | Banco e conta da aplicação     | Rede do projeto | Diretório de dados                     |
| ----------------------------- | ---------------- | ------------------------------ | --------------- | -------------------------------------- |
| `mysql-dev`                   | `127.0.0.1:3306` | `aurum_dev`, `aurum_dev_app`   | `dev-net`       | Volume `aurum-finances_mysql-dev-data` |
| `mysql-test` (profile `test`) | `127.0.0.1:3307` | `aurum_test`, `aurum_test_app` | `test-net`      | tmpfs de 512 MiB                       |

Os dois serviços usam a porta interna 3306. O limite de 512 MiB se aplica ao diretório de dados de testes. A instalação vazia ocupou cerca de 209 MiB. Reavaliar com migrations e fixtures. O sistema operacional pode usar swap para páginas do tmpfs.

## Comandos

| Comando                    | Pré-requisito e efeito                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run db:generate`      | Com a CLI instalada, gera o Prisma Client sem URL.                                                                     |
| `npm run db:validate`      | Com a CLI instalada, valida o schema sem conectar.                                                                     |
| `npm run db:up`            | Prepara as credenciais de desenvolvimento, inicia somente `mysql-dev`, aguarda a saúde e sincroniza sua chave pública. |
| `npm run db:down`          | Para somente `mysql-dev`. Preserva o volume.                                                                           |
| `npm run db:status`        | Consulta ambos os serviços, inclusive os parados, sem iniciá-los.                                                      |
| `npm run db:test:up`       | Seleciona explicitamente `mysql-test`, ativa seu profile, prepara credenciais, aguarda a saúde e sincroniza sua chave. |
| `npm run db:test:down`     | Para somente `mysql-test`. **Descarta todo o conteúdo do tmpfs.**                                                      |
| `npm run db:check`         | Com cliente gerado e desenvolvimento ativo, verifica identidade e simula recarga de módulo. Somente leitura.           |
| `npm run test:integration` | Com cliente gerado e testes ativos, usa exclusivamente o banco de testes. Funciona com desenvolvimento parado.         |

Para o ciclo mais curto de integração, execute `db:test:up`, `test:integration` e `db:test:down` com `npm run`. Para verificar isolamento, mantenha **ambos** ativos e execute o comando abaixo. Ele inclui as duas verificações de desenvolvimento.

```bash
npm run db:check -- tests/operations/isolation.test.ts
```

**Ensaio opcional de reinicialização.** Exige os dois serviços ativos, interrompe conexões de desenvolvimento, descarta os dados de testes e deixa ambos ativos. Execute apenas em uma janela autorizada, sem outros processos dependentes dos bancos.

```bash
AURUM_VERIFY_RESTART=1 node_modules/.bin/vitest run --config vitest.integration.config.mts tests/operations/lifecycle.test.ts --reporter=verbose
```

## Credenciais e autenticação

- `.env.example` contém apenas exemplos. Não o copie para configurar o banco. Os comandos de inicialização conferem `git check-ignore` antes de criar os arquivos locais. Cada ambiente recebe três senhas independentes, cada uma gerada com 32 bytes aleatórios em hexadecimal. A criação é exclusiva e recusa conjuntos incompletos ou inconsistentes.
- Desenvolvimento usa `.env.development.local` com `DATABASE_URL` e testes usam `.env.test.local` com `DATABASE_TEST_URL`. Cada arquivo contém somente a conexão da aplicação do ambiente. A fábrica lê o arquivo específico. Uma variável herdada divergente interrompe a conexão. Nunca há fallback de testes para desenvolvimento.
- O validador exige protocolo MySQL, usuário de aplicação, IP literal, porta e banco exatos. Rejeita parâmetros, fragmentos e escapes inválidos. Caracteres reservados na senha devem receber percent-encoding, decodificado uma única vez. O gerador local usa apenas dígitos hexadecimais.
- `.local/db/{dev,test}/` contém os arquivos `app`, `root` e `probe` montados como secrets, além de `public.pem`. Diretórios privados usam 0700 e arquivos usam 0600. O script de entrada copia os secrets para um tmpfs privado por serviço em `/run/aurum`, sob propriedade do usuário interno `mysql`. Isso preserva as permissões restritas do host mesmo com UIDs diferentes.
- Na primeira inicialização, o script SQL restringe a conta da aplicação a `SELECT` no próprio banco. O administrador fica em `localhost`. As contas `aurum_dev_probe` e `aurum_test_probe` acessam seu banco por TCP interno em `127.0.0.1` e executam `SELECT 1` com arquivo de opções privado. O healthcheck não autentica a conta da aplicação.
- Cada `up` lê a chave pública RSA da instância pelo daemon Docker local confiável e atualiza `public.pem`. O driver usa `caching_sha2_password` com essa chave e `allowPublicKeyRetrieval: false`. A instância descartável gera outro par após uma parada. A proteção RSA da senha não cifra a sessão inteira. Mantenha o uso restrito à máquina local.

## Conexão no servidor

`src/lib/db/create-client.ts` cria clientes independentes. O chamador deve executar `$disconnect()` em `finally`. Cada pool começa com mínimo ocioso zero e admite até cinco conexões em desenvolvimento e duas em testes. Os limites de conexão e aquisição são 5 s e 10 s. O driver usa `utf8mb4` e desabilita múltiplas instruções por chamada.

`getPrisma()` em `src/lib/db/prisma.ts` cria sob demanda e reutiliza um cliente de desenvolvimento em `globalThis`. A fábrica bloqueia produção. Ambas as entradas importam `server-only`. Apenas o Vitest de integração resolve esse marcador como no servidor. Não importe o cliente gerado diretamente nas rotas ou em componentes.

## Matriz de verificação

Os 24 cenários agrupam verificações que podem compartilhar o mesmo teste. Os ensaios operacionais são iniciados explicitamente. Nenhum deles grava dados em desenvolvimento.

| Cenário       | Tipo e evidência esperada                                                                                                                                                                                                                                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DB-01 e DB-02 | Operacional. `db:status` mostra cada serviço saudável após seu `up`. Conferir também endereços, redes, montagens e limites pelo Docker.                                                                                                                                                                                                        |
| DB-03         | Operacional. `db:generate` e `db:validate` funcionam com o schema financeiro, sem credenciais ou servidor.                                                                                                                                                                                                                                     |
| DB-04 e DB-05 | Operacional automatizado em desenvolvimento e integração em testes. O Prisma conecta em cada serviço.                                                                                                                                                                                                                                          |
| DB-06 a DB-09 | Ambos os conjuntos verificam `SELECT 1`, `DATABASE()` de desenvolvimento e de testes e `CURRENT_USER()`.                                                                                                                                                                                                                                       |
| DB-10 a DB-12 | Operacional automatizado com ambos ativos. UUIDs, chaves e senhas distintos. O driver do adapter recebe erro MySQL 1045 nas duas tentativas cruzadas.                                                                                                                                                                                          |
| DB-13 a DB-17 | Unitários. Rejeição de configuração ausente, inválida, apontando para desenvolvimento, usando root ou host incorreto. A integração também verifica a rejeição antes da criação do pool.                                                                                                                                                        |
| DB-18         | Integração. Seis consultas concorrentes respeitam o limite de duas conexões. O pool volta a zero após desconexão.                                                                                                                                                                                                                              |
| DB-19 e DB-20 | Ensaio operacional automatizado de reinicialização. O UUID de desenvolvimento se mantém e o de testes muda. Isso verifica os diretórios de dados. A persistência de registros financeiros exige validação futura.                                                                                                                              |
| DB-21         | Operacional em instância nova. Antes da primeira consulta Prisma, conferir por socket administrativo local o plugin em `mysql.user` e zero conexões da aplicação em `performance_schema.accounts` enquanto a conta de saúde já conectou. Em seguida verificar a identidade pelo Prisma. Repetir uma conexão já aquecida não reproduz o ensaio. |
| DB-22         | Operacional. Com ambos parados, executar `npm run check`, `npm run build` e `npm run test:browser -- --workers=4 --max-failures=2`. Conferir o dashboard demonstrativo.                                                                                                                                                                        |
| DB-23         | Unitário. A mensagem de configuração inválida omite URL e senha.                                                                                                                                                                                                                                                                               |
| DB-24         | Operacional automatizado. A reimportação da fachada após recarga simulada preserva a instância.                                                                                                                                                                                                                                                |

## Segurança das migrations na 04-B.3

A entrega funcional da 04-B.3 foi aprovada. O [ADR-022](ARCHITECTURE.md#adr-022--correção-transitiva-do-mysql2-no-prisma-studio) documenta a correção das auditorias na 04-B.3.1. O [ADR-021](ARCHITECTURE.md#adr-021--isolamento-das-migrations-e-prova-de-leitura) limita esta etapa ao provisionamento e às verificações de leitura. O schema continua sem migration, tabelas de domínio ou histórico. Não há comando de escrita do Prisma habilitado.

### Identidades e privilégios

| Conta                                 | Destino e finalidade                              | Privilégios atuais                                                               |
| ------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `aurum_dev_app` e `aurum_dev_probe`   | `aurum_dev`, aplicação e saúde de desenvolvimento | `SELECT` conforme a 04-A. Serviço fora do ensaio                                 |
| `aurum_test_app` e `aurum_test_probe` | `aurum_test`, aplicação e saúde de testes         | `SELECT` em contas distintas                                                     |
| `aurum_author_ddl`                    | `aurum_author`, autoria                           | `SELECT, INSERT, CREATE, REFERENCES, INDEX, ALTER`                               |
| `aurum_shadow_ddl`                    | `aurum_shadow`, reconstrução                      | Mesma lista da autoria e `DROP` apenas nesta base                                |
| `aurum_test_deploy`                   | `aurum_test`, futura implantação                  | Mesma lista da autoria, sem `DROP` ou `UPDATE` geral                             |
| `aurum_test_writer`                   | Futuras fixtures em `aurum_test`                  | Apenas `USAGE`. Ainda não pode selecionar nenhum dos bancos                      |
| `root@localhost` do teste             | Socket administrativo interno                     | Conta preexistente usada exclusivamente no provisionamento e na conferência dele |

Os grants dos papéis operacionais são locais ao banco, sem permissões globais, papéis herdados ou `GRANT OPTION`. `USAGE` representa ausência de privilégios. O [MySQL exige INSERT para ALTER TABLE](https://dev.mysql.com/doc/refman/8.4/en/privileges-provided.html). O [escape de sublinhados](https://dev.mysql.com/doc/refman/8.4/en/grant.html) nos grants de banco exige `partial_revokes=0`. As sondas usam `127.0.0.1` interno. As demais contas não administrativas usam o host MySQL `%` dentro da rede local isolada. Não publique essas portas externamente.

### Inicialização e recuperação

1. Use Linux com Node 24, Docker local, Compose e a imagem fixada. O ensaio foi validado com o motor `schema-engine-debian-openssl-3.0.x`. Antes de iniciar, confira `npm run db:status`, contexto, processos ativos, portas e montagens. Verifique o projeto `aurum-finances`, profile `test`, rede `test-net`, publicação `127.0.0.1:3307`, dados em tmpfs de 512 MiB e ausência de volume persistente no teste. Se houver divergência ou necessidade de recriar um serviço com dados, interrompa para revisão.
2. Se parado, execute `npm run db:test:up`. A parada perde todo o tmpfs, inclusive usuários, bancos, chave RSA e histórico de conexões. O comando sincroniza apenas a chave pública renovada em uma instalação já configurada. Se o serviço permaneceu saudável, conserve-o. Não reinicie para obter outra prova a frio.
3. Execute `npm run db:test:provision` com os bancos sem tabelas. O [provisionador](../scripts/db/provision.mjs) verifica o serviço antes da administração e revalida o UUID na sessão administrativa. Usa um pipe privado para as opções do cliente e entrada padrão para o SQL. Confere os logs geral e lento desativados e desativa o binlog só na própria sessão. Cria apenas bancos e contas ausentes. Uma repetição íntegra deve informar zero instruções de provisionamento.
4. Execute `npm run db:migrate:check` **antes de autenticar os papéis pelo driver**. Para demonstrar autenticação a frio, registre as contagens zero de `performance_schema.accounts` na instância recém-provisionada e o plugin `caching_sha2_password`. O comando testa a CLI nas três contas antes das verificações adicionais pelo driver. Repetições em cache aquecido só confirmam conectividade e isolamento.
5. Execute `npm run test:db:security` e `npm run test:integration`. Esses comandos não exigem desenvolvimento ativo. Não execute em paralelo com o provisionamento ou a primeira autenticação.

Os arquivos locais `author`, `shadow`, `deploy` e `writer` ficam em `.local/db/test/` com modo 0600, diretório privado e criação exclusiva. Os segredos têm 32 bytes aleatórios independentes. Nenhuma variável nova precisa entrar em `.env.example`. Use um shell limpo, sem URLs herdadas, substituições do Docker ou Prisma, depuração nem perfil de produção. Não copie senhas para argumentos, relatórios ou logs.

Se uma interrupção deixar arquivos incompletos, grants divergentes, conta bloqueada ou tabelas imprevistas, preserve o estado e revise o inventário. Restaure apenas o conjunto original a partir de cópia protegida e com autorização. Não improvise senhas, não conceda permissões adicionais e não descarte um serviço em execução. A retomada de tmpfs perdido usa a mesma sequência, sem operar sobre `mysql-dev`.

### Limites do Prisma 7.10.1

O [Prisma Config](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference#datasourceurl) recebe a URL e, somente para autoria, uma [shadow explícita](https://www.prisma.io/docs/orm/v7/prisma-migrate/understanding-prisma-migrate/shadow-database). Em [db execute](https://www.prisma.io/docs/orm/v7/reference/prisma-cli-reference#db-execute), `--stdin` fornece o script. Com marcador fictício, a CLI instalada também colocou a URL de configuração em `--datasource` no processo filho. Carregar a URL privada do ambiente não evita essa exposição. Não foi encontrada uma opção pública equivalente para fornecer a senha ao motor por um canal separado.

A configuração isolada só admite a chamada de diagnóstico, com endereços sem senha. A ponte restringe o método a `dbExecute`, aceita apenas `SELECT 1` e constrói internamente uma consulta fixa que exige identidade, destino e parâmetros de sessão corretos. O motor real recebe argumentos sem URL privada e a requisição JSON-RPC via stdin. Um socket Unix em diretório privado temporário encaminha a sessão pelo daemon ao loopback interno do contêiner verificado. O MySQL Shell da própria imagem confere a chave RSA apresentada na autenticação completa. O adapter é validado separadamente com chave fixada. A proteção da senha não fornece criptografia integral da sessão.

A ponte depende do comportamento interno de `PRISMA_SCHEMA_ENGINE_BINARY`, do protocolo e do binário instalados. Não reutilizá-la como executor de migrations. Ao mudar versões, repetir o ensaio com marcadores fictícios e verificar o encerramento dos auxiliares. Se houver falha, interromper e revisar o transporte. Não habilitar recuperação irrestrita de chave ou TLS sem verificação. Para a 04-B.4, avaliar suporte oficial ou uma solução isolada e revisada para os comandos necessários, com validação dos destinos e permissões antes de qualquer escrita.

### Evidências de 23/12/2026

- Retomada do mesmo contêiner após parada, sem recriação. Seis instruções de provisionamento e zero na repetição. Três bancos sem tabelas. MySQL 8.4.13, InnoDB, `utf8mb4`, `utf8mb4_0900_ai_ci`, UTC efetivo e modo estrito. O driver MariaDB acrescentou `IGNORE_SPACE` à sessão. A [política](../scripts/db/migration-policy.mjs) compara a lista completa para cada cliente.
- Autoria, shadow e implantação com zero conexões antes da prova e duas por conta após a CLI e o driver. Os três primeiros acessos foram pela CLI. Os cinco papéis externos passaram na inspeção de grants e nas 11 recusas de `USE` com erro 1044. A sonda foi conferida dentro do serviço. Desenvolvimento e produção foram simulados nas rejeições.
- `df -kP /var/lib/mysql` registrou 213.452 KiB ocupados antes e depois do provisionamento. Após as suítes operacionais e a integração, 213.456 KiB ocupados e 310.832 KiB livres de 524.288 KiB. A reserva de 128 MiB foi atendida nas amostras. O pico com migration e carga continua pendente.
- Validação, geração, build e 160 testes de navegador passaram com os dois bancos parados. `npm run check` passou com 511 testes unitários, incluindo 12 novos. Foram aprovados os quatro de integração e os oito [operacionais da 04-B.3](../tests/operations/migrations.test.ts). Os seis operacionais da 04-A permanecem históricos por dependerem de desenvolvimento ou reinicialização.
- **Auditorias antes da 04-B.3.1** — `npm audit` e `npm audit --omit=dev` retornaram código 1 e dois registros altos, em `mysql2@3.24.4` e no dependente `prisma@7.10.1`. O segundo comando também inclui Prisma pela relação de peer de `@prisma/client`. O [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9) aponta correção em 3.25.0. O modo `NO_BACKSLASH_ESCAPES` não estava ativo nos caminhos verificados. O adapter usa MariaDB. A 04-B.3.1 corrigiu a dependência. A liberação de escritas continua sujeita à revisão do transporte e à autorização da fase correspondente.

## Diagnóstico e recuperação

Confira `npm run db:status`, contexto Docker, disponibilidade das portas, permissões e espaço do tmpfs. Em caso de chave desatualizada, use o comando de inicialização do ambiente correspondente. Não habilite recuperação automática da chave pela conexão. Não compartilhe arquivos locais, URLs, dumps de ambiente ou logs sem revisão.

Se houver volume de desenvolvimento sem credenciais, pare o serviço e restaure o conjunto original de arquivos privados a partir de uma cópia protegida. Os scripts de inicialização do MySQL só criam contas em um diretório vazio. Gerar outras senhas no host não altera as contas de um volume inicializado. Se faltar a cópia, interrompa e planeje recuperação administrativa autorizada.

Para suspender a infraestrutura, pare os serviços individualmente, preservando o volume e os arquivos locais. O dashboard demonstrativo permanece disponível. Qualquer rotação, remoção de volume ou recuperação destrutiva exige planejamento e aprovação separados.

## Schema financeiro da 04-B.2

O [schema](../prisma/schema.prisma) implementa o [ADR-020](ARCHITECTURE.md#adr-020--contratos-e-decisões-de-modelagem-financeira). A CLI, o Client e o adapter permanecem em 7.10.1. O schema foi formatado, validado e usado para gerar o Client local. A validação e a geração também passaram em uma pasta isolada sem arquivos de credenciais, sem variáveis de conexão e sem MySQL ativo. Os leitores operacionais e o dashboard permanecem inalterados.

### Inventário declarado

| Estrutura                         | Declaração no schema                                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Modelos e enums                   | `User`, `FinancialAccount`, `CreditCard`, `Category`, `Transaction`, `Commitment` e `Goal`. Enums `AccountKind`, `Flow` e `TransactionKind` com mapeamentos físicos.                                   |
| 7 PKs                             | `User.id` e seis pares `(userId, id)`. IDs novos por `uuid(7)` no Prisma. IDs e referências em `VARCHAR(48)`.                                                                                          |
| 16 FKs previstas                  | Seis vínculos diretos com o usuário e dez compostos entre entidades financeiras. Todos com `Restrict` para exclusão e atualização. Ver o [diagrama](planning/04-B-DATABASE-MODELING.md#7-diagrama-er). |
| 2 unicidades secundárias          | `Category(userId, id, flow)` e `Commitment(userId, settledByTransactionId)`.                                                                                                                           |
| 11 índices secundários não únicos | Um em cartão, seis em lançamento, três em compromisso e um em meta. Todos começam por `userId`. Ver [colunas e finalidade](planning/04-B-DATABASE-MODELING.md#16-índices-e-consultas).                 |

Os [testes estruturais](../tests/unit/db/prisma-schema.test.ts) conferem as declarações e os IDs da demonstração. Os [testes de tipos](../tests/unit/db/prisma-client.types.ts) rodam por `tsc` em `npm run typecheck`, incluído em `npm run check`. Regenerar o Client após mudar o schema. O código gerado fica fora do Git.

Na leitura, o Client retorna `bigint` para centavos, `Date` tanto para `DATE` como para `DATETIME(3)` e `string` para `CHAR(7)`. Os inputs também admitem números para centavos e strings para datas. A validação de inteiros seguros, datas civis e meses continua necessária na fronteira com o domínio. O tipo de `Transaction` permite combinações de campos que as [cinco formas válidas](planning/04-B-DATABASE-MODELING.md#14-invariantes-financeiros) excluem.

### Prisma e quitação individual

A [referência do Prisma 7](https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference#unique-1) exige campos obrigatórios em `@@unique`. A versão instalada aceitou `@@unique([userId, settledByTransactionId])` com o segundo campo opcional e gerou os seguintes contratos, sem alterar a cardinalidade aprovada.

| Operação             | Resultado da tipagem no Client 7.10.1                                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Consulta única       | `userId_id` nos seis modelos financeiros. Em `Commitment`, `userId_settledByTransactionId` exige duas strings. O compilador rejeita um ID isolado e `null` dentro desse seletor. |
| Leitura com relações | `settledBy` é `Transaction \| null` e `settlement` é `Commitment \| null`. Usuário, conta e categoria do compromisso são obrigatórios.                                           |
| Criação              | Pode omitir a relação ou usar `connect`. O input escalar aceita ID de quitação ou `null`.                                                                                        |
| Atualização          | Aceita `connect`, `disconnect` e atribuição escalar de ID ou `null`. É possível tipar `updateMany` com proprietário, ID do compromisso e vínculo ainda nulo.                     |
| Busca sem vínculo    | `findMany` aceita `userId` e `settledByTransactionId: null`. Para pendências históricas, considerar também lançamentos posteriores ao corte.                                     |

## Validações pendentes da 04-B

Os tipos de escrita não garantem que o Prisma preserve o proprietário compartilhado em todas as relações. Exercitar as operações aninhadas, especialmente `disconnect`, e conferir que `userId` permanece obrigatório e inalterado. Seguir a [matriz de testes](planning/04-B-DATABASE-MODELING.md#19-matriz-de-testes-e-capacidade).

No MySQL, [índices únicos admitem vários nulos](https://dev.mysql.com/doc/refman/8.4/en/create-index.html). Comprovar que várias previsões do mesmo usuário podem ficar sem vínculo e que uma transação vinculada não pode ser reutilizada. Testar também a disputa por um compromisso com dois lançamentos distintos e a reversão integral da tentativa perdedora.

### CHECK e chaves estrangeiras no MySQL 8.4

O [manual de CHECK](https://dev.mysql.com/doc/refman/8.4/en/create-table-check-constraints.html) restringe ações referenciais em colunas usadas por essas expressões. Na proposta, `ck_tx_shape` lê colunas das FKs de conta, cartão e categoria, e `ck_category_flow` verifica o fluxo na chave de destino. O [código da linha 8.4](https://github.com/mysql/mysql-server/blob/8.4/sql/sql_table.cc) testa `SET NULL`, `SET DEFAULT` e `ON UPDATE CASCADE` nessa verificação. Isso sugere compatibilidade com `RESTRICT`, que [protege imediatamente a chave do pai referenciado no InnoDB](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html). A imagem 8.4.13.1 fixada no Compose ainda precisa confirmar a combinação.

- Na 04-B.4, aplicar a collation binária aos identificadores e referências e incorporar os [14 checks previstos](planning/04-B-DATABASE-MODELING.md#10-constraints-sql-complementares) ao SQL revisado, pois o [Prisma não representa os checks no modelo](https://www.prisma.io/docs/orm/v7/reference/database-features). Ensaiar a inclusão de FKs após os checks e de checks sobre FKs existentes. Reproduzir a migration em banco vazio e na shadow. Comparar `SHOW CREATE TABLE` e `INFORMATION_SCHEMA` com o inventário proposto de 16 FKs e 14 checks ativos. Conferir ações de atualização e exclusão, índices e ordem das colunas, chaves únicas completas, tipos, charset, collation binária dos IDs, enums de fluxo e `REGEXP_LIKE` do prazo.
- Na 04-B.5, testar inserções e alterações das cinco formas e suas combinações inválidas pelo Client e por SQL. Uma [FK composta parcialmente nula](https://dev.mysql.com/doc/refman/8.4/en/ansi-diff-foreign-keys.html) pode dispensar a correspondência com o pai e um `CHECK` aceita `UNKNOWN`. Exigir presença ou ausência explícita de cada campo. Rejeitar pares incompletos de categoria e fluxo, donos cruzados, pontas iguais e campos extras. Testar IDs repetidos entre donos e a proteção de cada pai referenciado. Conferir qual restrição efetivamente impediu a operação.
- Verificar ida e volta de centavos e datas no adapter com limites, modo estrito, fusos distintos, datas impossíveis, dias zero e janelas do motor. Se houver rejeição do DDL ou uma combinação indevida passar, interromper e revisar o mecanismo. Não desativar verificações nem remover a garantia.

### Isolamento e capacidade

A [prova de leitura da 04-B.3](#segurança-das-migrations-na-04-b3) cobre a autenticação e o isolamento atuais. Na 04-B.4, revisar o transporte, confirmar os privilégios exigidos pelo SQL e pelo histórico e restringir eventual `UPDATE` à tabela de migrations. Após validar as sete tabelas, aplicar e testar os grants de `writerGrants` para `SELECT, INSERT, UPDATE, DELETE` apenas nelas. Comprovar a recusa de DDL e de acesso ao histórico. Qualquer implantação persistente exige autorização específica.

Medir o pico conjunto em `/var/lib/mysql` durante autoria, reconstrução da shadow, implantação, repetição e concorrência. A margem mínima aprovada é de 25% livres no pico, ou 128 MiB de 512 MiB, com uso máximo de 384 MiB. Se faltar espaço, interromper e rever o orçamento. A medição histórica da instalação vazia não comprova essa margem sob carga.
