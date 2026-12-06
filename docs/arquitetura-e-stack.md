# Arquitetura e Stack — dindin

Referência técnica oficial do **dindin** para guiar a implementação do MVP e sua evolução com custo mínimo de infraestrutura e alta testabilidade.

---

## Stack definida

| Camada | Tecnologia | Papel no dindin |
|---|---|---|
| **Frontend (Web / PWA)** | **React + Vite + Tailwind CSS + TypeScript** | Interface mobile-first (`390×844`) fiel ao [DESIGN.md](../DESIGN.md) (*Gelado Fosco* e *Companion Noturno*), instalável como PWA (inclusive no iPhone). |
| **App Android (Play Store)** | **Capacitor** | Empacota o mesmo código React/Vite para publicação na Google Play Store (conta já ativa) com acesso ao Google Play Billing. |
| **API Backend** | **Hono (TypeScript)** em **Cloudflare Workers** | API HTTP dedicada (`/api/*`) concentrando regras de negócio, fechamento mensal, validação de payloads (Zod), pagamentos e webhooks. |
| **Deploy & Hospedagem** | **Cloudflare Workers + Static Assets** (`@cloudflare/vite-plugin`) | Deploy unificado em 1 único Worker: assets estáticos entregues no edge sem consumir cota de CPU + rotas `/api/*` atendidas pelo Hono. |
| **Banco de Dados & Auth** | **Supabase (Postgres + Auth)** | Persistência relacional com Row Level Security (RLS), autenticação por E-mail/Senha e Google OAuth. |
| **Pagamentos Web** | **Mercado Pago** (Pix + Checkout/Preapproval) | Checkout de baixo custo no Brasil (~0,99% no Pix) com confirmação segura por webhook na API Hono. |
| **Pagamentos Android** | **Google Play Billing** *(+ RevenueCat opcional)* | Assinaturas in-app na Play Store (15% fixo) sincronizadas na mesma tabela `subscriptions` do Supabase. |
| **Testes & Qualidade** | **Vitest** (+ testes HTTP em memória do Hono) | TDD em fatias verticais nas seams públicas da API e do domínio compartilhado, seguindo [flow-development.md](./flow-development.md). |

---

## Visão geral da arquitetura

```mermaid
flowchart LR
    Web["Web / PWA (iOS & Desktop)"] --> Edge["Cloudflare Worker Único"]
    App["App Android (Capacitor / Play Store)"] -->|"/api/* (Bearer JWT)"| Edge

    subgraph Cloudflare["Cloudflare Edge"]
        Edge -->|"Arquivos estáticos / SPA"| Assets["Static Assets (React + Vite)"]
        Edge -->|"/api/*"| API["API Hono (TypeScript)"]
    end

    Web & App -->|"Login E-mail / Google"| SupaAuth["Supabase Auth"]
    API -->|"Valida JWT + Queries"| SupaDB["Supabase Postgres (RLS)"]
    API -->|"Pix / Assinatura + Webhooks"| MP["Mercado Pago"]
    App -->|"In-App Billing"| Play["Google Play Billing"]
    Play -->|"Webhook (direto ou RevenueCat)"| API
    API -.->|"Fase 2 (pós-validação)"| OF["Open Finance (Pluggy / Belvo)"]
```

---

## Estrutura planejada do repositório

Quando iniciarmos a implementação (seguindo [flow-development.md](./flow-development.md)), o projeto seguirá um monólito modular TypeScript em repositório único:

```text
dindin/
├── src/
│   ├── client/              # App React + Vite + Tailwind (telas, componentes do DESIGN.md, PWA)
│   ├── server/              # API Hono (middlewares de auth, rotas /api/*, serviços, webhooks)
│   └── shared/              # Contratos Zod, tipos de domínio e cálculos puros (Sobra, Tubo de Sobra)
├── supabase/
│   └── migrations/          # Schema SQL versionado, RLS e triggers de onboarding (5 categorias padrão)
├── capacitor.config.ts      # Configuração do build Android para Google Play Store
├── wrangler.jsonc           # Configuração do Cloudflare Worker + Static Assets
└── vite.config.ts           # Integração Vite + @cloudflare/vite-plugin
```

---

## Decisões de arquitetura e segurança

### 1. API Hono centralizada + Supabase como Postgres e Auth
- **Por que não "só frontend falando direto com o banco":** centralizar regras de negócio, fechamento mensal, validação de assinaturas, webhooks do **Mercado Pago**, **Google Play Billing** e futuro **Open Finance** em uma API HTTP limpa melhora a testabilidade (`/tdd` na seam HTTP) e evita espalhar lógica entre front, SQL e funções isoladas.
- **Segurança em camadas:** o cliente autentica no **Supabase Auth** e envia `Authorization: Bearer <jwt>` para `/api/*`. O middleware do Hono valida o JWT em toda rota protegida e opera no Postgres respeitando o `user_id` do usuário (com **RLS ativo no Supabase** como camada extra de proteção).
- **Segredos isolados:** chaves privadas (`MERCADOPAGO_ACCESS_TOKEN`, segredo de webhook, `SUPABASE_SERVICE_ROLE_KEY` apenas para webhooks) vivem exclusivamente nos secrets da Cloudflare (`wrangler secret`), nunca no bundle do frontend nem no APK.

