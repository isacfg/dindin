# Publique o DinDin na Cloudflare

O Cloudflare Worker serve o frontend, a API e o MCP. O D1 guarda as contas e os dados financeiros.

## Prepare o D1

Use Node.js 24.22.0. Instale as dependências com `npm ci`.

```bash
npx cf auth login
npx cf d1 create --name dindin
```

Defina `DINDIN_D1_DATABASE_ID` com o UUID que o comando retornou. O [arquivo de configuração](../cloudflare.config.ts) lê esse valor para vincular o Worker ao mesmo banco em que as migrações são aplicadas. [Migrações D1](https://developers.cloudflare.com/d1/reference/migrations/)

## Configure o GitHub Actions

O GitHub Actions roda o typecheck, os testes e uma simulação de deploy em pull requests. Cada push para `production` passa pelos mesmos testes, aplica as migrações remotas e publica o build aprovado. [Cloudflare CLI no CI](https://developers.cloudflare.com/cf/ci/)

1. Adicione `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` aos segredos de Actions. Restrinja o token à conta de destino. Autorize a edição de Workers e D1.
2. Adicione `DINDIN_D1_DATABASE_ID` às variáveis de Actions com o UUID do banco de produção.
3. Adicione `DINDIN_PUBLIC_URL` com a origem HTTPS do Worker para verificar a API após cada publicação. Para disponibilizar o formulário de cadastro por e-mail, adicione `VITE_ALLOW_SIGNUP=true` às variáveis antes de publicar.
4. Envie a branch `production` para o repositório. Abra a aba **Actions** para ver o resultado do deploy.

## Configure o acesso

Defina as variáveis do Worker pelo painel Cloudflare. Use [`.env.example`](../.env.example) como referência.

- Defina `BETTER_AUTH_URL` como a origem HTTPS do app. O domínio define onde as passkeys funcionam. [Configuração de passkeys no Better Auth](https://better-auth.com/docs/plugins/passkey)
- Defina `BETTER_AUTH_SECRET` com um valor gerado por `openssl rand -base64 32`.
- Preencha `ALLOWED_EMAILS` com os e-mails autorizados, separados por vírgula. Use `BETTER_AUTH_DISABLE_SIGNUP=false` para criar as contas da lista. Depois da criação, use `BETTER_AUTH_DISABLE_SIGNUP=true` para fechar os cadastros.
- Para cadastrar por e-mail e recuperar senhas, configure `RESEND_API_KEY` e `AUTH_EMAIL_FROM` com um remetente verificado. Defina `VITE_ALLOW_SIGNUP=true` antes do build para exibir o formulário.
- Para entrar pelo Google, configure `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Registre `/api/auth/callback/google` na origem do app como URI de redirecionamento.
- Para usar o Meu Pluggy, gere `PLUGGY_ENCRYPTION_KEY` com `openssl rand -base64 32`. Para receber webhooks, configure também `PLUGGY_WEBHOOK_SECRET`.
- Para sugerir emojis e categorias no app, configure `GEMINI_API_KEY`. [Documentação do Gemini Decision 1](https://aistudio.google.com/docs/models/gemini-decision-1)

## Ative o primeiro acesso por passkey

Defina `BETTER_AUTH_PASSKEY_ONLY=true` no Worker. Preencha também `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` e `ALLOWED_EMAILS`. Nesse modo, cada usuário autorizado cadastra a primeira passkey com um convite de uso único.

Gere o convite depois de aplicar as migrações. Use `DINDIN_D1_DATABASE_ID` e `DINDIN_PUBLIC_URL` do ambiente de destino.

```bash
node scripts/passkey-invite.mjs pessoa@example.com
```

Entregue o link em particular à pessoa autorizada. Ele expira em 30 minutos. Gerar outro convite para o mesmo endereço invalida o anterior. O convite permite cadastrar a primeira passkey e abre uma sessão após o cadastro. A sessão dura 30 dias desde a última renovação e é renovada com o uso, no máximo uma vez por dia.

## Publique manualmente

```bash
npx cf d1 migrations apply "$DINDIN_D1_DATABASE_ID" --dir migrations
npm run build
npx cf deploy --prebuilt --no-provision
```

Abra o endereço publicado e confira o acesso configurado para a sua conta. Use o mesmo domínio para cadastrar a passkey e entrar novamente.

## Rode o app localmente

Copie `.env.example` para `.dev.vars`. Use `http://localhost:5173` como `BETTER_AUTH_URL`.

```bash
export DINDIN_D1_DATABASE_ID=00000000-0000-4000-8000-000000000001
npx cf d1 migrations apply "$DINDIN_D1_DATABASE_ID" --local --dir migrations
npm run dev
```

## Delegue acesso a um agente

1. Na sua conta, abra **Preferências e conta → Agentes da minha conta**. Dê um nome ao dispositivo do agente e selecione **Gerar código de pareamento**.
2. Configure o agente para descobrir o serviço em `/.well-known/agent-configuration` na origem do dindin. Use o código de uso único para parear a chave pública do dispositivo em `/api/auth/host/enroll`. [Protocolo Agent Auth e configuração do cliente](https://better-auth.com/docs/plugins/agent-auth)
3. Depois que o agente solicitar acesso, abra **Preferências e conta → Agentes da minha conta → Pedidos de acesso**, ou abra o link fornecido pelo agente. Selecione as permissões, use o código fornecido pelo agente e confirme com a passkey se o DinDin pedir.
4. Para interromper o acesso, volte a **Agentes da minha conta** e selecione **Revogar**.

As permissões disponíveis cobrem consultas, configurações, classificação por descrição e registro de contas pendentes. Os agentes ficam vinculados à conta que aprovou o acesso. Cada chamada usa um token assinado de curta duração. As permissões concedidas pela tela expiram em uma hora.

## Conecte um cliente MCP

Abra **Preferências e conta → Agentes da minha conta → Conectar via MCP** e copie a configuração. A ponte oficial do Agent Auth usa MCP via stdio, guarda a chave do agente no cliente e gera um token por chamada. Configure `AGENT_AUTH_ENCRYPTION_KEY` no ambiente do cliente para criptografar as chaves locais. Na ponte, rode `discover_provider` com a origem do DinDin, depois `enroll_host` com o código de uso único. O campo `name` do pareamento é opcional e serve para renomear o dispositivo. Em seguida, rode `connect_agent` com as ferramentas desejadas e aprove o acesso no link retornado. [Ponte MCP oficial do Agent Auth](https://github.com/better-auth/agent-auth)

Clientes que já assinam tokens do Agent Auth também podem usar o endpoint HTTP `/mcp`. O catálogo de ferramentas é público. Para chamar uma ferramenta, envie um JWT novo no cabeçalho `Authorization: Bearer …`, com a audiência `default_location` publicada em `/.well-known/agent-configuration` e com a ferramenta no escopo. Autenticação por cookie e OAuth genérico do cliente MCP não substituem o pareamento do Agent Auth. [Transporte Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

As ferramentas cobrem competências, lançamentos, faturas, recorrências, contas a pagar e a receber, categorias, cartões, reservas, conexões bancárias e regras automáticas. O resumo do casal continua sujeito às permissões do titular. Aprove as ferramentas de configuração separadamente para editar preferências, categorias, cartões, reservas, conexões e regras. A lista de conexões apresenta os campos visíveis no app e exige a permissão de consulta do Open Finance. O MCP mantém fora do catálogo as credenciais bancárias, as chaves de acesso e as operações de pagamento.

### Contas e compras divididas pelo MCP

- `list_payables` lista as contas a pagar. A resposta inclui `fixedExpenses` com as despesas recorrentes do mês consultado. Quando o mês é omitido, a lista cobre todas as contas a pagar e os fixos do mês atual.
- `list_receivables` lista as contas a receber com devedor, vencimento e data de recebimento. O filtro opcional `month` usa o vencimento no formato `YYYY-MM`. Aprove essa permissão no pareamento.
- `create_receivable` registra uma pendência para cada devedor. Informe `description`, `debtor`, `amountCents` em centavos, `dueOn` em `YYYY-MM-DD` e, se precisar, `note`. Aprove essa permissão separadamente.
- Para compras divididas, confira os lançamentos existentes e mostre a proposta ao titular antes de registrar. Quando só a parte do titular estiver em Contas a pagar, deixe os reembolsos em **Só controle**. Na tabela, marque **Recebido** quando o dinheiro entrar. Use **Somar ao saldo** quando a despesa integral tiver entrado no orçamento e o crédito ainda não estiver lançado no banco ou manualmente.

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
