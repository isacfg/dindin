# Planos e Monetização — dindin

Documento simples de referência com a estratégia de precificação, marketing, canais de distribuição, meios de pagamento e sustentabilidade financeira do **dindin**.

## Conceito de posicionamento

O **dindin** usa o próprio nome e identidade como gancho de marketing e precificação:

> **"Controle seu dinheiro pelo preço de um dindin por mês."**

A proposta é operar como um produto *low-cost* acessível para atrair volume no plano de entrada (**R$ 3/mês**), mantendo margem saudável com infraestrutura enxuta e gerando receita maior nos planos intermediário e automático (Open Finance).

---

## Escada de planos

| Plano | Preço sugerido | Público | O que inclui | Fase |
|---|---|---|---|---|
| **Degustação** | **Grátis** | Visitantes conhecendo o app | Mês atual, até 5 categorias padrão, 1 tema, mascote padrão e Tubo de Sobra | Fase 1 (MVP) |
| **Dindin Tradicional** | **R$ 3/mês** *(Play Store ou R$ 36/ano no Pix)* ou **R$ 4,90/mês** *(mensal Web)* | Quem quer controle manual completo e barato | Histórico de todos os meses, categorias ilimitadas, modos Claro e Escuro, todos os 10 sabores do Dindin Bot e exportação simples (CSV) | Fase 1 (MVP) |
| **Dindin Gourmet** | **R$ 9,90/mês** *(ou R$ 89/ano)* | Quem quer planejamento mais completo sem digitar tudo | Tudo do Tradicional + gastos recorrentes automáticos, metas/cofrinhos manuais, controle de parcelamentos, modo compartilhado (casal/família) e importação de extrato/fatura (CSV/OFX) com categorização automática | Fase 1 / 1.5 |
| **Dindin Automático** | **R$ 19,90 a R$ 24,90/mês** | Quem quer automação total com bancos | Tudo do Gourmet + conexão **Open Finance** puxando automaticamente contas, compras, faturas de cartão de crédito e reservas/investimentos direto para o Tubo de Sobra | Fase 2 (após validação de demanda) |

---

## Canais de distribuição e meios de pagamento

Como a conta de desenvolvedor na **Google Play** já está criada (sem custo adicional de entrada), o **dindin** opera com uma estratégia combinada de **Play Store + Web/PWA**, sincronizada em uma única fonte de verdade no **Supabase** (tabela `subscriptions` vinculada ao `user_id`):

### 1. Site / Web / PWA — **Mercado Pago**
Usado nas campanhas de marketing (Instagram/TikTok/Web), para vender planos anuais com margem máxima e para atender usuários de iPhone sem precisar pagar anuidade da App Store no início.
- **Pix (`~0,99%`, sem taxa fixa elevada):**
  - Em **R$ 3,00** → taxa de ~**R$ 0,03** (líquido **R$ 2,97**).
  - Em **R$ 36,00/ano** → taxa de ~**R$ 0,36** (líquido **R$ 35,64**).
  - Liquidação imediata na conta, gerando QR Code / Copia e Cola via API (`/v1/payments`) para plano anual ou passe mensal.
- **Cartão de crédito recorrente (`~3% a 4,98%`):**
  - Integração via API de assinaturas (`/preapproval`) ou **Checkout Pro** hospedado pelo Mercado Pago (sem manipular dados sensíveis de cartão no app).
- **Segurança de confirmação:** toda liberação de plano ocorre via **Webhook** na **API Hono (Cloudflare Workers)**, validando assinatura da requisição e consultando o status real (`approved` / `authorized`) na API do Mercado Pago antes de atualizar o banco.

### 2. App Android (Google Play Store) — **Google Play Billing**
Obrigatório para assinaturas concluídas dentro do app baixado pela Play Store.
- **Taxa fixa de 15% sobre assinaturas** (desde o primeiro real faturado, sem tarifa fixa extra por transação):
  - Em **R$ 3,00/mês** → taxa de **R$ 0,45** (líquido **R$ 2,55**).
  - Em **R$ 36,00/ano** → taxa de **R$ 5,40** (líquido **R$ 30,60**).
