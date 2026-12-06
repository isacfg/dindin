# UC-03 · Informar ou editar o ganho mensal

- **Ator:** Usuário
- **Telas:** `04 · Ganho & Fechamento` (ou atalho `Você ganha` em `02 · Painel do Mês`)
- **Histórias relacionadas:** `HU-05`, `HU-06`
- **Objetivo:** Definir quanto o usuário ganha no mês e suas fontes de renda.
- **Pré-condição:** Usuário está autenticado e no painel ou na aba **Renda**.

## Fluxo principal
1. O usuário acessa a aba **Renda** e toca em **Editar** no cartão de renda mensal (ou em **+ Fonte**).
2. O usuário informa o valor da renda em reais (`R$`) e, opcionalmente, o nome da fonte (ex.: "Salário", "Extra").
3. O usuário confirma o salvamento.
4. O sistema atualiza o total de ganhos do mês e recalcula a sobra, o percentual livre e o **Tubo de Sobra**.

## Fluxos alternativos e exceções
- **A1 (Múltiplas fontes):** O usuário pode cadastrar mais de uma fonte de renda no mesmo mês; o total exibido é a soma de todas elas.
- **E1 (Valor inválido):** Se o valor for menor ou igual a zero, o sistema não salva e solicita um valor positivo.

## Resultado esperado
Ganho mensal registrado e refletido automaticamente em todo o aplicativo.
