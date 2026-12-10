# API Hono em Cloudflare Workers com Supabase JWT + RLS

> As decisões de banco e autenticação foram atualizadas na [ADR 0004](0004-cloudflare-d1.md).

Optamos por concentrar o backend do dindin em uma API HTTP dedicada em TypeScript (Hono) empacotada no mesmo Cloudflare Worker dos assets estáticos do frontend React/Vite, usando o Supabase exclusivamente como Postgres (com Row Level Security ativo) e serviço de Auth. Essa escolha entrega uma seam HTTP única e rápida para TDD (`app.request`), mantém segredos de pagamento (Mercado Pago / Play Billing) fora do cliente e zera custos de hospedagem de API na Fase 1, preservando portabilidade total caso a API precise rodar em container Docker no futuro.

## Considered Options

- **Frontend acessando PostgREST/Supabase direto + Edge Functions isoladas:** descartado porque espalharia regras de negócio (recorrências, faturas destrinchadas, fechamento, pagamentos e futuro Open Finance) entre frontend, SQL e funções Deno separadas.
- **API em container (Cloudflare Containers / VPS):** descartado no MVP porque Cloudflare Containers exige plano pago sem free tier e o dindin não precisa de binários nativos Linux no runtime da API.

## Consequences

- Todas as rotas protegidas da API exigem `Authorization: Bearer <jwt>` do Supabase Auth e consultam o banco no contexto do próprio usuário (mantendo o RLS como segunda linha de defesa), atrás de um adaptador de repositório que permite testes em memória.
- O build Android (Capacitor) aponta para a URL pública da API com CORS explícito para a origem do app empacotado.
