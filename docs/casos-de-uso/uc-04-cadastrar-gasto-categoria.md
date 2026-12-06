# UC-04 · Cadastrar gasto em uma categoria

- **Ator:** Usuário
- **Tela:** `03 · Lançar Gasto`
- **Histórias relacionadas:** `HU-07`, `HU-09`
- **Objetivo:** Registrar um novo gasto de forma ultra-rápida e ver imediatamente seu impacto na sobra do mês.
- **Pré-condição:** Usuário está autenticado e tocou no botão `+` no rodapé do app.

## Fluxo principal
1. O sistema abre a tela **Lançar Gasto** com o modo **Gasto** selecionado e foco no valor.
2. O usuário digita o valor pelo teclado numérico.
3. Enquanto digita, o sistema mostra em tempo real a prévia **Sobra após lançar: R$ ...**.
4. O usuário seleciona uma categoria (ex.: **Mercado**).
5. Opcionalmente, o usuário preenche uma descrição curta (ex.: "Feira da semana") e ajusta a data (padrão: **Hoje**).
6. O usuário toca em **Salvar em [Categoria]**.
7. O sistema grava o lançamento, fecha a tela de cadastro e retorna ao painel atualizado com o novo total gasto, a categoria atualizada e a nova sobra do mês.

## Fluxos alternativos e exceções
- **A1 (Criar categoria na hora):** No passo 4, o usuário toca em **+ Nova**, cria uma categoria com nome e cor, e ela já fica selecionada para o gasto atual.
- **A2 (Sem descrição):** Se o campo de descrição ficar vazio, o sistema usa o nome da categoria como título do lançamento.
- **A3 (Sobra negativa):** Se o gasto ultrapassar o ganho mensal, a prévia mostra o valor excedido em destaque de alerta, mas permite salvar normalmente.
- **E1 (Sem valor ou categoria):** O botão **Salvar** permanece desabilitado até que haja um valor maior que zero e uma categoria selecionada.

## Resultado esperado
Gasto salvo na categoria escolhida e todos os totais e percentuais do mês atualizados na hora.
