# UC-11 · Gerenciar lançamentos fixos e destrinchar fatura do cartão

- **Ator:** Usuário
- **Telas:** `03 · Lançar Gasto` (opção Fixo + Cartão) e `04 · Ganho & Fechamento` (seção Faturas / Recorrências)
- **Histórias relacionadas:** `HU-17`, `HU-18`
- **Objetivo:** Permitir marcar entradas e gastos como fixos mensais (ex.: salário, aluguel, assinaturas) e agrupar gastos de cartão de crédito em uma **Fatura** expansível para visualizar tudo o que está dentro dela sem duplicar valores no painel.
- **Pré-condição:** Usuário está autenticado no aplicativo.

## Fluxo principal (Lançamento fixo)
1. Ao cadastrar uma entrada (ex.: *Salário*) ou um gasto (ex.: *Netflix*, *Google AI Pro*, *Aluguel*), o usuário ativa a opção **Fixo (repete todo mês)**.
2. O sistema cria uma **Recorrência** mensal vinculada ao lançamento inicial.
3. Ao navegar para qualquer **Competência** futura, o sistema projeta/materializa automaticamente esse lançamento fixo naquele mês, somando-o às entradas, gastos, **Categorias** e ao **Tubo de Sobra**.

## Fluxo principal (Fatura destrinchada)
1. O usuário cadastra um **Cartão** (ex.: *Nubank*, com nome e cor).
2. Ao lançar um gasto (fixo ou avulso), o usuário pode vinculá-lo a esse **Cartão** (ex.: *Netflix* em *Assinaturas* marcado como **Fixo** + **Cartão Nubank**).
3. Na tela **Renda e mês**, o sistema exibe o bloco **Faturas do mês** mostrando o total calculado do cartão, a quantidade de itens e quantas assinaturas fixas há dentro dele.
4. O usuário toca na **Fatura** para expandir e visualizar todos os itens destrinchados (fixos em destaque + compras avulsas), podendo adicionar, editar ou remover itens diretamente dali.
5. No **Painel do Mês**, cada item da fatura soma normalmente na sua própria **Categoria** e no **Tubo de Sobra**, sem dupla contagem.

## Fluxos alternativos e exceções
- **A1 (Editar ou excluir lançamento fixo):** O sistema pergunta se a mudança vale **"Só neste mês"** (cria exceção apenas na competência atual) ou **"Deste mês em diante"** (encerra a regra anterior no mês anterior e aplica a nova a partir do mês atual, preservando 100% dos meses passados).
- **A2 (Gasto genérico na fatura):** Se o usuário não quiser detalhar cada compra do cartão, pode lançar um item único (ex.: "Compras gerais") dentro da fatura mantendo os itens fixos (assinaturas) separados.
- **E1 (Cartão com lançamentos ao excluir):** Ao excluir um **Cartão**, o usuário escolhe se desvincula os lançamentos (mantendo-os como gastos diretos) ou confirma a ação sem perder o histórico de gastos.

## Resultado esperado
Entradas e gastos fixos se repetem automaticamente mês a mês sem retrabalho, e o usuário enxerga com clareza o total da fatura do cartão e cada assinatura ou compra contida nela.
