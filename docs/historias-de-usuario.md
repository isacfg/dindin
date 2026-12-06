# Histórias de Usuário — dindin

Lista simples das histórias de usuário previstas até o momento, agrupadas por área do aplicativo.

---

## 1. Acesso e Experiência Inicial

### HU-01 · Criar conta no dindin
**Eu como usuário**, quero poder criar minha conta informando nome, e-mail e senha, **para** salvar meus ganhos, gastos e categorias com segurança e não perder meu histórico.

**Critérios de aceitação:**
- O usuário consegue criar uma conta de forma simples a partir da página inicial.
- Ao concluir o cadastro, a conta já começa pronta com as 5 categorias padrão e leva direto para o painel do mês.
- Erros de validação (e-mail inválido, e-mail já em uso ou senha muito curta) são exibidos de forma clara.

### HU-02 · Fazer login e acessar meus dados
**Eu como usuário**, quero poder fazer login com meu e-mail e senha (e sair da conta quando quiser), **para** consultar e atualizar minhas finanças de qualquer dispositivo.

**Critérios de aceitação:**
- O usuário autenticado vê imediatamente os dados salvos da sua conta (renda, gastos, categorias, tema e sabor do mascote).
- Credenciais incorretas exibem aviso claro sem perder o e-mail digitado.
- Existe opção simples para encerrar a sessão.

### HU-03 · Conhecer e explorar o app na página inicial
**Eu como usuário**, quero abrir uma página inicial limpa que me mostre rapidamente como o dindin organiza meu mês, **para** começar meu controle financeiro na hora ou testar com um exemplo pronto.

**Critérios de aceitação:**
- A tela inicial apresenta o mascote **dindin**, uma prévia simples do **Tubo de Sobra** e a ação principal **Começar meu mês**.
- Existe uma opção secundária (**Ver painel com exemplo**) que abre o painel já preenchido com valores fictícios para exploração antes do cadastro.

### HU-04 · Escolher tema claro ou escuro
**Eu como usuário**, quero poder usar o dindin tanto no tema escuro quanto no tema claro, **para** ter conforto visual em qualquer horário do dia.

**Critérios de aceitação:**
- O aplicativo suporta alternância entre tema **Escuro** e tema **Claro** mantendo contraste legível em todos os números e categorias.

---

## 2. Ganho Mensal (Renda)

### HU-05 · Informar quanto ganho no mês
**Eu como usuário**, quero cadastrar e editar quanto ganho no mês, **para** que o app calcule automaticamente quanto ainda posso gastar e quanto vai sobrar.

**Critérios de aceitação:**
- O usuário pode informar o valor mensal em reais (`R$`) tanto pela tela **Renda e mês** quanto tocando no bloco **Você ganha** no painel.
- Ao salvar um novo valor de renda, a sobra do mês, o percentual livre e o **Tubo de Sobra** são recalculados imediatamente.

### HU-06 · Separar fontes de renda
**Eu como usuário**, quero dividir meu ganho mensal em mais de uma fonte (ex.: salário e renda extra/freela), **para** saber de onde veio o dinheiro daquele mês.

**Critérios de aceitação:**
- É possível adicionar fontes extras clicando em **+ Fonte** na tela de renda.
- O total de ganhos do mês exibe automaticamente a soma de todas as fontes ativas.

---

## 3. Lançamento Rápido de Gastos e Ganhos

### HU-07 · Cadastrar um gasto dentro de uma categoria
**Eu como usuário**, quero cadastrar um gasto escolhendo uma categoria em poucos toques e em seguida ver o total gasto e quanto sobra no mês, **para** manter minhas finanças em dia sem perder tempo.

**Critérios de aceitação:**
- O botão `+` no rodapé abre a tela **Lançar Gasto** com teclado numérico rápido e seletor de categorias.
- Enquanto o usuário digita o valor, o app exibe em tempo real uma prévia do saldo restante (**Sobra após lançar: R$ ...**).
- Ao confirmar em **Salvar**, o gasto é somado à categoria escolhida, entra nos últimos lançamentos e atualiza os totais do painel.

### HU-08 · Lançar um ganho avulso pelo mesmo atalho
**Eu como usuário**, quero alternar entre **Gasto** e **Ganho** na mesma tela de lançamento rápido, **para** registrar um dinheiro extra que entrou no meio do mês sem mudar de fluxo.

**Critérios de aceitação:**
- A chave **Gasto | Ganho** no topo da tela alterna o tipo do lançamento.
- Ao salvar no modo **Ganho**, o valor é somado ao total de entradas do mês e aumenta a sobra disponível.

### HU-09 · Adicionar descrição e data ao lançamento
**Eu como usuário**, quero colocar uma descrição curta opcional (ex.: "Feira da semana") e a data do gasto, **para** lembrar depois no que gastei.

**Critérios de aceitação:**
- A data vem preenchida por padrão como **Hoje**, podendo ser alterada.
- A descrição é opcional — se ficar vazia, o lançamento usa o nome da categoria para não travar o cadastro rápido.

---

## 4. Categorias

