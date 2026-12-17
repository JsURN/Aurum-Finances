# MySQL local — Fase 04-A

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
| DB-03         | Operacional. `db:generate` e `db:validate` funcionam sem modelos, credenciais ou servidor.                                                                                                                                                                                                                                                     |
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

## Diagnóstico e recuperação

Confira `npm run db:status`, contexto Docker, disponibilidade das portas, permissões e espaço do tmpfs. Em caso de chave desatualizada, use o comando de inicialização do ambiente correspondente. Não habilite recuperação automática da chave pela conexão. Não compartilhe arquivos locais, URLs, dumps de ambiente ou logs sem revisão.

Se houver volume de desenvolvimento sem credenciais, pare o serviço e restaure o conjunto original de arquivos privados a partir de uma cópia protegida. Os scripts de inicialização do MySQL só criam contas em um diretório vazio. Gerar outras senhas no host não altera as contas de um volume inicializado. Se faltar a cópia, interrompa e planeje recuperação administrativa autorizada.

Para suspender a infraestrutura, pare os serviços individualmente, preservando o volume e os arquivos locais. O dashboard demonstrativo permanece disponível. Qualquer rotação, remoção de volume ou recuperação destrutiva exige planejamento e aprovação separados.
