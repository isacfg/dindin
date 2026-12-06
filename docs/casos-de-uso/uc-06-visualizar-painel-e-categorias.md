# UC-06 · Visualizar painel do mês e gastos por categoria

- **Ator:** Usuário
- **Tela:** `02 · Painel do Mês`
- **Histórias relacionadas:** `HU-12`, `HU-13`
- **Objetivo:** Consultar em segundos quanto entrou, quanto foi gasto por categoria e quanto sobra no final do mês.
- **Pré-condição:** Usuário está autenticado e na aba **Painel**.

## Fluxo principal
1. O sistema calcula e exibe em destaque a **Sobra no fim do mês** e o selo de percentual livre.
2. O sistema renderiza o **Tubo de Sobra** com segmentos proporcionais para cada categoria com gasto e a parte restante em verde-limão.
3. O sistema exibe os dois blocos de resumo (**Você ganha** e **Você gastou** com quantidade de lançamentos).
4. Abaixo, o sistema lista todas as categorias com gasto no mês, ordenadas da maior para a menor, mostrando valor total em `R$` e percentual em relação aos gastos do mês.

## Fluxos alternativos
- **A1 (Mês sem gastos):** Quando ainda não há gastos cadastrados no mês, o sistema mostra o saldo igual ao ganho (ou `R$ 0,00`) e convida o usuário a registrar o primeiro gasto no botão `+`.
- **A2 (Gastos acima da renda):** Quando `totalGastos > totalGanhos`, o saldo aparece negativo e o selo de status muda para estado de alerta.

## Resultado esperado
Visão clara e imediata da situação financeira do mês e do peso de cada categoria.