### HU-10 · Separar gastos por categorias e criar novas
**Eu como usuário**, quero classificar meus gastos em categorias prontas (Moradia, Mercado, Transporte, Lazer, Assinaturas) e criar novas quando precisar, **para** enxergar exatamente para onde está indo meu dinheiro.

**Critérios de aceitação:**
- O app já inicia com 5 categorias padrão, cada uma com sua cor-sabor e ícone.
- Na tela de lançamento ou em **Gerenciar categorias**, o usuário pode clicar em **+ Nova**, informar nome e escolher uma cor.

### HU-11 · Gerenciar categorias existentes
**Eu como usuário**, quero editar o nome/cor ou remover categorias que não uso, **para** deixar o dindin adaptado à minha rotina.

**Critérios de aceitação:**
- A tela **Renda e mês** oferece atalho direto (**Gerenciar categorias**).
- Ao remover uma categoria que já possui gastos, o app pede confirmação ou move os gastos para uma categoria padrão (ex.: "Outros") sem perder os valores.

---

## 5. Painel e Fechamento do Mês

### HU-12 · Visualizar quanto sobra, quanto entrou e quanto saiu
**Eu como usuário**, quero abrir o painel do mês e enxergar de imediato quanto sobra, quanto ganhei e quanto gastei, **para** saber minha situação financeira em segundos.

**Critérios de aceitação:**
- O topo do painel destaca a **Sobra no fim do mês**, o selo de percentual livre e o **Tubo de Sobra** dividido por categorias.
- Logo abaixo aparecem os totais consolidados de **Você ganha** e **Você gastou** (com quantidade de itens lançados).

### HU-13 · Ver gastos agrupados por categoria
**Eu como usuário**, quero ver uma lista das minhas categorias com o total gasto e o percentual de cada uma, **para** descobrir onde estou gastando mais.

**Critérios de aceitação:**
- As categorias aparecem ordenadas do maior gasto para o menor.
- Cada item exibe barra/cor da categoria, nome, resumo breve, valor total em `R$` e percentual em relação ao total gasto no mês.

### HU-14 · Consultar resumo de fechamento e últimos lançamentos
**Eu como usuário**, quero ver minha média de gasto por dia, quanto da minha renda já está comprometida e os últimos lançamentos registrados, **para** ajustar meu ritmo antes do mês acabar.

**Critérios de aceitação:**
- A aba **Renda e mês** exibe **Média por dia**, **Comprometido (%)** e **Sobra prevista**.
- A lista **Últimos lançamentos** mostra os registros mais recentes em ordem cronológica, permitindo tocar em um item para editar ou excluir.

### HU-15 · Navegar entre meses
**Eu como usuário**, quero alternar o mês no topo do painel (`< Dezembro >`), **para** comparar quanto gastei e quanto sobrou em meses anteriores.

**Critérios de aceitação:**
- As setas de navegação trocam o mês ativo e recarregam ganhos, gastos, categorias e sobra referentes àquele período.
- Se um mês ainda não tiver lançamentos, o app exibe um estado vazio claro convidando a informar a renda ou lançar o primeiro gasto.

---

## 6. Personalização (Backlog leve)

### HU-16 · Escolher o sabor do mascote dindin
**Eu como usuário**, quero escolher qual dos 10 sabores do mascote dindin aparece no meu app (Ninho, Chocolate, Pedacinho do Céu, Biscoito, Coco Queimado, Morango, Limão, Maracujá, Açaí ou Pistache), **para** deixar a ferramenta com a minha cara.

**Critérios de aceitação:**
- O usuário pode selecionar um sabor favorito entre as 10 variantes visuais criadas para o mascote.
- A escolha atualiza o mascote exibido no app (e futuramente o ícone/avatar).

---

## 7. Lançamentos Fixos e Fatura do Cartão

### HU-17 · Marcar entradas e gastos como fixos mensais
**Eu como usuário**, quero marcar entradas (como meu salário) e gastos (como aluguel e assinaturas) como fixos, **para** que eles se repitam automaticamente todos os meses sem eu precisar redigitar.

**Critérios de aceitação:**
- Ao lançar um ganho ou gasto, existe a opção **Fixo (repete todo mês)**.
- Ao abrir um novo mês, os itens fixos ativos aparecem automaticamente nos totais, categorias e no **Tubo de Sobra**.
- Ao editar ou excluir um item fixo, posso escolher entre aplicar **"Só neste mês"** ou **"Deste mês em diante"**, sem alterar meses passados.

### HU-18 · Destrinchar a fatura do cartão de crédito
**Eu como usuário**, quero agrupar minhas assinaturas fixas (ex.: Netflix, Google AI Pro) e gastos do cartão dentro de uma **Fatura**, **para** visualizar o total da fatura e abrir o detalhe de tudo que está dentro dela sem somar valores duas vezes.

**Critérios de aceitação:**
- Posso cadastrar cartões (ex.: Nubank) e vincular lançamentos fixos ou avulsos a um cartão.
- Na aba **Renda e mês**, vejo cada fatura com seu total calculado e posso expandi-la para consultar, adicionar, editar ou excluir os itens internos (destacando os fixos).
- Cada item da fatura contabiliza normalmente em sua categoria no **Painel do Mês** e no **Tubo de Sobra**, sem dupla contagem.
