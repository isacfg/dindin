# Como conectar seus bancos via Open Finance (Meu Pluggy)

Este guia mostra passo a passo como conectar suas contas bancárias e cartões de crédito ao **dindin** usando o **Meu Pluggy** (serviço gratuito de Open Finance Brasil para uso pessoal).

Funciona tanto na **[versão hospedada](https://dindin.ryanpaulista2610.workers.dev/)** quanto na sua própria instância **self-hosted**.

---

## Como funciona (e por que é seguro)

- **Somente leitura via Open Finance Brasil:** você autoriza o compartilhamento diretamente no aplicativo ou site oficial do seu banco, dentro das regras do Banco Central. Nem o Meu Pluggy nem o dindin conseguem movimentar dinheiro ou fazer transferências.
- **O dindin nunca vê a senha do seu banco:** você informa apenas as credenciais de API da sua conta pessoal no Meu Pluggy (`Client ID`, `Client Secret` e `Item ID`).
- **Criptografia e isolamento:** o `Client Secret` é cifrado em repouso com **AES-256-GCM** (IV único por registro) e nunca retorna para o navegador. Mesmo no **Modo Casal**, a política de banco (`RLS`) garante que apenas a sua conta lê as suas conexões — o(a) parceiro(a) vê os lançamentos compartilhados, nunca suas chaves.

---

## Pré-requisitos

- Uma conta no **dindin** (você pode criar gratuitamente em [dindin.ryanpaulista2610.workers.dev](https://dindin.ryanpaulista2610.workers.dev/) ou na sua instância própria).
- Acesso ao aplicativo do(s) banco(s) que deseja conectar (Nubank, Inter, Mercado Pago, Itaú, Bradesco, Santander, Banco do Brasil, Caixa, C6, XP, entre outros).

---

## Passo 1 · Conectar seu banco no Meu Pluggy

1. Acesse **[meu.pluggy.ai](https://meu.pluggy.ai)** e crie uma conta gratuita (ou entre se já tiver uma).
2. Clique para **conectar uma nova instituição financeira** e escolha o seu banco.
3. Siga o fluxo oficial do **Open Finance**: você será redirecionado para o app/site do banco para confirmar o consentimento de leitura de contas, cartões e transações.
4. Ao voltar para o Meu Pluggy, aguarde alguns segundos até o status da conexão aparecer como sincronizado/atualizado.

> **Tem mais de um banco?** Você pode conectar quantas instituições quiser dentro da mesma conta do Meu Pluggy (por exemplo: Mercado Pago + Inter + Nubank). Cada instituição gera o seu próprio **`Item ID`**.

---

## Passo 2 · Obter o `Client ID` e o `Client Secret`

1. Acesse **[dashboard.pluggy.ai](https://dashboard.pluggy.ai)** usando o **mesmo e-mail** da sua conta no Meu Pluggy.
2. No menu lateral, abra **Applications** (Aplicações) e crie uma aplicação (ou abra a sua aplicação existente).
3. Copie o **`Client ID`** e o **`Client Secret`**.

> [!IMPORTANT]
> O **`Client Secret`** costuma ser exibido apenas no momento da criação da aplicação. Guarde-o em um gerenciador de senhas. Se você conectar 2 ou 3 bancos diferentes no dindin, **reutiliza o mesmo `Client ID` e `Client Secret`** em todos eles — só muda o `Item ID`.

---

## Passo 3 · Copiar o `Item ID` do banco conectado

O **`Item ID`** é o identificador único (um código no formato UUID, ex.: `1a28f3b0-....-41ab`) que representa **um banco específico conectado** no Meu Pluggy.

- Uma única conexão (1 `Item ID`) já traz **todas as subcontas daquele banco** — por exemplo, a conta corrente **e** o cartão de crédito do mesmo banco são descobertos automaticamente juntos.
- No painel do Meu Pluggy / Dashboard Pluggy, abra a lista de conexões (*Items* / bancos conectados) e copie o **`Item ID`** da instituição que você quer importar.

---

## Passo 4 · Cadastrar a conexão no dindin

1. Abra o **dindin** e entre na sua conta.
2. Vá em **Preferências e conta** (toque no **Dindin Bot** no canto superior esquerdo) → **Open Finance (Meu Pluggy)** — ou acesse pelo atalho **Open Finance (Meu Pluggy)** no fim da aba **Renda**.
3. Toque em **+ Conectar banco** e preencha os campos:

| Campo no dindin | O que preencher | Exemplo |
| :--- | :--- | :--- |
| **Apelido da conexão** | Nome curto de sua escolha para identificar o banco na tela. Se tiver vários bancos, dê um nome claro para cada um. | `Mercado Pago`, `Banco Inter`, `Nubank (Ryan)` |
| **Client ID** | O `Client ID` copiado do `dashboard.pluggy.ai`. | `a1b2c3d4-...` |
| **Client Secret** | O `Client Secret` copiado do `dashboard.pluggy.ai`. | *(fica oculto e é cifrado com AES-256-GCM)* |
| **Item ID** | O `Item ID` da instituição bancária específica conectada no Meu Pluggy. | `1a28f3b0-...` |

4. Toque em **Conectar banco**.

O dindin valida as credenciais diretamente na API do Meu Pluggy, salva o segredo cifrado e descobre automaticamente as contas correntes e os cartões vinculados àquele `Item ID`.

> **Como adicionar um segundo banco?** Basta tocar em **+ Conectar banco** novamente, escolher outro apelido (ex.: `Banco Inter`), informar o **mesmo `Client ID` e `Client Secret`** e colar o **`Item ID` do segundo banco**.

---

## Passo 5 · Escolher contas e sincronizar

Logo após conectar:

1. Em **Contas conectadas**, você verá cada conta corrente e cartão encontrado naquele banco com um seletor liga/desliga.
   - Deixe **ligadas** as contas que deseja acompanhar no mês e **desligue** qualquer conta secundária que não queira importar.
2. Toque em **Sincronizar agora** (ou use o botão de sincronização rápida `↻` no topo do **Painel**).
3. Na primeira sincronização, o dindin busca os lançamentos dos **últimos 90 dias** e organiza tudo automaticamente por competência (`YYYY-MM`).
4. Depois disso, além da sincronização manual quando você quiser, o dindin sincroniza automaticamente **duas vezes por dia** (`10h` e `22h` UTC, ou `07h` e `19h` no horário de Brasília).

---

## O que o dindin organiza automaticamente para você

### 1. Sem dupla contagem
Para manter a **Sobra do mês** fiel à realidade, o dindin detecta e move automaticamente para **Renda → Ignorados / Transferências**:
- **Transferências internas** entre contas próprias ou entre as contas do casal (ex.: Pix da sua conta no Inter para sua conta no Mercado Pago);
- **Movimentações espelhadas de cofrinhos/reservas** na mesma conta;
- **Estornos e reembolsos** (pareando o crédito de reembolso com o débito cancelado);
- **Micro rendimentos diários** de saldo em conta;
- **Créditos internos da fatura** do cartão.

Os itens comprados no **cartão de crédito** aparecem organizados dentro de **Faturas do mês** (com gráfico por categoria e filtro), enquanto o **pagamento da fatura** na conta bancária contabiliza nos gastos do mês — evitando somar o mesmo gasto duas vezes. Se quiser incluir manualmente qualquer item ignorado nos totais, basta expandir **Ignorados / Transferências** na aba **Renda** e tocar em **Incluir**.

### 2. Apelidos preservando o extrato + Regras automáticas
Muitos Pix e pagamentos aparecem no extrato com nomes técnicos ou de terceiros (ex.: `Pagamento com Pix FULANO DE TAL LTDA`). No dindin:
- Toque em qualquer gasto (expandindo a categoria ou fatura no **Painel**) ou em qualquer entrada/gasto na aba **Renda**.
- Edite o **Nome** para algo fácil de reconhecer (ex.: `Barbearia`, `Feira`, `Mãe`) e, se for gasto, escolha a **Categoria**.
- Marque **"Lembrar..."** para salvar uma regra automática — o dindin aplica na hora aos outros lançamentos iguais do seu histórico e automaticamente nas próximas sincronizações.
- O texto original do banco continua salvo discretamente abaixo do campo (`Extrato: ...`) com botão **Restaurar** caso queira voltar atrás. Você pode gerenciar ou apagar regras salvas em **Open Finance (Meu Pluggy) → Regras aprendidas**.

### 3. Origem de cada lançamento
Tanto nas listas quanto ao abrir o modal de edição, o dindin exibe a origem de cada item — por exemplo:
- **`Importado · Mercado Pago` (`Conta ••560-5`)** para lançamentos vindos do Open Finance;
- **`Lançamento manual`** (com data e hora do registro) para lançamentos cadastrados no botão `+`.

### 4. Reservas & Cofrinhos
Se o seu banco expuser investimentos (RDB, CDB, fundos, caixinhas) no endpoint `/investments` do Open Finance, eles aparecem automaticamente em **Renda → Reservas**. Para bancos que ainda não compartilham cofrinhos via Open Finance (como ocorre atualmente no Mercado Pago), você pode acompanhá-los cadastrando reservas manuais no botão **Nova reserva**.

### 5. Uso em casal (`Casal | Meu | Parceiro(a)`)
No **Espaço do Casal**, cada pessoa conecta os próprios bancos **dentro da sua própria conta** no dindin seguindo os mesmos passos acima. Os lançamentos de ambos passam a aparecer consolidados na visão **Casal** (com crachá identificando de quem é cada item), enquanto as credenciais do Meu Pluggy permanecem privadas de cada membro.

---

## Dúvidas e problemas comuns

| Situação | Como resolver |
| :--- | :--- |
| **"Credenciais do Meu Pluggy inválidas"** | Confira se o `Client ID` e o `Client Secret` foram colados sem espaços extras e se pertencem à aplicação correta em `dashboard.pluggy.ai`. |
| **"Item não encontrado"** | Verifique se o `Item ID` pertence à **mesma conta/aplicação** do `Client ID` usado. |
| **O banco parou de atualizar após alguns meses** | Consentimentos do Open Finance Brasil têm prazo de validade (geralmente 12 meses) ou podem pedir reautenticação pelo banco. Abra **[meu.pluggy.ai](https://meu.pluggy.ai)**, renove a conexão com o banco e depois toque em **Sincronizar agora** no dindin. |
| **Quero remover um banco sem perder meu histórico** | Em **Open Finance (Meu Pluggy)**, toque em **Remover** na conexão desejada. As credenciais são apagadas e **todos os lançamentos já importados permanecem salvos** na sua conta. |
| **Como editar um lançamento sem ser sobrescrito na próxima sync?** | Qualquer edição manual (nome, categoria, valor ou ignorar) ativa automaticamente a proteção `manual_override`: sincronizações futuras respeitam sua edição. |

---

## (Opcional · Self-Hosting) Sincronização em tempo real via Webhook

Se você hospeda sua própria instância do dindin na Cloudflare Workers e configurou o secret `PLUGGY_WEBHOOK_SECRET`, pode habilitar atualizações quase em tempo real cadastrando no `dashboard.pluggy.ai` um webhook apontando para:

```text
https://<seu-dominio-ou-worker>/api/webhooks/pluggy
```

Para mais detalhes sobre self-hosting, variáveis de ambiente e modo privado, consulte o [**Guia de Deploy Privado**](deploy-privado-cloudflare-supabase.md).
