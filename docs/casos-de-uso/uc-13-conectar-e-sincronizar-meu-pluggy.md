# UC-13 · Conectar bancos e sincronizar transações via Meu Pluggy

- **Ator:** Membro autorizado do casal
- **Telas:** `Preferências & Conta` ou `04 · Ganho & Fechamento` → **Open Finance (Meu Pluggy)** / **Últimos lançamentos** / **Regras de Categorização**
- **Referência arquitetural:** [ADR-0003](../adr/0003-modo-privado-casal-e-integracao-meu-pluggy.md)
- **Objetivo:** Conectar contas bancárias e cartões de cada membro do casal via **Meu Pluggy (`meu.pluggy.ai`)** para importar entradas e gastos automaticamente, evitando dupla contagem e preservando ajustes manuais.
- **Pré-condição:** O membro do casal já conectou sua instituição financeira no `meu.pluggy.ai` e obteve `clientId`, `clientSecret` e `itemId` no `dashboard.pluggy.ai`.

## Fluxo principal (Cadastrar conexão e sincronizar)
1. Cada membro do casal acessa **Open Finance (Meu Pluggy)** na sua própria conta logada do dindin e toca em **+ Conectar banco**.
2. Informa um apelido para a conexão (ex.: *"Meu Nubank"*), `clientId`, `clientSecret` e `itemId` (as contas descobertas pertencem automaticamente ao usuário logado; o parceiro conecta suas próprias instituições na conta dele).
3. Ao salvar, a API Hono valida as credenciais na `https://api.pluggy.ai`, cifra o `clientSecret` usando **AES-256-GCM** (`PLUGGY_ENCRYPTION_KEY`), persiste a conexão em `pluggy_connections` (isolada por `auth.uid() = user_id`) e descobre automaticamente as **Contas Conectadas** (`pluggy_accounts`, criando ou vinculando **Cartões** do dindin para contas `CREDIT`).
4. Em seguida, o usuário aciona **Sincronizar agora** (ou aguarda a execução do Webhook / Cron Trigger) para importar os lançamentos da **Competência** de forma idempotente via `external_id`.
5. Para cada novo lançamento importado, o motor aplica as **Regras de Categorização** do **Espaço do Casal** (`pluggy_category_rules`) ou heurísticas automáticas, marca pagamentos de fatura e transferências internas entre contas do casal como `is_ignored = true` e reflete os valores imediatamente no **Painel do Mês** e no **Tubo de Sobra**.

## Fluxo principal (Sincronização contínua e curadoria)
1. Quando chegam novas transações ou atualizações no banco, o Pluggy envia um webhook assinado (`X-Pluggy-Signature`), validado pela API com `PLUGGY_WEBHOOK_SECRET`, e o **Cloudflare Cron Trigger** executa reconciliação periódica de segurança.
2. O usuário pode abrir um **Lançamento** sincronizado para alterar sua **Categoria**, editar a descrição ou marcar/desmarcar **Transação Ignorada (`is_ignored`)** (ex.: pagamento da fatura do cartão ou transferência Pix entre os dois membros do casal).
3. Ao realizar qualquer alteração manual, o sistema grava `manual_override = true`, impedindo que sincronizações posteriores revertam a escolha do casal.
4. O usuário também pode criar ou editar **Regras de Categorização** (ex.: *"Sempre que descrição contiver `IFOOD`, categorizar em Lazer"* ou *"Transferência entre nós → ignorar"*).

## Fluxos alternativos e exceções
- **A1 (Sincronização manual sob demanda):** Na tela de **Open Finance (Meu Pluggy)** (ou pelo botão rápido no cabeçalho do Painel), o usuário pode tocar em **Sincronizar agora** para puxar imediatamente novos lançamentos sem aguardar o próximo ciclo do Cron Trigger.
- **A2 (Lançamento manual complementar):** Gastos em dinheiro vivo ou combinações informais continuam podendo ser lançados normalmente pela tela `03 · Lançar Gasto`, coexistindo sem conflito com os lançamentos sincronizados.
- **E1 (Credenciais inválidas ou `itemId` expirado no Pluggy):** Se a API do Meu Pluggy retornar erro de autenticação ou item desconectado, o sistema registra o status de erro na conexão sem apagar os lançamentos já importados e orienta o usuário a renovar o consentimento no `meu.pluggy.ai`.
- **E2 (Assinatura de webhook inválida):** Requisições no endpoint de webhook sem `X-Pluggy-Signature` válido são rejeitadas com HTTP `401` antes de qualquer escrita no banco.

## Resultado esperado
Contas e cartões do casal permanecem sincronizados automaticamente com zero dupla contagem entre pagamento de fatura e compras, zero sobrescrita de edições manuais e proteção total do `clientSecret` em repouso.