- **Vantagem no mensal de R$ 3:** além de alta confiança e descoberta orgânica na Play Store, o usuário assina em 1 toque (Pix/cartão já salvo no Google) e os 15% tornam o plano mensal de R$ 3 viável sem penalidade de taxa fixa.
- **Gestão simplificada (opcional):** usar **RevenueCat** (gratuito até US$ 2.500/mês de receita rastreada) para validar recibos, renovações e cancelamentos do Google Play Billing e enviar webhooks prontos para a tabela `subscriptions` do Supabase.

### 3. Regra de unificação entre canais
- Quem assina pelo **site (Mercado Pago)** entra no app Android já com o plano liberado (pagando **0%** à Play Store por essa assinatura).
- Quem assina dentro do **app Android (Google Play Billing)** acessa normalmente a versão Web/PWA com o mesmo login.
- *Atenção às políticas da Play Store:* dentro do app publicado na loja, a tela de assinatura deve usar o Google Play Billing (evitando links diretos externos que violem as diretrizes da loja).

---

## Viabilidade de infraestrutura por fase

Como o núcleo do **dindin** é leve (registros financeiros em texto, data e valor), o custo marginal por usuário nos planos manuais é mínimo.

### Fase 1 — Validação e primeiros pagantes
- **Frontend + API Backend (Web/PWA + empacotamento Android):** **Cloudflare Workers + Static Assets** em deploy único com API Hono (plano gratuito com 100 mil req/dia na API e estáticos ilimitados; quando escalar, Workers Paid por US$ 5/mês) + publicação na conta Google Play já existente via Capacitor.
- **Banco de dados + Autenticação (E-mail e Google):**
  - *Validação inicial:* Supabase Free (500 MB de banco e 50 mil MAUs — atenção: pausa após 7 dias sem uso).
  - *Produção com pagantes:* **Supabase Pro (~US$ 25/mês ≈ R$ 150/mês)** — 8 GB de banco, 100 mil MAUs, backups diários e sem pausa.
- **E-mails transacionais:** Resend Free (até 3.000 e-mails/mês).
- **Domínio `.com.br`:** ~R$ 40/ano (~R$ 3,33/mês).
- **Break-even de infraestrutura (Fase 1):** cerca de **55 a 65 assinantes** do plano Tradicional já cobrem 100% da infraestrutura de produção (~R$ 160/mês).

### Fase 2 — Ativação do Open Finance
- A integração bancária regulada no Brasil exige uso de agregador autorizado (ex.: **Pluggy** ou **Belvo**).
- Como agregadores comerciais possuem mensalidade mínima relevante (na Pluggy, a partir de **~R$ 2.500/mês** para o produto de Dados, com exigência de CNPJ e homologação em produção), o Open Finance entra apenas na Fase 2:
  1. Na Fase 1, exibir o plano **Dindin Automático** com botão **"Entrar na lista de espera"** para medir interesse real.
  2. Desenvolver e validar a integração usando o **Sandbox gratuito** do agregador.
  3. Ativar em produção quando a lista de espera / base ativa indicar tração suficiente (**~125 a 150 assinantes** a R$ 19,90–R$ 24,90/mês cobrem o custo fixo com margem).

---

## Regras e cuidados importantes

- **Manter custo variável fora do plano de R$ 3:** recursos com custo por uso (como IA generativa/chat ou bot no WhatsApp API oficial) nunca devem entrar no plano Tradicional; se criados no futuro, ficam restritos a planos superiores ou add-ons.
- **Expectativa honesta sobre "cofrinhos" no Open Finance:** contas, transações, faturas de cartão e investimentos (CDB/RDB, Tesouro, fundos) têm ótima cobertura no Open Finance; já "caixinhas/cofrinhos" variam por banco (frequentemente chegam como saldo em RDB sem o apelido da caixinha), devendo permitir renomeação/organização manual no dindin.
- **Regularização fiscal:** à medida que o faturamento crescer, prever estrutura de CNPJ (Simples Nacional) e emissão automatizada de notas fiscais para assinaturas recorrentes.
