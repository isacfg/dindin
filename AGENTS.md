# AGENTS.md — dindin

Instruções permanentes para qualquer agente trabalhando no repositório do **dindin**.

## Sobre o projeto

- **Produto:** aplicativo mobile-first (`390×844`) privado e pessoal do casal (uso fechado de 2 contas autorizadas), combinando o minimalismo do **Tubo de Sobra** e do **Dindin Bot** silencioso com **Visão de Casal** (`Casal | Meu | Parceiro(a)`) e sincronização automática via **Open Finance Brasil (Meu Pluggy)** complementada por lançamento manual rápido. Monetização, planos pagos e cadastro aberto foram removidos do escopo ativo.
- **Stack definida:** React + Vite + Tailwind CSS + TypeScript (PWA mobile-first) + Capacitor (uso Android privado opcional) + API Hono em Cloudflare Workers (deploy unificado com Static Assets e Cron Triggers) + Supabase (Postgres com RLS por `household` e Auth fechado via `ALLOWED_EMAILS`) + Open Finance via **Meu Pluggy (`https://api.pluggy.ai`)**. Ver [docs/arquitetura-e-stack.md](./docs/arquitetura-e-stack.md).

## Fluxo obrigatório de desenvolvimento

Sempre que uma tarefa envolver **desenvolvimento de código, correção de bug complexo ou mudança arquitetural**, leia e siga rigorosamente [docs/flow-development.md](./docs/flow-development.md):

1. **Nova feature:** `/grill-with-docs` → `/to-spec` (confirmar seams de teste) → `/to-tickets` (fatias verticais no GitHub Issues) → `/implement` (1–2 tickets) ou `/implement-spec` (3+ tickets) sempre com `/tdd` → `/code-review` (*Standards* + *Spec*) → `/pr`.
2. **UI e telas:** seguir [DESIGN.md](./DESIGN.md) (*Gelado Fosco* no modo claro e *Companion Noturno* no modo escuro) com apoio de `/impeccable`.
3. **Bugs difíceis / lentidão:** seguir `/diagnosing-bugs` (loop de reprodução vermelho antes de formular hipóteses).
4. **Segurança em modo privado e Open Finance:** manter `ALLOWED_EMAILS` no backend + cadastro fechado no Supabase Auth, cifrar `clientSecret` do Meu Pluggy em repouso com AES-256-GCM (`PLUGGY_ENCRYPTION_KEY`), validar `X-Pluggy-Signature` nos webhooks e nunca expor `SUPABASE_SERVICE_ROLE_KEY` ou segredos Pluggy em variáveis `VITE_*`.
5. **Não pular etapas** de spec, confirmação de seams ou revisão de código em features novas, salvo dispensa explícita do usuário.

## Documentação de referência

- [docs/flow-development.md](./docs/flow-development.md) — fluxo oficial de engenharia e mapa de skills.
- [docs/arquitetura-e-stack.md](./docs/arquitetura-e-stack.md) — stack definida, arquitetura Cloudflare Workers + Hono + Supabase RLS, trava privada e Open Finance via Meu Pluggy.
- [docs/adr/0003-modo-privado-casal-e-integracao-meu-pluggy.md](./docs/adr/0003-modo-privado-casal-e-integracao-meu-pluggy.md) — decisão arquitetural do modo privado do casal, households, AES-256-GCM e sincronização idempotente.
- [docs/deploy-privado-cloudflare-supabase.md](./docs/deploy-privado-cloudflare-supabase.md) — guia prático passo a passo para publicar o app privado do casal em produção.
- [PRODUCT.md](./PRODUCT.md) — verdade de produto, público do casal e princípios.
- [GLOSSARY.md](./GLOSSARY.md) — vocabulário canônico do domínio.
- [DESIGN.md](./DESIGN.md) — sistema de design completo (Claro + Escuro, cores, tipografia, regras e componentes).
- [docs/README.md](./docs/README.md) — índice de histórias de usuário, casos de uso (`docs/casos-de-uso/`, incluindo `UC-12` e `UC-13`) e histórico.

## Agent skills

### Issue tracker

Issues and specs live as GitHub Issues in `ryanpaulista/dindin` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` at the repo root and ADRs under `docs/adr/`, created lazily). See `docs/agents/domain.md`.
