# Colaqui

Aplicativo pessoal para cadastrar itens usados e preparar a venda em vários canais.

## O que existe nesta branch

- catálogo de produtos pessoais com preço em centavos, versão otimista e arquivamento;
- fotos privadas em MinIO ou S3, normalizadas com Sharp e entregues por URL assinada;
- PostgreSQL 17 com Prisma ORM e migrações;
- interface responsiva em Next.js 16, React 19 e TypeScript;
- testes unitários, de integração com PostgreSQL/MinIO e E2E no Chromium;
- CI no GitHub Actions.

**Uso exclusivamente local.** O dashboard e as APIs abrem sem login. Mantenha o servidor em loopback e evite publicar esta versão até integrar o Clerk.

As integrações de publicação ainda não estão nesta branch. O roadmap prevê Mercado Livre por API oficial, OLX quando houver credenciais/API elegíveis e fluxos assistidos para Enjoei e Facebook Marketplace. Não será usada automação que viole termos de uso ou contorne ausência de API oficial.

Consulte o [desenho do Colaqui](docs/superpowers/specs/2026-10-29-colaqui-design.md) e o [desenho da remoção do login legado](docs/superpowers/specs/2026-10-30-remove-legacy-auth-design.md).

## Pré-requisitos

- Git;
- Node.js 24.14.x;
- pnpm 11.25.x via Corepack;
- Docker Desktop com Docker Compose;
- Cursor, opcional, para continuar programando.

## Instalação local no Windows

Execute na cópia de trabalho da `feature/colaqui-004`. Se você já usa o Colaqui, veja a seção de atualização antes de iniciar.

```powershell
corepack pnpm local:dev
```

O comando `local:dev` cria o `.env` somente se ele ainda não existir, instala as dependências, valida o Compose, atualiza o PostgreSQL 17, compila os releases fixados do MinIO a partir dos módulos oficiais, aguarda os serviços ficarem saudáveis, prepara o bucket, gera o Prisma Client, aplica e verifica as migrations e então inicia o Next.js. Ele não exige `corepack enable` nem permissões administrativas.

Abra o dashboard em [http://localhost:3000](http://localhost:3000).

O PostgreSQL local é exposto somente no loopback `127.0.0.1:55432`, pois as portas 5432 e 5433 já podem estar ocupadas no Windows. A API e o console do MinIO também ficam restritos ao computador local; o console abre em [http://127.0.0.1:9001](http://127.0.0.1:9001), usando apenas as credenciais locais documentadas no `.env.example`.

## Abrir no Cursor

O repositório já está na pasta de projetos solicitada. Execute:

```powershell
cursor .
```

Confirme que o Cursor mostra a branch `feature/colaqui-004` antes de editar.

## Comandos principais

```powershell
corepack pnpm local:update       # atualiza Docker/PostgreSQL/MinIO e Prisma
corepack pnpm local:dev          # atualiza tudo e inicia o Next.js
corepack pnpm dev                # inicia somente o servidor Next.js
corepack pnpm lint               # ESLint
corepack pnpm typecheck          # TypeScript estrito
corepack pnpm test:unit          # testes rápidos
corepack pnpm test:integration   # PostgreSQL e MinIO reais
corepack pnpm test:e2e           # recria colaqui_e2e/colaqui-e2e e usa Chromium
corepack pnpm build              # build de produção
```

### O que o atualizador modifica

`local:update` recebe correções da imagem `postgres:17-alpine` e recompila, com bases atualizadas, os releases oficiais fixados `RELEASE.2025-10-15T17-29-55Z` do MinIO e `RELEASE.2025-08-13T08-35-41Z` do cliente `mc`. As antigas imagens `minio/minio` e `minio/mc` foram retiradas do registro oficial, portanto o Colaqui não depende de uma imagem de terceiros. A primeira compilação é mais demorada; as próximas usam o cache do Docker.

A versão principal do PostgreSQL permanece 17 e os volumes `colaqui_postgres-data` e `colaqui_minio-data`, que guardam banco e fotos, não são apagados. O programa Docker Desktop não é atualizado por esse comando; atualize-o pela própria interface do Docker Desktop. O MinIO e o `mc` mantêm a licença AGPLv3 dos projetos oficiais; o código do Colaqui permanece MIT.

Se Docker Desktop não estiver iniciado, o comando para imediatamente com uma orientação. Depois de iniciá-lo, execute `corepack pnpm local:dev` novamente. Para encerrar o Next.js, pressione `Ctrl+C`; se o Windows perguntar `Deseja finalizar o arquivo em lotes (S/N)?`, responda `S` e pressione Enter.

Se o seu `.env` já existia antes desta branch, abra-o e altere somente `S3_ENDPOINT=http://localhost:9000` para `S3_ENDPOINT=http://127.0.0.1:9000`. O endereço IPv4 evita falhas intermitentes `ECONNRESET` entre Node.js e Docker Desktop no Windows; o atualizador não faz essa troca sozinho porque preserva arquivos `.env` existentes.

O E2E nunca apaga o banco `colaqui` nem o bucket `colaqui`; ele opera somente em `colaqui_e2e` e `colaqui-e2e`.

## Atualizar uma instalação existente

`local:dev` e `local:update` aplicam uma migração que exclui as contas, sessões e tentativas de login legadas e preserva o catálogo. Se precisar voltar a uma branch que usa o login antigo, faça um backup antes de executar esses comandos e restaure-o em um banco separado para essa branch.

Você pode remover `AUTH_RESET_SECRET` do seu arquivo `.env` existente.

## Branches

O projeto usa uma sequência única: `feature/colaqui-NNN` para funcionalidades e `fix/colaqui-NNN` para correções. Números nunca são reutilizados. Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

[MIT](LICENSE). Nunca envie `.env`, tokens, fotos pessoais ou dumps de banco para este repositório público.
