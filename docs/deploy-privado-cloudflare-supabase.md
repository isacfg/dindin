# Guia de Deploy Privado — Cloudflare Workers + Supabase + Meu Pluggy

Passo a passo prático para publicar o **dindin** como aplicativo **privado do casal** (restrito a 2 contas autorizadas) com sincronização automática de contas e cartões via **Meu Pluggy (`meu.pluggy.ai`)**.

---

## Pré-requisitos

- Conta no **Supabase** com o projeto criado e migrations de `supabase/migrations/` aplicadas.
- Conta na **Cloudflare** autenticada localmente (`npx wrangler login`).
- Acesso ao **Meu Pluggy** (`https://meu.pluggy.ai`) e ao painel de desenvolvedor (`https://dashboard.pluggy.ai`).
- Node.js 20+ e dependências instaladas (`npm install`).

---

## Prepare as contas e o banco

Aplique as migrations do Supabase até `0010_agent_auth.sql`. A migration `0009_better_auth.sql` importa contas e a `0010_agent_auth.sql` cria as tabelas de agentes e de proteção contra reutilização de tokens. Em um app existente, faça o backup antes de aplicar a migration. A importação inclui os hashes das senhas e os vínculos Google. Os UUIDs que identificam os dados financeiros são preservados. As sessões antigas precisam de um novo login.

Para fechar o cadastro desde a primeira publicação, crie as contas autorizadas no painel **Authentication → Users** do Supabase antes de aplicar a migration. Se o banco já estiver migrado, configure o envio de e-mail, preencha `ALLOWED_EMAILS` com as contas autorizadas e mantenha `BETTER_AUTH_DISABLE_SIGNUP=false` durante o cadastro. Depois que os usuários confirmarem seus e-mails, defina `BETTER_AUTH_DISABLE_SIGNUP=true`.

Para um projeto existente, desative novas inscrições no Supabase Auth durante a migração. Revise os provedores e as sessões legadas após validar o acesso pelo Better Auth.

## Configure o Worker

