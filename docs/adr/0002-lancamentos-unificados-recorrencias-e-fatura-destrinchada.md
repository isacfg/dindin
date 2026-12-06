# Lançamentos unificados em centavos, Recorrências versionadas e Fatura destrinchada

Unificamos gastos, fontes de renda e ganhos extras em uma única entidade **Lançamento** (valores em centavos inteiros), modelamos itens fixos como **Recorrências** mensais materializadas/projetadas por **Competência** com escopo de edição ("só neste mês" vs "deste mês em diante"), e modelamos a **Fatura** como uma agregação derivada dos **Lançamentos** vinculados a um **Cartão** naquela **Competência**. Isso elimina erros de arredondamento, impede divergências entre renda fixa e ganho extra, preserva o histórico passado quando salários ou assinaturas mudam e garante zero dupla contagem entre a **Fatura** e o **Tubo de Sobra**.

## Considered Options

- **Tabela separada para fontes de renda vs tabela de lançamentos:** descartado porque duplicaria fluxos de soma, edição e recorrência entre `UC-03` e `UC-05`.
- **Fatura com valor manual independente dos itens internos:** descartado porque criaria risco de dupla contagem ou divergência entre o total da fatura e a soma das **Categorias** no **Painel do Mês**.

## Consequences

- Todo item dentro de uma **Fatura** (ex.: Netflix, Google AI Pro, Uber) possui sua própria **Categoria** e entra diretamente no ranking de categorias e no **Tubo de Sobra**, enquanto a **Fatura** exibe o total agregado daquele **Cartão** com visualização expansível destacando os itens fixos.
- Compras parceladas em Nx e regra automática de dia de fechamento/corte da fatura ficam deliberadamente fora desta primeira versão.