### 2. Deploy unificado na Cloudflare (sem Containers no MVP)
- **Workers Static Assets + Hono:** o `@cloudflare/vite-plugin` compila cliente e servidor em um único artefato deployável via `wrangler deploy` ou integração contínua com `ryanpaulista/dindin` no GitHub.
- **CORS Web vs Android:** na Web, front e API rodam no mesmo domínio (sem CORS); para o app Android empacotado com Capacitor, a API libera CORS explicitamente para a origem do app (`https://localhost` / `capacitor://localhost`) e o build Android usa `VITE_API_BASE_URL` apontando para o domínio de produção.
- **Por que Workers puro e não Cloudflare Containers agora:**
  - *Cloudflare Containers* exige plano pago (**Workers Paid — US$ 5/mês**) + cobrança por uso, sem faixa gratuita.
  - O Worker puro roda no **plano Free (R$ 0 — até 100 mil req/dia na API + estáticos ilimitados)** com cold start próximo de zero e atende integralmente a carga financeira do **dindin**.
  - **Portabilidade sem lock-in:** como o Hono segue o padrão Web `Request`/`Response`, o mesmo código da API pode ser empacotado em um container Docker (Node.js/Bun) em qualquer provedor no futuro com ~5 linhas de adaptador, caso um dia surja necessidade real de container.

### 3. Assinaturas unificadas entre canais
- **Web/PWA (Mercado Pago)** e **Android (Google Play Billing)** gravam na mesma tabela `subscriptions` no Supabase (vinculada ao `user_id`).
- O acesso a recursos pagos sempre é verificado pelo backend/API a partir dessa fonte única da verdade, garantindo que quem assina pelo site acesse o app Android liberado e vice-versa.

### 4. Checklist obrigatório de segurança em pagamentos (Mercado Pago)
Toda implementação de checkout, assinatura ou webhook do Mercado Pago deve cumprir as 6 travas abaixo:
- **Zero dado de cartão nos nossos servidores (PCI DSS / SAQ-A):** utilizar apenas **Checkout Pro**, **Checkout Transparente com Secure Fields** ou **Pix**; nunca trafegar, logar ou persistir número de cartão ou CVV no Worker ou no Supabase.
- **Isolamento de credenciais e ambientes:** `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` ficam exclusivamente em `wrangler secret` (nunca em código, `.git`, variáveis `VITE_*` ou APK); apenas a `Public Key` pode existir no frontend. Desenvolvimento e homologação usam estritamente credenciais de **Teste** (sandbox).
- **Preço e liberação somente no servidor:** o frontend envia apenas `plan_id` (nunca o valor em reais); a API Hono resolve o preço oficial no servidor. A `back_url` de retorno nunca libera plano — apenas consulta o estado confirmado no banco.
- **Validação dupla em Webhooks (`/api/webhooks/mercadopago`):**
  1. Verificar assinatura HMAC-SHA256 do header `x-signature` sobre `id:<payment_id>;request-id:<x-request-id>;ts:<ts>;` com comparação em tempo constante e janela de tolerância de `ts` (anti-*replay*).
  2. Consultar a API do Mercado Pago na fonte para confirmar `status` (`approved` / `authorized`), valor exato pago e `external_reference` (`user_id` + `plan_id`) antes de atualizar o banco, respondendo `HTTP 200` rapidamente sobre HTTPS.
- **Idempotência ponta a ponta:** enviar `X-Idempotency-Key` único por tentativa de cobrança ao criar pagamentos e registrar eventos/IDs de pagamento com restrição `UNIQUE` no Postgres para tolerar reenvios de webhook sem duplicidade.
- **RLS somente leitura para o cliente + Quality Evaluation:** no Supabase, o usuário autenticado tem apenas `SELECT` em `subscriptions` (`auth.uid() = user_id`), sem escrita pelo frontend; aplicar rate limiting na Cloudflare nas rotas de criação de checkout/Pix e validar a integração via `quality_checklist` / `quality_evaluation` no MCP do Mercado Pago antes de ativar produção.

---

## Estratégia de testes (alinhada ao TDD)

- **Seam principal de backend:** testar a API Hono diretamente em memória via `app.request('/api/...')` com banco/repositório isolado, validando status HTTP, contratos JSON, regras de cálculo de saldo e validação de webhooks sem acoplar testes a detalhes internos.
- **Domínio compartilhado (`src/shared/`):** testes puros para regras matemáticas críticas (`totalGanhos`, `totalGastos`, `sobra`, saldo negativo, percentuais por categoria e proporções do **Tubo de Sobra**).
- **Frontend:** verificação visual mobile (`390×844`) em ambos os temas (*Gelado Fosco* e *Companion Noturno*) e testes de fluxo nos caminhos críticos.
