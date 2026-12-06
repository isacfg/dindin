# UC-01 · Criar conta e fazer login

- **Ator:** Usuário (visitante ou usuário já cadastrado)
- **Telas:** `01 · Página Inicial` → `Cadastro / Login`
- **Histórias relacionadas:** `HU-01`, `HU-02`
- **Objetivo:** Permitir que o usuário crie uma conta e acesse o dindin com seus dados financeiros salvos de forma persistente.
- **Pré-condição:** Usuário acessou o aplicativo sem estar autenticado.

## Fluxo principal (Cadastro)
1. Na página inicial, o usuário toca em **Começar meu mês** (ou em **Entrar**).
2. O sistema exibe a tela de acesso com as opções **Criar conta** e **Entrar**.
3. O usuário preenche nome, e-mail e senha e confirma em **Criar conta**.
4. O sistema valida os dados, cria a conta já com as 5 categorias padrão, inicia a sessão e direciona o usuário para o **Painel do Mês**.

## Fluxos alternativos e exceções
- **A1 (Login em conta existente):** No passo 2, o usuário escolhe **Entrar**, informa e-mail e senha e acessa o painel com seus lançamentos, categorias e preferências já salvos.
- **A2 (Explorar sem conta):** Na página inicial, o usuário pode tocar em **Ver painel com exemplo** para conhecer o funcionamento com dados fictícios antes de criar conta.
- **A3 (Sair da conta):** Quando já autenticado, o usuário pode encerrar sua sessão e retornar à página inicial.
- **E1 (E-mail já cadastrado ou credenciais inválidas):** O sistema exibe uma mensagem clara explicando o erro (e-mail já em uso ou e-mail/senha incorretos) e permite corrigir e tentar novamente.
- **E2 (Campos obrigatórios ou senha inválida):** O sistema indica qual campo precisa de ajuste antes de concluir o envio.

## Resultado esperado
Usuário autenticado com seus ganhos, gastos, categorias, tema e sabor do mascote salvos e vinculados à sua conta.
