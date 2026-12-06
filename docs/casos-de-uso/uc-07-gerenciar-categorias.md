# UC-07 · Gerenciar categorias

- **Ator:** Usuário
- **Telas:** `04 · Ganho & Fechamento` / `03 · Lançar Gasto`
- **Histórias relacionadas:** `HU-10`, `HU-11`
- **Objetivo:** Criar, editar ou excluir categorias de gasto.
- **Pré-condição:** Usuário está autenticado e tocou em **Gerenciar** na barra de categorias ativas ou em **+ Nova** ao lançar um gasto.

## Fluxo principal
1. O sistema exibe a lista de categorias ativas com suas respectivas cores-sabor.
2. O usuário escolhe entre criar uma nova categoria (informando nome e cor), editar uma existente ou remover uma categoria.
3. O usuário confirma a ação.
4. O sistema salva a alteração e atualiza o seletor de lançamento, o painel e o **Tubo de Sobra**.

## Fluxos alternativos e exceções
- **A1 (Excluir categoria com lançamentos):** Se a categoria já tiver gastos registrados, o sistema informa quantos itens estão vinculados e oferece movê-los para uma categoria padrão (ex.: "Outros") antes de remover.
- **E1 (Nome vazio ou duplicado):** O sistema solicita um nome válido que ainda não exista na lista ativa.

## Resultado esperado
Categorias organizadas conforme a rotina do usuário sem perda de histórico financeiro.
