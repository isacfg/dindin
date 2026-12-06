# Flow Development — dindin

Fluxo oficial de engenharia do **dindin**. Sempre que formos desenvolver uma nova funcionalidade, corrigir um bug complexo ou evoluir a arquitetura, seguimos este pipeline usando as skills do Matt Pocock combinadas com **Impeccable** (interface) e o **MCP do Mercado Pago** (pagamentos).

> **Regra de ouro:** não pular direto para código em features novas. Primeiro alinhamos decisões e vocabulário, travamos a spec e as seams de teste, fatiamento vertical em tickets, implementamos com TDD e revisamos nos dois eixos (*Standards* e *Spec*).

---

## Pré-requisito único do repositório (Passo 0 — concluído)

Configuração inicial já concluída para `ryanpaulista/dindin`:

- [x] Git inicializado e conectado a `https://github.com/ryanpaulista/dindin` (`gh repo view` validado).
- [x] **Issue tracker:** **GitHub Issues** registrado em [docs/agents/issue-tracker.md](./agents/issue-tracker.md).
- [x] **Domain docs:** layout **single-context** (`GLOSSARY.md` + `docs/adr/`, criados sob demanda) registrado em [docs/agents/domain.md](./agents/domain.md).
- [x] Seção `## Agent skills` configurada em [AGENTS.md](../AGENTS.md).

---

## Visão geral do fluxo

```mermaid
flowchart TD
    A["Demanda / Caso de Uso (docs/casos-de-uso/)"] --> B["1. Descoberta & Domínio\n/grill-with-docs (ou /grill-me)"]
    B -->|"Opcional: /research, /codebase-design, /prototype"| C["2. Especificação + Seams\n/to-spec → GitHub Issue"]
    C --> D["3. Fatias Verticais\n/to-tickets → Sub-issues no GitHub"]
    D --> E{"Tamanho da entrega?"}
    E -->|"1–2 tickets / passo a passo"| F["4a. /implement\n/tdd + /impeccable (UI)"]
    E -->|"Spec com 3+ tickets"| G["4b. /implement-spec\nSubagentes em worktrees + /tdd"]
    F --> H["5. Revisão em 2 Eixos\n/code-review (Standards + Spec)"]
    G --> H
    H -->|"Ajustes em commits limpos"| I["6. Pull Request\n/pr (Summary + Evidence + Merge Danger)"]
```

---

## Fluxo Principal — Nova Feature

### Etapa 1 · Descoberta, Alinhamento e Domínio (`/grill-with-docs` ou `/grill-me`)
- **Entrada:** um Caso de Uso em [docs/casos-de-uso/](./casos-de-uso/README.md), uma História de Usuário ou uma nova necessidade.
- **O que fazer:**
  - Rodar **`/grill-with-docs`** (entrevista implacável + modelagem de domínio) para fechar regras de negócio, estados de erro/vazio, bordas de cálculo e decisões técnicas antes de codar.
  - Atualizar `GLOSSARY.md` na hora sempre que um termo do domínio do **dindin** ficar fechado (ex.: *Sobra*, *Tubo de Sobra*, *Lançamento*, *Fonte de Renda*, *Sabor*).
  - Criar um ADR em `docs/adr/` **somente** quando a decisão cumprir os 3 critérios: difícil de reverter, surpreendente sem contexto e fruto de trade-off real.
- **Apoios opcionais nesta etapa:**
  - **`/research`**: investigar documentação oficial antes de decidir (ex.: Supabase RLS, Capacitor + Google Play Billing, Open Finance). Para Mercado Pago, consultar também via **MCP do Mercado Pago**.
  - **`/design-an-interface` / `/codebase-design`**: desenhar módulos profundos e comparar formatos de interface quando houver dúvida arquitetural.
  - **`/prototype`**: construir protótipo descartável para validar uma máquina de estados ou interação específica antes de comprometer a base.

### Etapa 2 · Especificação e Seams de Teste (`/to-spec`)
- **O que fazer:**
  - Rodar **`/to-spec`** para sintetizar tudo o que foi fechado na Etapa 1 sem reiniciar entrevista.
  - Definir as **seams de teste** (borda pública mais alta e no menor número possível — idealmente uma por capacidade).
  - **Checkpoint obrigatório:** confirmar com o usuário se as seams propostas batem com a expectativa antes de publicar.
