# Publique o DinDin na Cloudflare

O Cloudflare Worker serve o frontend, a API e o MCP. O D1 guarda as contas e os dados financeiros.

## Prepare o D1

Use Node.js 20.19 ou Node.js 22.12 em diante. Instale as dependências com `npm ci`.

```bash
npx wrangler login
npx wrangler d1 create dindin
```

Copie o `database_id` retornado para o binding `DB` de [`wrangler.jsonc`](../wrangler.jsonc). Aplique as migrações do Better Auth e dos registros financeiros.

```bash
npx wrangler d1 migrations apply DB --remote
```

## Configure o acesso

Defina as variáveis do Worker pelo painel Cloudflare ou por `npx wrangler secret put NOME_DA_VARIAVEL`. Use [`.env.example`](../.env.example) como referência.

- Defina `BETTER_AUTH_URL` como a origem HTTPS do app. O domínio define onde as passkeys funcionam. [Configuração de passkeys no Better Auth](https://better-auth.com/docs/plugins/passkey)
- Defina `BETTER_AUTH_SECRET` com um valor gerado por `openssl rand -base64 32`.
- Preencha `ALLOWED_EMAILS` com os e-mails autorizados, separados por vírgula. Use `BETTER_AUTH_DISABLE_SIGNUP=false` para criar as contas da lista. Depois da criação, use `BETTER_AUTH_DISABLE_SIGNUP=true` para fechar os cadastros.
- Para cadastrar por e-mail e recuperar senhas, configure `RESEND_API_KEY` e `AUTH_EMAIL_FROM` com um remetente verificado. Defina `VITE_ALLOW_SIGNUP=true` antes do build para exibir o formulário.
- Para entrar pelo Google, configure `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Registre `/api/auth/callback/google` na origem do app como URI de redirecionamento.
- Para usar o Meu Pluggy, gere `PLUGGY_ENCRYPTION_KEY` com `openssl rand -base64 32`. Para receber webhooks, configure também `PLUGGY_WEBHOOK_SECRET`.
- Para sugerir emojis e categorias no app, configure `GEMINI_API_KEY`. [Documentação do Gemini Decision 1](https://aistudio.google.com/docs/models/gemini-decision-1)

## Publique e verifique

```bash
npm run typecheck
npm test
npm run build
npx wrangler deploy --config dist/dindin/wrangler.json
```

Entre com e-mail e senha ou com o Google, conforme a configuração. A conta sem passkey oferece o cadastro após o login. Cadastre uma passkey, encerre a sessão e entre novamente com ela no mesmo domínio.

Para testar localmente, copie `.env.example` para `.dev.vars` e use `http://localhost:5173` como `BETTER_AUTH_URL`. Aplique as migrações com `npx wrangler d1 migrations apply DB --local` e inicie com `npm run dev`.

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
