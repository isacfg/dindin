# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + Tailwind CSS + TypeScript (PWA mobile-first) + Capacitor (Google Play Store) + API HTTP em Hono na Cloudflare Workers (deploy unificado com Workers Static Assets) + Supabase (Postgres com RLS e Auth) + Mercado Pago (Web/PWA) + Google Play Billing (Android). Ver detalhes em `docs/arquitetura-e-stack.md`.

## Users

Pessoas que querem controlar finanças pessoais de forma simples e ultra-rápida pelo celular (mobile-first), registrando ganhos mensais e gastos por categoria para saber quanto gastam e quanto sobra no fim do mês.

## Product Purpose

Ferramenta simples e acessível (*low-cost*, ancorada no conceito "pelo preço de um dindin por mês") de gestão financeira pessoal onde o usuário informa quanto ganha no mês, lança e separa gastos por categorias, e acompanha o total gasto, a distribuição por categoria e quanto sobra no final do mês.

## Positioning

Combina registro financeiro pessoal ultra-rápido para celular com uma identidade brasileira leve e criativa baseada no duplo sentido de **dindin** (o doce gelado popular no Brasil e o apelido para dinheiro), acompanhada por um mascote estilo bot contemporâneo como assinatura visual silenciosa e pelo **Tubo de Sobra** como leitura imediata do mês.

## Operating Context

Uso cotidiano mobile-first (`390×844`, modos claro e escuro) com lançamentos rápidos e conferência mensal do saldo. Superfícies principais:
- Página inicial (`01 · Página Inicial` Claro/Escuro) — apresentação do Dindin, prévia do Tubo de Sobra e entrada para cadastro/login ou exploração com exemplo.
- Acesso (`05 · Login` e `06 · Cadastro` Claro/Escuro) — E-mail + senha e acesso rápido com Google.
- Painel do mês (`02 · Painel do Mês`) — sobra do mês, Tubo de Sobra segmentado, totais e ranking por categoria.
- Lançamento rápido (`03 · Lançar Gasto`) — alternância Gasto/Ganho, teclado numérico tátil, prévia instantânea da sobra e grade 3×2 de categorias.
- Renda e fechamento (`04 · Ganho & Fechamento`) — fontes de renda mensal, métricas de fechamento, últimos lançamentos e gestão de categorias.

## Capabilities and Constraints

- Fluxos essenciais do MVP: cadastro/login de usuário (`UC-01`), exploração com exemplo (`UC-02`), informar/editar ganho mensal e fontes (`UC-03`), lançar gasto e ganho rápido (`UC-04`, `UC-05`), visualizar painel e categorias (`UC-06`), gerenciar categorias (`UC-07`), consultar fechamento e lançamentos (`UC-08`), alternar meses (`UC-09`) e personalizar tema/sabor do mascote (`UC-10`).
- Monetização planejada em escada (`docs/planos-e-monetizacao.md`): Degustação (grátis), Dindin Tradicional (R$ 3/mês na Play Store ou R$ 36/ano no Pix), Dindin Gourmet (R$ 9,90/mês) e Dindin Automático com Open Finance na Fase 2.
- Papel do mascote (**Dindin Bot**): bot contemporâneo com silhueta alongada de saquinho de dindin, boca franzida apertada e base curvada (10 sabores oficiais), atuando estritamente como identidade visual silenciosa — sem falas ou coaching conversacional.
- Design System consolidado em `DESIGN.md` (*Gelado Fosco* claro + *Companion Noturno* escuro) e protótipo visual no Kite (`https://kite.new/p/mk79zver9jvjxf3z`).

## Brand Commitments

- Nome: **dindin** (sempre em minúsculo no wordmark).
- Conceito de marca: explorar de forma criativa o duplo sentido brasileiro de "dindin" (doce gelado + apelido para dinheiro), inclusive na precificação acessível.
- Restrições visuais confirmadas: abordagem minimalista, elevação única sem cartões fantasma, mascote estilo bot apenas como identidade visual silenciosa e sobra livre reservada exclusivamente ao verde Limão.

## Evidence on Hand

Documentação funcional (`docs/`), sistema de design completo (`DESIGN.md` + `.impeccable/design.json`), fluxo oficial de engenharia (`docs/flow-development.md`) e protótipo visual no Kite validados antes do início do código em `ryanpaulista/dindin`.

## Product Principles

- Captura mobile sem atrito: registrar um gasto ou ganho no celular deve exigir o mínimo de passos.
- Clareza imediata do fechamento do mês: ganhos, gastos por categoria e quanto sobra devem ficar legíveis de relance.
- Minimalismo com personalidade brasileira: interface limpa e enxuta, deixando o conceito "dindin" e o mascote-bot trazerem carisma sem poluir a operação.
- Honestidade nos dados e estados: rotular valores de exemplo com transparência e manter cálculos e cobranças claros para o usuário.
