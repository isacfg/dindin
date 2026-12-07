# UC-13 · Conectar bancos e sincronizar transações via Meu Pluggy

- **Ator:** Membro autorizado do casal
- **Telas:** `04 · Ganho & Fechamento` → **Conexões Open Finance** / **Últimos lançamentos** / **Regras de Categorização**
- **Referência arquitetural:** [ADR-0003](../adr/0003-modo-privado-casal-e-integracao-meu-pluggy.md)
- **Objetivo:** Conectar contas bancárias e cartões do casal via **Meu Pluggy (`meu.pluggy.ai`)** para importar entradas e gastos automaticamente, evitando dupla contagem e preservando ajustes manuais.
- **Pré-condição:** O membro do casal já conectou sua instituição financeira no `meu.pluggy.ai` e obteve `clientId`, `clientSecret` e `itemId` no `dashboard.pluggy.ai`.

## Fluxo principal (Cadastrar conexão e sincronizar)
1. O usuário acessa a seção **Conexões Open Finance** no dindin.
2. Informa um rótulo para a conexão (ex.: *"Nubank + Itaú — Ryan"*), `clientId`, `clientSecret` e `itemId`, além da atribuição padrão de titularidade (**Meu** ou **Parceiro(a)**).
3. Ao salvar, a API Hono cifra o `clientSecret` usando **AES-256-GCM** (`PLUGGY_ENCRYPTION_KEY`), armazena a **Conexão Open Finance** no **Espaço do Casal** e executa a primeira sincronização contra `https://api.pluggy.ai`.
4. O sistema descobre as **Contas Conectadas** (conta corrente, poupança, cartão de crédito), vincula opcionalmente cartões de crédito a um **Cartão** do dindin e importa as movimentações da **Competência** de forma idempotente via `external_id`.
5. Para cada nova movimentação importada, o motor aplica as **Regras de Categorização** do **Espaço do Casal** (atribuindo **Categoria** ou marcando `is_ignored`) e reflete os valores imediatamente no **Painel do Mês** e no **Tubo de Sobra**.

## Fluxo principal (Sincronização contínua e curadoria)
1. Quando chegam novas transações ou atualizações no banco, o Pluggy envia um webhook assinado (`X-Pluggy-Signature`), validado pela API com `PLUGGY_WEBHOOK_SECRET`, e o **Cloudflare Cron Trigger** executa reconciliação periódica de segurança.
2. O usuário pode abrir um **Lançamento** sincronizado para alterar sua **Categoria**, editar a descrição ou marcar/desmarcar **Transação Ignorada (`is_ignored`)** (ex.: pagamento da fatura do cartão ou transferência Pix entre os dois membros do casal).
3. Ao realizar qualquer alteração manual, o sistema grava `manual_override = true`, impedindo que sincronizações posteriores revertam a escolha do casal.
4. O usuário também pode criar ou editar **Regras de Categorização** (ex.: *"Sempre que descrição contiver `IFOOD`, categorizar em Lazer"* ou *"Transferência entre nós → ignorar"*).

## Fluxos alternativos e exceções
- **A1 (Sincronização manual sob demanda):** Na tela de **Conexões Open Finance**, o usuário pode tocar em **Sincronizar agora** para puxar imediatamente novas movimentações sem aguardar o próximo ciclo do Cron Trigger.
- **A2 (Lançamento manual complementar):** Gastos em dinheiro vivo ou combinações informais continuam podendo ser lançados normalmente pela tela `03 · Lançar Gasto`, coexistindo sem conflito com as movimentações sincronizadas.
- **E1 (Credenciais inválidas ou `itemId` expirado no Pluggy):** Se a API do Meu Pluggy retornar erro de autenticação ou item desconectado, o sistema registra o status de erro na conexão sem apagar os lançamentos já importados e orienta o usuário a renovar o consentimento no `meu.pluggy.ai`.
- **E2 (Assinatura de webhook inválida):** Requisições no endpoint de webhook sem `X-Pluggy-Signature` válido são rejeitadas com HTTP `401` antes de qualquer escrita no banco.

## Resultado esperado
Contas e cartões do casal permanecem sincronizados automaticamente com zero dupla contagem entre pagamento de fatura e compras, zero sobrescrita de edições manuais e proteção total do `clientSecret` em repouso.
