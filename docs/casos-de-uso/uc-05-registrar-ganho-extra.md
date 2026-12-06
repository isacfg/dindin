# UC-05 · Registrar ganho extra rápido

- **Ator:** Usuário
- **Tela:** `03 · Lançar Gasto` (modo `Ganho`)
- **Histórias relacionadas:** `HU-08`, `HU-09`
- **Objetivo:** Adicionar rapidamente uma entrada de dinheiro extra no mês (ex.: freela, reembolso, bônus).
- **Pré-condição:** Usuário está autenticado e abriu a tela de lançamento rápido pelo botão `+`.

## Fluxo principal
1. O usuário alterna a chave superior de **Gasto** para **Ganho**.
2. O usuário digita o valor recebido pelo teclado numérico.
3. Opcionalmente, informa uma descrição (ex.: "Freela design") e ajusta a data (padrão: **Hoje**).
4. O usuário toca em **Salvar ganho**.
5. O sistema soma o valor ao total de ganhos do mês e recalcula a sobra disponível e o **Tubo de Sobra**.

## Exceções
- **E1 (Valor inválido):** O botão de salvar fica desabilitado enquanto o valor for igual ou menor que zero.

## Resultado esperado
Entrada extra somada ao ganho mensal do período selecionado.