- Defina `BETTER_AUTH_URL` como a origem HTTPS do app. Para desenvolvimento no navegador, use `http://localhost:5173`. As passkeys ficam vinculadas ao domínio. [Configuração de passkeys no Better Auth](https://better-auth.com/docs/plugins/passkey)
- Gere `BETTER_AUTH_SECRET` com `openssl rand -base64 32`.
- Aponte `BETTER_AUTH_DATABASE_URL` para a conexão PostgreSQL do Supabase ou configure o binding Hyperdrive `AUTH_DB`. O usuário do banco precisa de acesso de leitura e escrita ao esquema `dindin_auth`. Mantenha o esquema fora da lista de schemas expostos pela Data API.
- Gere uma chave com `npx supabase gen signing-key --algorithm ES256` e importe-a na aba **JWT Signing Keys** do Supabase. Ative a chave e guarde o JWK privado com o mesmo `kid` no segredo `SUPABASE_RLS_JWK`. [Importar uma chave de assinatura no Supabase](https://supabase.com/docs/guides/auth/signing-keys)
- Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY` e, para o webhook e a sincronização agendada, `SUPABASE_SERVICE_ROLE_KEY`. Se você ativar o Meu Pluggy, configure também `PLUGGY_ENCRYPTION_KEY` e `PLUGGY_WEBHOOK_SECRET`. Gere a chave de criptografia com `openssl rand -base64 32`.
- Para permitir apenas as contas do casal, configure `ALLOWED_EMAILS` e `BETTER_AUTH_DISABLE_SIGNUP=true`.
- Para habilitar sugestões de emoji e categoria, configure `GEMINI_API_KEY` como segredo do Worker. O Gemini Decision 1 recebe a descrição e as opções de classificação. [Documentação do modelo](https://aistudio.google.com/docs/models/gemini-decision-1)
- Para habilitar o Google, configure `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` e cadastre `/api/auth/callback/google` na origem do app como URI de redirecionamento.
- Para habilitar confirmação de cadastro e recuperação de senha por e-mail, configure `RESEND_API_KEY` e `AUTH_EMAIL_FROM` com um remetente verificado.

Em produção, use `npx wrangler secret put NOME_DO_SEGREDO` para configurar segredos. No ambiente local, preencha `.dev.vars` a partir de [`.env.example`](../.env.example). O frontend web e a API precisam compartilhar a mesma origem.

## Valide e publique

```bash
npm run typecheck
npm test
npm run build
npx wrangler deploy
```

Entre com a senha existente ou pelo Google, se configurado. Abra **Preferências e conta** e selecione **Adicionar passkey**. Saia e use **Entrar com passkey** no mesmo domínio. Confira se as contas continuam vendo os lançamentos esperados antes de encerrar os acessos legados.

## Delegue acesso a um agente

1. Na sua conta, abra **Preferências e conta → Agentes da minha conta**. Dê um nome ao dispositivo do agente e selecione **Gerar código de pareamento**.
2. Configure o agente para descobrir o serviço em `/.well-known/agent-configuration` na origem do dindin. Use o código de uso único para parear a chave pública do dispositivo em `/api/auth/host/enroll`. [Protocolo Agent Auth e configuração do cliente](https://better-auth.com/docs/plugins/agent-auth)
3. Depois que o agente solicitar acesso, abra o link de aprovação fornecido por ele. Compare o código, confira o nome e selecione as permissões que você quer conceder.
4. Para interromper o acesso, volte a **Agentes da minha conta** e selecione **Revogar**.

As permissões disponíveis cobrem consultas, configurações, classificação por descrição e registro de contas pendentes. Os agentes ficam vinculados à conta que aprovou o acesso. Cada chamada usa um token assinado de curta duração. As permissões concedidas pela tela expiram em uma hora.

## Conecte um cliente MCP

Abra **Preferências e conta → Agentes da minha conta → Conectar via MCP** e copie a configuração. A ponte oficial do Agent Auth usa MCP via stdio, guarda a chave do agente no cliente e gera um token por chamada. Configure `AGENT_AUTH_ENCRYPTION_KEY` no ambiente do cliente para criptografar as chaves locais. Use as ferramentas da ponte para descobrir o DinDin, parear o dispositivo e pedir as permissões que deseja aprovar. [Ponte MCP oficial do Agent Auth](https://github.com/better-auth/agent-auth)

Clientes que já assinam tokens do Agent Auth também podem usar o endpoint HTTP `/mcp`. O catálogo de ferramentas é público. Para chamar uma ferramenta, envie um JWT novo no cabeçalho `Authorization: Bearer …`, com a audiência `default_location` publicada em `/.well-known/agent-configuration` e com a ferramenta no escopo. Autenticação por cookie e OAuth genérico do cliente MCP não substituem o pareamento do Agent Auth. [Transporte Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

As ferramentas cobrem competências, lançamentos, faturas, recorrências, contas a pagar, categorias, cartões, reservas, conexões bancárias e regras automáticas. O resumo do casal continua sujeito às permissões do titular. Aprove as ferramentas de configuração separadamente para editar preferências, categorias, cartões, reservas, conexões e regras. A lista de conexões apresenta os campos visíveis no app e exige a permissão de consulta do Open Finance. O MCP mantém fora do catálogo as credenciais bancárias, as chaves de acesso e as operações de pagamento.

## Conecte os bancos pelo Meu Pluggy

> Para um guia detalhado voltado ao uso no dia a dia (incluindo múltiplos bancos, apelidos, regras e solução de problemas), veja [**Como conectar seus bancos via Open Finance (Meu Pluggy)**](./conectar-meu-pluggy.md).

1. Acesse **`https://meu.pluggy.ai`** e conecte suas instituições financeiras (Nubank, Itaú, Inter, etc.) via Open Finance Brasil.
2. Acesse **`https://dashboard.pluggy.ai`** e obtenha:
   - `clientId`
   - `clientSecret`
   - `itemId` de cada conexão bancária conectada
3. *(Opcional para tempo real)* No painel da Pluggy, aponte o webhook de transações para `https://dindin.seu-subdominio.workers.dev/api/webhooks/pluggy` usando o mesmo segredo de `PLUGGY_WEBHOOK_SECRET`.
4. Abra o **dindin** no celular, toque em **Entrar no dindin** e faça login na sua conta autorizada (cada membro do casal cadastra suas próprias conexões na sua respectiva conta).
5. Acesse **Preferências e conta → Open Finance (Meu Pluggy) → + Conectar banco**, informe o apelido da conexão, `clientId`, `clientSecret` e `itemId` e salve.
6. O dindin validará as credenciais na Pluggy, cifrará o `clientSecret` com **AES-256-GCM** e descobrirá suas **Contas Conectadas** e cartões automaticamente. Em seguida, toque em **Sincronizar agora** (ou aguarde o Webhook/Cron Trigger) para importar os lançamentos.
