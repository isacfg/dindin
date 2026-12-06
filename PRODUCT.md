# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Indefinida para implementação em código. O primeiro entregável confirmado é um protótipo visual navegável no Kite (via MCP do Kite, atualmente pausado aguardando reconexão).

## Users

Pessoas que querem controlar finanças pessoais de forma simples e ultra-rápida pelo celular (mobile-first), registrando ganhos mensais e gastos por categoria para saber quanto gastam e quanto sobra no fim do mês.

## Product Purpose

Ferramenta simples de gestão financeira pessoal onde o usuário informa quanto ganha no mês, lança e separa gastos por categorias, e acompanha o total gasto, a distribuição por categoria e quanto sobra no final do mês. A primeira etapa entrega um protótipo visual navegável (página inicial + aba/painel de visualização e preenchimento) com dados fictícios para validar o visual e a experiência antes da lógica.

## Positioning

Combina registro financeiro pessoal ultra-rápido para celular com uma identidade brasileira leve e criativa baseada no duplo sentido de **dindin** (o doce gelado popular no Brasil e o apelido para dinheiro), acompanhada por um mascote estilo bot contemporâneo como assinatura visual.

## Operating Context

Uso cotidiano mobile-first com lançamentos rápidos e conferência mensal do saldo. O protótipo inicial cobre duas superfícies:
- Página inicial (apresentação do Dindin e entrada para o painel).
- Aba principal de gestão (visualização de ganhos, gastos por categoria, totais, quanto sobra no mês e preenchimento de novos valores).

## Capabilities and Constraints

- Fluxos essenciais a representar: cadastro/login de usuário, informar ganho mensal, registrar gastos por categoria, visualizar totais (ganhos, gastos e saldo restante no mês) e consultar a divisão por categorias.
- Escopo atual: protótipo visual navegável concluído no Kite com dados fictícios; documentação funcional em `docs/` já prevê cadastro e login de conta para a etapa de desenvolvimento.
- Papel do mascote: bot contemporâneo (na linha cultural de mascotes-bot como Grok bots, Muse, Dot) atuando apenas como identidade visual, sem falas ou coaching conversacional.
- Restrição de ferramenta: protótipo visual inicial solicitado no Kite via MCP do Kite (pausado aguardando reconexão do MCP).
- Decisões em aberto: referência de estilização que o usuário mencionou (chegou vazia na primeira mensagem e deve ser enviada antes da direção visual) e stack de código para uma etapa posterior.

## Brand Commitments

- Nome: **dindin**.
- Conceito de marca: explorar de forma criativa o duplo sentido brasileiro de "dindin" (doce gelado + apelido para dinheiro).
- Restrições visuais voluntariadas pelo usuário: abordagem minimalista, mascote estilo bot apenas como identidade visual, e uma referência de estilização adicional ainda pendente de envio pelo usuário.

## Evidence on Hand

Diretório inicial vazio (`/home/ryanpaulista/git/dindin`). Não há código, dados reais de usuários, métricas ou ativos de marca prontos; o protótipo usará dados financeiros fictícios claramente ilustrativos.

## Product Principles

- Captura mobile sem atrito: registrar um gasto ou ganho no celular deve exigir o mínimo de passos.
- Clareza imediata do fechamento do mês: ganhos, gastos por categoria e quanto sobra devem ficar legíveis de relance.
- Minimalismo com personalidade brasileira: interface limpa e enxuta, deixando o conceito "dindin" e o mascote-bot trazerem carisma sem poluir a operação.
- Escopo honesto de protótipo: validar fluxos reais com dados fictícios transparentes, sem inventar promessas ou funcionalidades fora do combinado.