- **Saída:** Spec completa publicada como **Issue no GitHub** (`Problem Statement`, `Solution`, `User Stories`, `Implementation Decisions`, `Testing Decisions`, `Out of Scope`), sem trechos de código ou caminhos de arquivo que caduquem rápido.

### Etapa 3 · Quebra em Fatias Verticais (`/to-tickets`)
- **O que fazer:**
  - Rodar **`/to-tickets`** apontando para a Spec publicada.
  - Quebrar em **tickets tracer-bullet**: fatias **verticais** completas (banco/domínio/serviço/UI/testes) que entregam comportamento verificável de ponta a ponta e cabem em uma única janela de contexto.
  - Declarar explicitamente o grafo de bloqueios (`Blocked by`) entre tickets. *(Exceção: refatorações amplas usam sequência **expand–contract**.)*
  - **Checkpoint obrigatório:** revisar granularidade e dependências com o usuário antes de publicar.
- **Saída:** Tickets publicados no **GitHub Issues** vinculados à Spec pai em ordem de dependência.

### Etapa 4 · Implementação Híbrida (`/implement` ou `/implement-spec`)
O modo de execução é **híbrido**, escolhido conforme o tamanho da Spec:

- **Modo A — `/implement` (tickets menores ou 1–2 tickets):**
  - Executa um ticket por vez na branch atual com acompanhamento direto.
  - Invoca `/tdd`, roda typecheck e testes continuamente, faz commit e dispara `/code-review`.
- **Modo B — `/implement-spec` (specs maiores com 3+ tickets):**
  - Cria uma **branch de integração** e orquestra **subagentes implementadores** com contexto limpo em worktrees isoladas, atacando em paralelo a fronteira de tickets desbloqueados.
  - Integra cada entrega concluída na branch de integração e executa `/code-review` sobre a branch inteira ao final.

**Disciplinas obrigatórias durante a Etapa 4:**
1. **TDD nas seams acordadas (`/tdd`):**
   - Sempre **Red antes de Green** (1 teste falhando → implementação mínima para passar → repetir, em fatias verticais).
   - Testar comportamento observável na interface pública; nunca acoplar testes a detalhes internos ou assertions tautológicas.
   - Não misturar refatoração estrutural durante o loop *red → green* (refatoração fica para a Etapa 5).
2. **Qualidade visual e sistema de design (`/impeccable` + [DESIGN.md](../DESIGN.md)):**
   - Toda tela/componente respeita ambos os temas (**Gelado Fosco** claro e **Companion Noturno** escuro) e as 4 regras nomeadas de [DESIGN.md](../DESIGN.md): *Flavor-Has-Meaning*, *Accessible Mint*, *Centavos Recede* e *Single-Elevation*.
   - Verificar telas renderizadas no viewport mobile (`390×844`) em ambos os temas antes de encerrar.
3. **Pagamentos Web (Mercado Pago MCP):**
   - Ao implementar checkout Pix/assinatura, validar contratos com `search_documentation`, testar em sandbox (`create_test_user`, `simulate_test_order_status`) e checar boas práticas com `quality_checklist` / `quality_evaluation`.
4. **Verificação contínua:** typecheck frequente, teste isolado durante o ciclo e suíte completa + build ao final do ticket.

### Etapa 5 · Revisão em Dois Eixos (`/code-review`)
- **O que fazer:**
  - Rodar **`/code-review`** comparando a branch atual contra o ponto fixo (ex.: `main`).
  - Dois subagentes paralelos avaliam a mudança de forma independente:
    - **Standards:** conformidade com padrões documentados do projeto + baseline de *code smells* de Fowler (momento certo para refatorar e limpar duplicações/acoplamentos).
    - **Spec:** requisitos faltantes ou parciais, comportamento incorreto e *scope creep*.
- **Saída:** Relatórios separados (*Standards* e *Spec*) + correções aplicadas em commits limpos na branch.

### Etapa 6 · Entrega e Pull Request (`/pr`)
- **O que fazer:**
  - Rodar **`/pr`** para gerar a descrição do Pull Request no GitHub contendo:
    - **Summary:** representação visual concisa (árvore de arquivos/componentes, diff ou Mermaid).
    - **Evidence:** prova concreta de funcionamento (antes/depois de testes e screenshots mobile Claro/Escuro quando houver UI).
    - **Merge Danger:** classificação da porta (*one-way* vs *two-way*) e *blast radius*.
  - Incluir referências de fechamento (`Closes #<issue>`) para a Spec e os tickets concluídos.

