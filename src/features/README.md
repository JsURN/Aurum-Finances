# src/features

Cada subpasta representa um **domínio de negócio** (ex.: `accounts`, `transactions`, `credit-cards`, `goals`). As pastas são criadas na fase em que o domínio é implementado, nunca antes.

## Features existentes

| Feature     | Fase | Conteúdo                                                                                                                                                                                                                                         |
| ----------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `dashboard` | 3    | Motor financeiro, dados demonstrativos, interface, gráficos e alertas (ADR-011 a ADR-017). `demo/` tem o cenário demonstrativo (`build-demo-dataset.ts`) e as fixtures de estados-limite (`edge-cases.ts`, só para a página interna e os testes) |

## Estrutura de uma feature

```
src/features/<feature>/
├─ components/   componentes React específicos do domínio
├─ actions/      Server Actions (mutações), com validação Zod e checagem de userId
├─ queries/      obtenção de dados no servidor (`server-only`), sempre filtrada por userId
├─ schemas/      schemas Zod (entrada e saída)
├─ types/        tipos do domínio e DTOs entregues aos componentes
├─ lib/          regras de negócio puras e testáveis
├─ selectors/    agregações puras que montam os DTOs a partir das regras
├─ demo/         dados demonstrativos (só enquanto o domínio não tem banco)
└─ index.ts      API pública da feature (o que outras camadas podem importar)
```

Crie somente as subpastas necessárias.

## Regras

- `src/app` importa de `features`. Uma feature **não** importa internos de outra feature, apenas o `index.ts` público dela.
- O código compartilhado entre features vai para `src/lib` (lógica) ou `src/components` (UI).
- Toda leitura e escrita de dados do usuário recebe o `userId` da sessão no servidor, nunca do cliente.
- Valores monetários são inteiros em centavos (ver ADR-002 em `docs/ARCHITECTURE.md`). Some e subtraia com `src/lib/money.ts`.
- Datas de lançamentos são datas de calendário sem fuso (`src/lib/dates.ts`), nunca `Date`.
- Regras de negócio não importam `demo/`: a data de referência e os dados chegam pela fonte de dados.
