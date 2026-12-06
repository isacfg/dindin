# Documentação — dindin

Documentação simples de produto para guiar o início do desenvolvimento do **dindin**, uma ferramenta mobile-first de gestão financeira pessoal focada em registrar ganhos mensais, separar gastos por categorias e enxergar na hora quanto sobra no final do mês.

## Índice

- [Histórias de Usuário](./historias-de-usuario.md) — o que o usuário quer fazer no dia a dia e os critérios de aceitação.
- [Casos de Uso](./casos-de-uso/README.md) — fluxos principais, alternativos e regras simples de cada ação do app, separados por arquivo.
- [Planos e Monetização](./planos-e-monetizacao.md) — precificação no conceito "preço de um dindin", escada de planos (incluindo Open Finance) e viabilidade de infraestrutura em fases.
- [Arquitetura e Stack](./arquitetura-e-stack.md) — React + Vite + Tailwind + Capacitor, API Hono em Cloudflare Workers (deploy único), Supabase, segurança e estratégia de testes.
- [Flow Development](./flow-development.md) — fluxo oficial de engenharia com as skills do Matt Pocock (`/grill-with-docs`, `/to-spec`, `/to-tickets`, `/implement`, `/implement-spec`, `/tdd`, `/code-review`, `/pr`), Impeccable e Mercado Pago.

## Referências do projeto

- **Contexto do produto:** [PRODUCT.md](../PRODUCT.md)
- **Sistema de design (Gelado Fosco & Companion Noturno):** [DESIGN.md](../DESIGN.md)
- **Protótipo visual no Kite:** https://kite.new/p/mk79zver9jvjxf3z
  - Página **Protótipo · Mobile:** `01 · Página Inicial` (Claro/Escuro), `02 · Painel do Mês`, `03 · Lançar Gasto`, `04 · Ganho & Fechamento`, `05 · Login` (Claro/Escuro) e `06 · Cadastro` (Claro/Escuro).
  - Página **Sabores · Mascote:** coleção oficial de 10 sabores e ícones do mascote.

## Mapa rápido de navegação

```mermaid
flowchart LR
    Home["01 · Página Inicial (Claro / Escuro)"] -->|"Começar meu mês / Entrar"| Auth["Cadastro / Login"]
    Home -->|"Ver painel com exemplo"| Painel["02 · Painel do Mês"]
    Auth -->|"Autenticado"| Painel
    Painel -->|"Botão +"| Lancar["03 · Lançar Gasto / Ganho"]
    Painel -->|"Aba Renda / Editar ganho"| Renda["04 · Ganho & Fechamento"]
    Renda -->|"Botão +"| Lancar
    Lancar -->|"Salvar lançamento"| Painel
    Renda -->|"Aba Painel"| Painel
```

## Regras básicas de cálculo (v1)

- **Ganho do mês (`totalGanhos`):** soma de todas as fontes de renda e ganhos extras cadastrados no mês selecionado.
- **Total gasto (`totalGastos`):** soma de todos os gastos lançados no mês selecionado.
- **Sobra do mês (`sobra`):** `totalGanhos - totalGastos` (pode ficar negativa caso o usuário gaste mais do que ganha, mudando o indicador visual para alerta).
- **Percentual livre:** `(sobra / totalGanhos) × 100` (quando `totalGanhos > 0`).
- **Peso de cada categoria:** `(totalDaCategoria / totalGastos) × 100`, exibido na lista ordenado da maior para a menor despesa.
- **Tubo de Sobra:** cada categoria ocupa uma faixa proporcional ao `totalGanhos`, e a faixa verde-limão final representa o percentual livre restante.
