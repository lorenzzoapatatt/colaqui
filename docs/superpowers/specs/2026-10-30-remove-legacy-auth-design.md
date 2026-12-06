# Remoção completa da autenticação própria

## Intenção

Remover da base do Colaqui a autenticação de proprietário implementada na `feature/colaqui-001`. Durante os testes locais, o catálogo ficará acessível sem login. A autenticação futura será implementada separadamente com Clerk, sem reaproveitar senhas, sessões ou tabelas do mecanismo antigo.

## Objetivos

- Abrir dashboard, catálogo, cadastro, edição, fotos e APIs de produtos sem sessão.
- Remover telas e APIs de setup, login, logout e troca de senha.
- Remover todo o módulo `src/modules/auth`, o script administrativo de recuperação e o proxy usado apenas como barreira de autenticação.
- Remover Argon2 e toda configuração secreta ligada ao mecanismo antigo.
- Remover `Owner`, `OwnerSession` e `LoginAttempt` por uma nova migration Prisma.
- Preservar produtos, fotos, canais, anúncios, tarefas assistidas e vendas existentes.
- Atualizar testes, CI e documentação para refletir o modo local sem autenticação.

## Não objetivos

- Instalar ou configurar Clerk nesta branch.
- Criar um modo configurável para alternar entre autenticação ligada e desligada.
- Introduzir usuários múltiplos, organizações ou `ownerId` nos produtos.
- Tornar esta versão sem autenticação apropriada para exposição pública na internet.

## Restrições e segurança

- A implementação segue em `feature/colaqui-004`, baseada em `feature/colaqui-003`.
- A migration pode descartar somente dados das três tabelas legadas de autenticação; tabelas de catálogo não podem ser alteradas ou recriadas.
- O README deve avisar explicitamente que o aplicativo está aberto e deve ser usado apenas localmente até a integração com Clerk.
- Nenhum segredo, cookie ou compatibilidade temporária com a autenticação anterior será mantido.
- Rotas removidas devem retornar o comportamento padrão de rota inexistente do Next.js, e não respostas simulando login.
- Voltar ao código da branch anterior depois de aplicar a nova migration exigirá recriar ou restaurar o banco, pois o auth legado dependeria das tabelas removidas.

## Abordagens consideradas

### 1. Remoção completa — escolhida

Apaga o mecanismo antigo de ponta a ponta e cria uma migration incremental para suas tabelas. É a base mais limpa para Clerk e evita carregar dois conceitos de sessão.

### 2. Apenas liberar os bloqueios

Manteria código, dependências e tabelas sem uso. Seria mais rápido no curto prazo, mas deixaria superfícies de manutenção e ambiguidade quando Clerk fosse adicionado.

### 3. Variável `AUTH_DISABLED`

Permitiria alternância, porém criaria dois modos de execução e testes para uma autenticação que será descartada. Foi rejeitada por complexidade sem benefício duradouro.

## Desenho técnico

### Navegação e páginas

`/` continuará sendo o dashboard, mas não consultará proprietário nem exibirá e-mail ou botão de logout. O cabeçalho apresentará o catálogo pessoal e os links de produtos. `/products`, `/products/new`, detalhes e edição deixarão de chamar `requirePageOwner`.

As páginas `/login` e `/setup` e todo o grupo visual de autenticação serão removidos. `src/proxy.ts` também será removido porque sua única responsabilidade atual é exigir o cookie legado.

As regras CSS exclusivas `.auth-shell`, `.auth-card`, `.auth-form` e `.auth-switch` serão removidas. Cookies `colaqui_session` já existentes no navegador não serão lidos nem renovados; eles ficam inertes até expirar ou até o usuário limpar os dados do site. Não será mantida uma rota transitória apenas para apagar cookies do mecanismo descartado.

### APIs

Todas as rotas de produtos e fotos deixarão de importar e chamar `requireRequestOwner`. Validação de payload, ETags, concorrência otimista, processamento de fotos e respostas `ProblemDetails` permanecem inalterados.

`productErrorResponse` deixará de importar ou tratar `AuthError`, preservando os ramos de `ProductError`, `MediaError` e `ZodError`. Route Handlers que precisam receber `context` manterão uma assinatura compatível com Next.js e usarão um nome explícito como `_request` quando o primeiro argumento deixar de ter outra função, sem introduzir erros de lint.

As rotas `/api/auth/setup`, `/api/auth/login`, `/api/auth/logout` e `/api/auth/change-password` serão removidas junto com os auxiliares HTTP e cookies correspondentes.

### Banco de dados

O schema Prisma deixará de declarar `Owner`, `OwnerSession` e `LoginAttempt`. Uma nova migration incremental executará, nesta ordem segura:

1. `DROP TABLE "OwnerSession"`;
2. `DROP TABLE "LoginAttempt"`;
3. `DROP TABLE "Owner"`.

Nenhuma outra tabela, enumeração, índice ou chave estrangeira será modificada. A migration não será reescrita no histórico inicial, para que bancos já criados possam avançar normalmente.

### Dependências e configuração

`@node-rs/argon2`, `AUTH_RESET_SECRET`, `owner:reset-password` e `scripts/reset-owner-password.ts` serão removidos. O parser de ambiente continuará validando PostgreSQL, `APP_URL`, S3/MinIO e limites de fotos.

O lockfile será atualizado pelo pnpm. CI e exemplos de `.env` não carregarão mais segredo de autenticação.

Como `.env` é ignorado pelo Git, a documentação orientará remover manualmente `AUTH_RESET_SECRET` de instalações locais existentes; a aplicação deixará de ler essa chave mesmo que ela permaneça no arquivo.

### Preparação para Clerk

Esta branch não cria abstrações provisórias. Quando Clerk entrar, ele protegerá páginas e Route Handlers com suas integrações oficiais. Como o Colaqui continua sendo um aplicativo pessoal de um único usuário, os produtos permanecerão sem vínculo de usuário até que um requisito real de múltiplas contas exista.

## Testes e critérios de aceite

- Testes de páginas comprovam que dashboard e catálogo renderizam sem proprietário.
- Testes das APIs comprovam que produtos e fotos funcionam sem mock ou cookie de autenticação.
- Testes de configuração comprovam que `AUTH_RESET_SECRET` não é necessário nem exposto.
- Um teste de upgrade aplica a migration inicial, cria registros relacionados em `Product`, `ProductPhoto`, `ChannelConnection`, `Listing`, `ListingAttempt`, `AssistedTask` e `Sale`, aplica a migration de remoção e compara IDs e contagens para provar que nenhuma linha de catálogo foi perdida.
- Testes de banco comprovam que `Owner`, `OwnerSession` e `LoginAttempt` não existem após a migration.
- O E2E começa diretamente no dashboard, cadastra produto, envia e reordena fotos, edita e arquiva sem criar sessão; ao final não existe cookie `colaqui_session`.
- Testes de navegação comprovam 404 para `/login`, `/setup`, `/api/auth/setup`, `/api/auth/login`, `/api/auth/logout` e `/api/auth/change-password`.
- Busca global não encontra imports de `@/modules/auth`, rotas antigas, `AUTH_RESET_SECRET`, `owner:reset-password` ou `@node-rs/argon2` fora de documentação histórica de specs/planos anteriores.
- Lint, TypeScript, testes unitários, integração, E2E, Prisma validate e build de produção passam.

## Impacto para uso local

Após aplicar a migration e iniciar `pnpm dev`, o usuário abrirá diretamente `http://localhost:3000`. Não haverá criação de conta ou login. Esta condição é temporária para testes locais; o README advertirá para não publicar a aplicação sem Clerk ou outra proteção equivalente.
