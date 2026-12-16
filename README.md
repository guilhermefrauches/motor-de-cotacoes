# Atalaia Proteção Veicular: motor de cotações

Sistema para o vendedor de proteção veicular ir do cliente à proposta: cadastra a pessoa e o veículo,
compara os planos, ajusta, gera a cotação e envia um link que o cliente abre no celular, sem login. O
administrador edita preços, planos, regionais e usuários pela tela.

**App:** https://motor-de-cotacoes-zeta.vercel.app

| Documento | Para quê |
|---|---|
| [Manual de como cotar](docs/MANUAL.md) | O passo a passo, com imagens |
| [Decisões do projeto](docs/decisoes.md) | O que foi decidido onde o enunciado deixa margem, e por quê |
| [Enunciado](docs/playbook.md) | As regras de cálculo, citadas no código e nos testes como R1 a R26 |
| [Relatórios de revisão](docs/revisao/) | O que foi testado em cada fase |

Atalaia é uma marca fictícia, criada para este teste técnico. O nome e o farol vêm de torre de vigia:
quem cuida de longe e avisa antes.

## Acessos de teste

Há um vendedor (`vendedor@example.com`) e um administrador (`admin@example.com`). Os e-mails são públicos;
**só as senhas são enviadas na entrega**.

> O administrador de teste altera de verdade os preços, os planos e os acessos do app publicado. Para
> voltar tudo ao original, veja [Restaurar os dados originais](#restaurar-os-dados-originais).

## Como funciona

**Stack:** Next.js 16 (App Router) e TypeScript, Supabase (Postgres, login e RLS), Tailwind CSS 4 com
shadcn/ui, Vitest e Vercel.

```
navegador ──> servidor Next.js ──> Supabase (RLS em todas as tabelas)
    │                │
    └── motor puro ──┘     o mesmo código calcula na tela e confere no servidor
```

- **Motor puro** ([src/lib/motor](src/lib/motor)). Uma função sem banco e sem rede: recebe a entrada e o
  catálogo e devolve erro, fora da tabela ou os planos. Dinheiro é sempre inteiro, em centavos. Na tela,
  recalcula a cada toque. Ao gerar a cotação, o servidor calcula de novo e não confia no total enviado.
- **Catálogo do banco** ([src/lib/catalogo](src/lib/catalogo)). Preços, planos e listas de veículos vêm do
  Postgres, em uma consulta só. Nada disso fica fixo no código.
- **RLS** ([supabase/migrations](supabase/migrations)). O vendedor só alcança as próprias negociações, e só
  o administrador grava a configuração. O banco confere isso mesmo que a tela ou a ação falhem. A chave
  secreta do Supabase só existe no servidor.
- **Cotação imutável.** Cada cotação grava um retrato completo, e um trigger recusa alteração e exclusão.
  Mudar um preço não muda as cotações nem as propostas já geradas.

| Pasta | O que tem |
|---|---|
| `src/app` | Telas e ações do servidor |
| `src/lib` | Motor, catálogo, regras dos formulários e acesso ao banco |
| `src/components` | Componentes de tela |
| `scripts` | Migrations, carga de dados, conferência e teste de acesso |
| `tests` | Testes de unidade e com Postgres em memória |
| `docs` | Enunciado, dados originais, decisões, manual e relatórios |

## Como rodar

Você precisa do Node 22 e de um projeto no [Supabase](https://supabase.com) (o plano gratuito serve).

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Copie `.env.example` para `.env.local` e preencha. Cada variável tem um comentário dizendo onde achar o
   valor. Escolha você os e-mails e as senhas dos usuários de teste (`SEED_...`).

3. Crie as tabelas, carregue os dados e os usuários de teste:

   ```bash
   npm run db:migrar
   npm run seed
   ```

4. Abra o app em http://localhost:3000:

   ```bash
   npm run dev
   ```

Para publicar na Vercel, configure só as três variáveis do Supabase: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`. `DATABASE_URL` e `SEED_...` são só dos
scripts e não devem ir para lá.

### Conferir

| Comando | O que faz | Precisa do Supabase |
|---|---|---|
| `npm test` | Regras de cálculo, formulários e banco em memória com as migrations reais | Não |
| `npm run typecheck` e `npm run lint` | Tipos e estilo do código | Não |
| `npm run conferir` | Os 10 casos do enunciado, ao centavo, com os preços que estão no banco | Sim, só lê |
| `npm run rls` | Tenta ler e gravar o que cada perfil não pode, e confere que o banco recusa | Sim, desfaz o que grava |

Se alguém editou os preços, o `conferir` acusa a diferença. É o esperado.

### Restaurar os dados originais

```bash
npm run seed -- --recarregar
```

Apaga as edições da Configuração e recarrega o `docs/dados.json`. Também devolve aos dois usuários de
teste o nome, a senha, o perfil, a base, o WhatsApp e o acesso que estão no `.env.local`. Negociações,
cotações e propostas não mudam.

Se uma base criada depois já tiver negociações ou outros usuários, o comando recusa e deixa a configuração
como estava. Os acessos de teste voltam mesmo assim.

`npm run limpar-operacao` é outra coisa: apaga para sempre **todas** as negociações, cotações e
propostas. Pede confirmação digitada.
