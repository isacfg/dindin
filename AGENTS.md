# AGENTS.md — dindin

Instruções permanentes para qualquer agente trabalhando no repositório do **dindin**.

## Sobre o projeto

- **Produto:** aplicativo mobile-first (`390×844`) minimalista brasileiro de gestão financeira pessoal (ganho mensal, gastos por categoria e sobra no fim do mês via **Tubo de Sobra**, com o **Dindin Bot** atuando estritamente como identidade visual silenciosa).
- **Stack definida:** React + Vite + Tailwind CSS + TypeScript (PWA mobile-first) + Capacitor (Google Play Store) + API Hono em Cloudflare Workers (deploy unificado com Static Assets) + Supabase (Postgres com RLS e Auth) + Mercado Pago (Web/PWA) + Google Play Billing (Android). Ver [docs/arquitetura-e-stack.md](./docs/arquitetura-e-stack.md).

## Fluxo obrigatório de desenvolvimento

Sempre que uma tarefa envolver **desenvolvimento de código, correção de bug complexo ou mudança arquitetural**, leia e siga rigorosamente [docs/flow-development.md](./docs/flow-development.md):

1. **Nova feature:** `/grill-with-docs` → `/to-spec` (confirmar seams de teste) → `/to-tickets` (fatias verticais no GitHub Issues) → `/implement` (1–2 tickets) ou `/implement-spec` (3+ tickets) sempre com `/tdd` → `/code-review` (*Standards* + *Spec*) → `/pr`.
2. **UI e telas:** seguir [DESIGN.md](./DESIGN.md) (*Gelado Fosco* no modo claro e *Companion Noturno* no modo escuro) com apoio de `/impeccable`.
3. **Bugs difíceis / lentidão:** seguir `/diagnosing-bugs` (loop de reprodução vermelho antes de formular hipóteses).
4. **Pagamentos Web:** usar o MCP do Mercado Pago para documentação oficial, testes em sandbox e checklist de qualidade.
5. **Não pular etapas** de spec, confirmação de seams ou revisão de código em features novas, salvo dispensa explícita do usuário.

## Documentação de referência

- [docs/flow-development.md](./docs/flow-development.md) — fluxo oficial de engenharia e mapa de skills.
- [docs/arquitetura-e-stack.md](./docs/arquitetura-e-stack.md) — stack definida, arquitetura Cloudflare Workers + Hono + Supabase, deploy e testes.
- [PRODUCT.md](./PRODUCT.md) — verdade de produto, público e princípios.
- [DESIGN.md](./DESIGN.md) — sistema de design completo (Claro + Escuro, cores, tipografia, regras e componentes).
- [docs/README.md](./docs/README.md) — índice de histórias de usuário, casos de uso (`docs/casos-de-uso/`) e planos/monetização (`docs/planos-e-monetizacao.md`).

## Agent skills

### Issue tracker

Issues and specs live as GitHub Issues in `ryanpaulista/dindin` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` at the repo root and ADRs under `docs/adr/`, created lazily). See `docs/agents/domain.md`.
