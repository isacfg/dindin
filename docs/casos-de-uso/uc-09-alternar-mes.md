# UC-09 · Alternar o mês visualizado

- **Ator:** Usuário
- **Tela:** `02 · Painel do Mês` (seletor `< Dezembro >`)
- **Histórias relacionadas:** `HU-15`
- **Objetivo:** Consultar ou registrar dados financeiros em meses anteriores ou futuros.
- **Pré-condição:** Usuário está autenticado e no painel do mês.

## Fluxo principal
1. O usuário toca na seta anterior (`<`) ou próxima (`>`) no seletor de mês no topo da tela.
2. O sistema atualiza o mês ativo.
3. O sistema recarrega os ganhos, o total gasto, as categorias, o **Tubo de Sobra**, a sobra e os lançamentos referentes ao mês escolhido.

## Fluxos alternativos
- **A1 (Mês ainda sem dados):** Caso o mês selecionado não tenha renda nem gastos registrados, o sistema exibe um estado vazio simples convidando a informar o ganho mensal ou adicionar o primeiro lançamento.

## Resultado esperado
Histórico mensal separado por período e fácil de comparar.
