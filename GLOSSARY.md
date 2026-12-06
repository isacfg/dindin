# dindin

Vocabulário canônico do domínio de gestão financeira pessoal do **dindin**.

## Language

**Competência**:
O mês e ano ao qual pertencem os **Lançamentos**, **Faturas** e o **Fechamento** financeiro do usuário.
_Avoid_: Período contábil, exercício, ciclo

**Lançamento**:
Um registro individual de entrada ou gasto pertencente a uma **Competência**, contendo valor em centavos, data, descrição opcional, **Categoria** (obrigatória quando gasto), vínculo opcional a um **Cartão** e origem opcional em uma **Recorrência**.
_Avoid_: Transação, movimentação, registro financeiro

**Recorrência**:
Uma regra mensal fixa que gera automaticamente um **Lançamento** de entrada (ex.: salário) ou de gasto (ex.: aluguel, assinatura dentro de uma **Fatura**) a cada **Competência** a partir do mês inicial, preservando meses passados quando editada ou encerrada.
_Avoid_: Repetição, agendamento, assinatura fixa

**Cartão**:
Um meio de pagamento de crédito cadastrado pelo usuário (identificado por nome e cor) que agrupa gastos de uma mesma **Competência** em uma **Fatura**.
_Avoid_: Conta bancária, carteira, banco

**Fatura**:
A visão agrupada e destrinchada de todos os **Lançamentos** de gasto vinculados a um **Cartão** em uma **Competência**, cujo total é a soma exata desses itens e cujos valores contabilizam em suas respectivas **Categorias** sem dupla contagem.
_Avoid_: Conta do cartão, boleto do cartão, gasto consolidado

**Sobra**:
O valor restante em uma **Competência**, obtido pela diferença entre o total de entradas e o total de gastos daquele mês; pode ser negativa quando os gastos superam os ganhos.
_Avoid_: Lucro, saldo bancário, economia líquida

**Tubo de Sobra**:
A barra horizontal segmentada que representa proporcionalmente cada **Categoria** de gasto na **Competência** e reserva o segmento final em Limão exclusivamente para a **Sobra** livre.
_Avoid_: Gráfico de progresso, barra de orçamento

**Categoria**:
Um agrupamento temático de gastos do usuário — iniciado com as cinco padrão (Moradia, Mercado, Transporte, Lazer e Assinaturas) — identificado por nome, ícone e **Sabor**.
_Avoid_: Tag, etiqueta, centro de custo

**Sabor**:
A paleta inspirada em sabores brasileiros de dindin que identifica visualmente uma **Categoria** (nunca Limão) ou a variação visual escolhida para o **Dindin Bot**.
_Avoid_: Cor primária, paleta genérica

**Dindin Bot**:
O mascote geométrico silencioso do aplicativo que atua exclusivamente como assinatura visual e permite personalização de **Sabor**.
_Avoid_: Chatbot, assistente de IA, consultor

**Fechamento**:
A leitura consolidada do ritmo financeiro de uma **Competência**, reunindo média diária de gastos, percentual comprometido das entradas e **Sobra** prevista.
_Avoid_: Balanço, relatório contábil, DRE

**Modo Exemplo**:
A experiência demonstrativa com dados fictícios de uma **Competência** ilustrativa que permite explorar o aplicativo antes de criar uma conta real.
_Avoid_: Conta teste, sandbox, dados mockados