---

## Fluxos Secundários

### Correção de bugs difíceis ou lentidão (`/diagnosing-bugs`)
Não chutar causa nem sair lendo código às cegas. Seguir as 6 fases:
1. Construir um **loop de feedback vermelho**, rápido e determinístico que reproduza o sintoma exato.
2. Reproduzir e **minimizar** o cenário até sobrar só o essencial.
3. Gerar **3 a 5 hipóteses falseáveis** ranqueadas e alinhar com o usuário.
4. Instrumentar com logs prefixados (`[DEBUG-...]`) testando uma variável por vez.
5. Escrever o **teste de regressão** na seam correta antes da correção, aplicar o fix e revalidar o cenário original.
6. Remover toda instrumentação temporária e registrar a causa raiz no commit/PR.

### Evolução arquitetural periódica (`/improve-codebase-architecture`)
Quando um trecho da base começar a acumular atrito ou módulos rasos:
1. Rodar **`/improve-codebase-architecture`** (gera relatório visual HTML com oportunidades de aprofundamento).
2. Escolher um candidato e passar pelo loop `/grill-with-docs` → `/to-tickets` → `/implement` → `/code-review`.

### Refinamento puramente visual (`/impeccable`)
Para ajustes de interface sem nova regra de negócio: usar o subcomando adequado do `/impeccable` (`polish`, `audit`, `critique`, `harden`, `clarify`, `adapt`) sempre respeitando [DESIGN.md](../DESIGN.md).

### Troca de sessão no meio de uma entrega (`/handoff`)
Quando a conversa ficar longa ou formos continuar em outra sessão, rodar **`/handoff`** passando o foco da próxima sessão — o resumo salvo em `$TMPDIR` aponta diretamente para branches, issues e próximas skills sem duplicar specs.

---

## Tabela rápida — Qual skill usar em cada momento

| Momento | Skill | Resultado esperado |
|---|---|---|
| Configurar repo 1ª vez | `/setup-matt-pocock-skills` | Tracker GitHub + layout `GLOSSARY.md` / ADRs |
| Alinhar feature + domínio | `/grill-with-docs` | Decisões fechadas, glossário e ADRs |
| Investigar API/lib externa | `/research` | Notas de pesquisa baseadas em fontes primárias |
| Explorar formato de módulo | `/design-an-interface` / `/codebase-design` | Interface profunda e seam clara |
| Testar ideia/estado rápido | `/prototype` | Protótipo descartável para decisão |
| Escrever spec formal | `/to-spec` | Spec + seams de teste no GitHub Issues |
| Fatiar em entregas | `/to-tickets` | Tickets verticais com `Blocked by` no GitHub |
| Codar 1–2 tickets | `/implement` | Código com `/tdd` + commits + `/code-review` |
| Codar spec inteira | `/implement-spec` | Branch de integração com subagentes paralelos |
| Ciclo de testes | `/tdd` | Loop *red → green* na seam pública |
| UI e design system | `/impeccable` | Telas fiéis ao `DESIGN.md` (Claro + Escuro) |
| Revisar branch/PR | `/code-review` | Relatório paralelo *Standards* + *Spec* |
| Escrever corpo do PR | `/pr` | PR objetivo com evidências e risco de merge |
| Caçar bug difícil | `/diagnosing-bugs` | Repro vermelho → hipótese → teste + fix |
| Melhorar arquitetura | `/improve-codebase-architecture` | Relatório HTML + plano de aprofundamento |
| Passar bastão de sessão | `/handoff` | Documento de continuidade em `$TMPDIR` |

---

## Documentos de referência do projeto

- **Produto:** [PRODUCT.md](../PRODUCT.md)
- **Design System (Claro + Escuro):** [DESIGN.md](../DESIGN.md)
- **Índice da documentação:** [docs/README.md](./README.md)
- **Histórias de Usuário:** [docs/historias-de-usuario.md](./historias-de-usuario.md)
- **Casos de Uso:** [docs/casos-de-uso/README.md](./casos-de-uso/README.md)
- **Planos e Monetização:** [docs/planos-e-monetizacao.md](./planos-e-monetizacao.md)
