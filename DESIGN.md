---
name: Dindin
description: Minimalismo brasileiro gelado e leve (Gelado Fosco no claro e Companion Noturno no escuro) para gestão financeira pessoal mobile-first, guiado pelo Dindin Bot e pelo Tubo de Sobra.
colors:
  accent-limao: "#1FB874"
  accent-limao-text: "#0D7044"
  accent-limao-soft: "#E4F6EC"
  dark-accent-limao: "#2CE08B"
  dark-accent-limao-soft: "#132B22"
  flavor-goiaba: "#E85D75"
  flavor-maracuja: "#E69F00"
  flavor-ceu: "#2E86DE"
  flavor-acai: "#7A3EB1"
  flavor-cupuacu: "#5E7187"
  dark-flavor-goiaba: "#FF6B84"
  dark-flavor-maracuja: "#FFB020"
  dark-flavor-ceu: "#4DA3FF"
  dark-flavor-acai: "#A26BFF"
  dark-flavor-cupuacu: "#7E94AE"
  ground: "#F6F8FA"
  surface: "#FFFFFF"
  surface-frost: "#EDF2F6"
  tube-track: "#E5EDF3"
  border: "#E2E9F0"
  border-strong: "#CFD9E4"
  ink: "#11151C"
  ink-muted: "#58667A"
  ink-soft: "#7C8A9D"
  dark-ground: "#0D1015"
  dark-surface: "#151A22"
  dark-surface-frost: "#1C2330"
  dark-surface-deep: "#0E131B"
  dark-tube-track: "#18202B"
  dark-border: "#242C3A"
  dark-border-strong: "#2E394C"
  dark-ink: "#F4F6F9"
  dark-ink-muted: "#94A0B3"
  dark-ink-soft: "#7D8BA0"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "44px"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  display-input:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "52px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.035em"
  title:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Onest', sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  body-semibold:
    fontFamily: "'Onest', sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  label:
    fontFamily: "'Onest', sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  caption:
    fontFamily: "'Onest', sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "0em"
rounded:
  sm: "10px"
  md: "14px"
  lg: "16px"
  xl: "22px"
  sheet: "30px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "22px"
  xl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    height: "54px"
    padding: "0 12px 0 22px"
  button-primary-dark:
    backgroundColor: "{colors.dark-ink}"
    textColor: "{colors.dark-ground}"
    rounded: "{rounded.pill}"
    height: "54px"
    padding: "0 12px 0 22px"
  button-google:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  button-google-dark:
    backgroundColor: "{colors.dark-surface-frost}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  button-pill:
    backgroundColor: "{colors.surface-frost}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "7px 13px"
  auth-input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 14px"
  auth-input-dark:
    backgroundColor: "{colors.dark-surface-deep}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 14px"
  bottom-sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "22px 24px 16px 24px"
  bottom-sheet-dark:
    backgroundColor: "{colors.dark-surface}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.sheet}"
    padding: "22px 24px 16px 24px"
  stat-well:
    backgroundColor: "{colors.surface-frost}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "13px 15px"
  stat-well-dark:
    backgroundColor: "{colors.dark-surface-frost}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.lg}"
    padding: "13px 15px"
  category-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "11px 14px"
  category-row-dark:
    backgroundColor: "{colors.dark-surface}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.md}"
    padding: "11px 14px"
  category-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "42px"
    width: "110px"
  floating-dock:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    height: "54px"
    padding: "5px"
  floating-dock-dark:
    backgroundColor: "{colors.dark-surface}"
    textColor: "{colors.dark-ink-muted}"
    rounded: "{rounded.pill}"
    height: "54px"
    padding: "5px"
---

# Design System: Dindin

## Overview

**Creative North Star: "Gelado Fosco & Companion Noturno"**

Dindin traduz o duplo sentido brasileiro da palavra — o doce gelado em saquinho e o apelido afetuoso para dinheiro — em uma interface minimalista, fria ao toque e imediata de ler no celular, tanto de dia (**Gelado Fosco**) quanto à noite (**Companion Noturno**). Em vez de empilhar cartões brilhantes de fintech ou gráficos de rosca decorativos, o sistema sustenta toda a experiência em superfícies foscas bem contrastadas, tipografia expressiva para valores em reais e acentos de cor inspirados em sabores naturais brasileiros.

A identidade visual é conduzida pelo **Dindin Bot**, um mascote geométrico contemporâneo (na linhagem minimalista de Dot e Muse) cuja silhueta oficial combina corpo alongado de saquinho de dindin, boca franzida apertada em três dobras no topo com lacre Limão e base suavemente curvada entre duas pontinhas. O mascote atua estritamente como assinatura visual e companhia silenciosa — jamais como chatbot intrusivo — deixando o protagonismo funcional para o **Tubo de Sobra**, uma barra horizontal segmentada que revela em um segundo quanto cada categoria consumiu e quanto resta livre no fim do mês.

**Key Characteristics:**
- Sistema de tema duplo com paridade estrutural: **Gelado Fosco** no modo claro (`#F6F8FA` / `#FFFFFF` / `#EDF2F6`) e **Companion Noturno** no modo escuro (`#0D1015` / `#151A22` / `#1C2330`).
- Números financeiros em destaque absoluto com `Bricolage Grotesque` e interface ultra-legível em `Onest`, sempre com contraste mínimo ≥4,5:1 em textos, rótulos, links e placeholders.
- Categorias codificadas por 5 sabores naturais brasileiros (Goiaba, Maracujá, Céu, Açaí, Cupuaçu) e sobra livre reservada exclusivamente ao Limão.
- Operação mobile-first pensada para o polegar: painel inferior ancorado nas telas de entrada e acesso, teclado numérico tátil, chips de categoria em grade 3×2 e dock flutuante com ação `+` destacada.

## Colors

Uma paleta neutra e refrigerada em dois modos (Claro e Escuro) que reserva toda a saturação para a leitura funcional de sobra mensal, foco ativo e separação por categorias.

### Primary
- **Limão Sobra — Claro** (`accent-limao`): Cor-assinatura da marca no modo claro. Aparece no lacre e traço do Dindin Bot, no segmento de sobra livre do Tubo de Sobra, no cursor de valor, na borda de foco e no selo circular do CTA principal.
- **Limão Profundo — Claro** (`accent-limao-text`): Versão escurecida de alto contraste (≥5,5:1) obrigatória para textos positivos, links (`Esqueci minha senha`, `Criar conta`, `Ver todos`) e ícones ativos sobre superfícies claras e sobre Névoa Limão.
- **Névoa Limão — Claro** (`accent-limao-soft`): Fundo suave para badges de percentual livre (`35% livre`) e prévia instantânea de impacto no saldo (`Sobra após lançar`).
- **Limão Sobra — Escuro** (`dark-accent-limao`): Versão luminosa calibrada para o modo escuro; mantém contraste ≥9,2:1 sobre `#0D1015`, `#151A22` e `#132B22`, servindo tanto como acento gráfico quanto como cor de texto positivo, links e olhos do Dindin Bot Pérola.
- **Névoa Limão — Escuro** (`dark-accent-limao-soft`): Fundo menta-obsidiana para badges de sobra livre e prévia de saldo no modo escuro.

### Secondary
Os 5 sabores padrão das categorias de gasto possuem calibração própria para cada modo, acompanhados por caixas suaves de ícone (`34–36px`) e traços Lucide em alto contraste:
- **Goiaba — Moradia** (`flavor-goiaba` claro / `dark-flavor-goiaba` escuro; caixa suave `#FCECEF` com ícone `#C93A54` no claro; caixa `#2B1820` com ícone `#FF7D93` no escuro).
- **Maracujá — Mercado** (`flavor-maracuja` claro / `dark-flavor-maracuja` escuro; caixa suave `#FDF4DF` com ícone `#B47800` no claro; caixa `#2B2214` com ícone `#FFB938` no escuro — também usado no estado selecionado de chips).
- **Céu — Transporte** (`flavor-ceu` claro / `dark-flavor-ceu` escuro; caixa suave `#E8F2FC` com ícone `#1E6BB8` no claro; caixa `#152336` com ícone `#66B2FF` no escuro).
- **Açaí — Lazer** (`flavor-acai` claro / `dark-flavor-acai` escuro; caixa suave `#F2EBF9` com ícone `#672F9B` no claro; caixa `#231A34` com ícone `#B68AFF` no escuro).
- **Cupuaçu — Assinaturas** (`flavor-cupuacu` claro / `dark-flavor-cupuacu` escuro; caixa suave `#EDF1F5` com ícone `#4A5B6F` no claro; caixa `#1C232E` com ícone `#9EB2C9` no escuro).

### Neutral
- **Modo Claro (*Gelado Fosco*):** **Gelo Alabastro** (`ground`) como base das telas; **Branco Puro** (`surface`) para linhas de categoria, lançamentos, bottom sheet, inputs ativos e dock; **Fosco Frio** (`surface-frost`) para poços de resumo, teclas numéricas, pílula ativa do dock e seletor de mês; **Trilha Gelo** (`tube-track`) para o leito do Tubo de Sobra; **Linha Gelo** (`border`) e **Linha Gelo Forte** (`border-strong`) para bordas hairline de 1px; **Grafite Profundo** (`ink`) como tinta principal, corpo do Bot, CTAs e FAB `+`; **Ardósia Neutra** (`ink-muted`) para rótulos e metadados (≥5,1:1); **Névoa de Centavos** (`ink-soft`) para `,00` e prefixo `R$` em display.
- **Modo Escuro (*Companion Noturno*):** **Obsidiana Aveludada** (`dark-ground`) como base das telas; **Ardósia Ancorada** (`dark-surface`) para bottom sheet, linhas de categoria, lançamentos, resumo de fechamento e dock; **Fosco Noturno** (`dark-surface-frost`) para poços de resumo, teclas numéricas, botão Google, seletor de mês e aba ativa do dock; **Poço Profundo** (`dark-surface-deep`) para campos de entrada em repouso; **Trilha Noturna** (`dark-tube-track`) para o leito do Tubo de Sobra; **Linha Ardósia** (`dark-border`) e **Linha Ardósia Forte** (`dark-border-strong`) para bordas hairline de 1px; **Pérola Clara** (`dark-ink`) como tinta principal, corpo do Bot Pérola, CTA principal e FAB `+`; **Ardósia Clara** (`dark-ink-muted`) para subtítulos e metadados (≥6,0:1); **Névoa Noturna** (`dark-ink-soft`) para centavos recuados e placeholders (≥5,3:1 sobre `#0E131B`).

### Named Rules
**The Flavor-Has-Meaning Rule.** Cores saturadas pertencem estritamente às 5 categorias de gasto (Goiaba, Maracujá, Céu, Açaí, Cupuaçu) e à sobra livre (Limão); nunca use Limão como cor de categoria padrão nem aplique cores de sabor em elementos neutros de navegação.

**The Accessible Mint Rule.** No modo claro, o verde-limão vivo (`#1FB874`) só carrega texto escuro (`#11151C`) ou elementos gráficos; qualquer texto positivo, link ou ícone ativo sobre superfícies claras usa obrigatoriamente Limão Profundo (`#0D7044`). No modo escuro, `#2CE08B` carrega texto positivo sobre superfícies escuras (`#0D1015`, `#151A22`, `#132B22`) e texto `#0D1015` quando usado como selo sobre o CTA claro.

## Typography

**Display Font:** `Bricolage Grotesque` (fallback `sans-serif`)
**Body Font:** `Onest` (fallback `sans-serif`)

**Character:** `Bricolage Grotesque` entrega presença calorosa, contemporânea e autoral nos valores em reais e títulos principais sem perder precisão geométrica; `Onest` sustenta formulários, listas de categorias, metadados e botões com alta legibilidade em telas estreitas de `390px`.

### Hierarchy
- **Display** (800, 44px, line-height 1.08, tracking -0.035em): Sobra mensal principal no Painel do Mês.
- **Display Input** (800, 52px, line-height 1.0, tracking -0.04em): Valor digitado em tempo real na tela Lançar Gasto.
- **Headline** (800, 34px–38px, line-height 1.04–1.07, tracking -0.035em): Chamada hero da Página Inicial, cabeçalhos de Login/Cadastro (`26–28px`) e valor da renda mensal no cartão-âncora.
- **Title** (700–800, 18px–22px, line-height 1.2, tracking -0.02em a -0.03em): Wordmark `dindin` (sempre minúsculo), cabeçalhos de tela, métricas nos poços de resumo e teclas numéricas.
- **Body** (400, 14px–15px, line-height 1.45): Descrições de apoio, subtítulos de tela e texto corrido.
- **Body Semibold** (600–700, 14px–15px, line-height 1.25): Nomes de categorias, lançamentos recentes, valores em lista e rótulos de botões principais.
- **Label** (600, 12px–13px, line-height 1.25): Rótulos de campos de formulário, badges de sobra, links de recuperação/alternância e abas do dock.
- **Caption** (500, 11px, line-height 1.25): Percentuais de participação, contagem de lançamentos e subtítulos compactos.

### Named Rules
**The Centavos Recede Rule.** Em valores gigantes de saldo ou renda (`R$ 1.840,00`), a parte inteira lidera em peso 800 enquanto `,00` recua em escala (~63%) e tom (`ink-soft` no claro / `dark-ink-soft` no escuro), acelerando a leitura instantânea do montante.

## Layout

Projetado para telas mobile-first com largura base de `390px` e altura `844px`. Margem lateral consistente de `22px` nos painéis operacionais (`02`, `03`, `04`), `24px` nos bottom sheets ancorados (`01`, `05`, `06`) e `28px` na barra de status. O ritmo vertical mantém sempre mais respiro acima dos títulos do que abaixo, separação de `16–22px` entre grupos distintos e `8–10px` entre linhas irmãs. Em `03 · Lançar Gasto`, chips de categoria travam em grade matemática 3×2 (`110px` por chip, `8px` de gap). Em `05 · Login` e `06 · Cadastro`, o botão Google (`48px`), os campos (`48px`), o CTA primário (`54px`, ancorado na mesma coordenada vertical) e o link de alternância inferior permanecem travados sem saltos de geometria entre fluxos.

## Elevation & Depth

O sistema é plano e tátil por padrão em ambos os temas, construindo hierarquia por degraus tonais (`ground` → `surface-frost` → `surface`) e bordas hairline de 1px (`border`), sem sombras difusas em cartões internos. Nas telas de entrada e acesso (`01`, `05`, `06`) e no cartão-âncora de renda no modo escuro, uma névoa radial esmeralda sutil substitui qualquer brilho neon decorativo. A única sombra ambiente pertence à moldura externa do dispositivo no board de apresentação.

### Shadow Vocabulary
- **Device Frame** (`box-shadow: 0 24px 60px rgba(17, 21, 28, 0.10)` no claro; `0 24px 60px rgba(0, 0, 0, 0.28)` no escuro): Elevação exclusiva da moldura externa do celular no canvas de apresentação; jamais aplicada a cartões internos.

### Named Rules
**The Single-Elevation Rule.** Um container declara elevação de uma única forma: preenchimento tonal fosco sem borda (`surface-frost` / `dark-surface-frost`) OU superfície elevada com borda hairline de 1px (`surface` + `1px solid border`). Nunca combine borda 1px com sombra difusa em linhas, cartões ou sheets internos.

## Shapes

Linguagem de cápsulas macias e cantos gentis inspirada no volume do saquinho de dindin, preservando leitura limpa nos dados:
- **Pílulas completas (`999px`)**: CTAs primários, badges de status, seletor de mês, toggle `Gasto | Ganho`, Tubo de Sobra, barra de navegação flutuante e FAB `+`.
- **Painéis inferiores ancorados (`30px 30px 0 0`)**: Bottom sheet da Página Inicial, Login e Cadastro, que sobe proporcionalmente para acolher o formulário.
- **Blocos hero e âncora (`22px`)**: Cartão-âncora de renda mensal em `04 · Ganho & Fechamento`.
- **Containers e controles operacionais (`14px`–`16px`)**: Poços de resumo e resumo de fechamento (`16px`), linhas de categoria e lançamentos (`15px`), campos de formulário, botão Google e teclas numéricas (`14px`), chips de categoria (`13px`).
- **Caixas de ícone (`10px`–`11px`)**: Quadrados de `34–36px` com tintura suave do sabor da categoria.

## Components

### Buttons
- **Shape:** Pílula completa (`999px`) e altura `54px` em CTAs principais; retângulo arredondado (`14px`) e altura `48px` no botão `Continuar com Google`.
- **Primary (Claro):** Fundo Grafite Profundo (`#11151C`), texto branco (`#FFFFFF`), selo direito circular (`32px`) ou pílula em Limão (`#1FB874`) com ícone/valor em Grafite Profundo (`#11151C`).
- **Primary (Escuro):** Fundo Pérola Clara (`#F4F6F9`), texto Obsidiana (`#0D1015`), selo direito em Obsidiana (`#0D1015`) com ícone/valor em Limão Escuro (`#2CE08B`).
- **Google OAuth:** Altura `48px`, raio `14px`, fundo `ground` + borda `border` no claro ou `dark-surface-frost` + borda `dark-border` no escuro, com marca vetorial colorida `G` e rótulo `Continuar com Google` em `Onest 600 14px`.
- **Secondary / Pill:** Fundo `surface-frost` (`#EDF2F6` claro / `#1C2330` escuro), texto `ink`, padding `7px 13px`.
- **FAB (`+`):** Círculo `54×54px` (`#11151C` com ícone branco no claro; `#F4F6F9` com ícone `#0D1015` no escuro), separado por `10px` do dock.

### Chips
- **Style:** Retângulos arredondados (`13px`, altura `42px`, largura fixa `110px` na grade 3×2), superfície elevada com borda 1px e ponto de cor de `8px` do sabor.
- **State:** O chip selecionado recebe fundo suave do sabor correspondente (`#FDF4DF` claro / `#2B2214` escuro para Mercado), borda `1.5px` na cor do sabor (`#E69F00` / `#FFB020`), texto em peso 700 e ícone `lucide:check`. A ação `+ Nova` usa preenchimento fosco (`surface-frost`) com borda `border-strong`.

### Cards / Containers
- **Corner Style:** `15px`–`16px` em containers operacionais; `22px` no cartão-âncora de renda mensal; `30px` no topo de bottom sheets.
- **Background & Border:** Poços passivos (`Você ganha` / `Você gastou`) usam `surface-frost` sem borda; listas interativas (`Gastos por categoria`, `Últimos lançamentos`) e resumo de fechamento usam `surface` com borda hairline `1px solid border`. O cartão-âncora de renda mensal usa `#11151C` no modo claro e `#151C25` com névoa esmeralda discreta e borda `1px solid #263544` no modo escuro.
- **Internal Padding:** `11px 14px` em linhas de categoria, `10px 14px` em lançamentos, `13px 15px` em poços de resumo, `18px 20px` no cartão-âncora de renda.

### Inputs / Fields
- **Auth Inputs (Login & Cadastro):** Altura unificada `48px`, raio `14px`, padding horizontal `14px`, ícone Lucide à esquerda (`16px`) e controle `eye`/`eye-off` à direita no campo de senha. Em repouso: fundo `#F6F8FA` + borda `#E2E9F0` (claro) ou fundo `#0E131B` + borda `#242C3A` (escuro). Em foco ativo: fundo `#FFFFFF` + borda `1.5px solid #1FB874` + ícone `#0D7044` (claro) ou fundo `#0E131B` + borda `1.5px solid #2CE08B` + ícone `#2CE08B` (escuro) com cursor vertical Limão.
- **Quick Amount Input (`03 · Lançar Gasto`):** Campo monumental sem caixa em `Display Input` (`52px 800`) com cursor vertical Limão (`3px × 42px`), seguido por pílula de prévia (`Sobra após lançar`) e linha inferior de descrição (`46px`, raio `14px`) + pílula de data (`Hoje`).

### Navigation
- **Style:** Cápsula flutuante (`height: 54px`, `border: 1px solid border`, `border-radius: 999px`, `padding: 5px`, fundo `surface`) com 3 abas (`Início`, `Painel`, `Renda`), separada por `10px` do botão circular `+`. A aba ativa recebe pílula interna `surface-frost` (`42px`) e texto/ícone em `ink`; abas inativas usam `ink-muted`.

### Tubo de Sobra (Signature Component)
Barra horizontal em cápsula (`height: 24px` no painel / `18px` na prévia da Home, `border-radius: 999px`, fundo `tube-track` `#E5EDF3` claro ou `#18202B` escuro, `padding: 4px`, `gap: 3px`) preenchida por segmentos arredondados proporcionais a cada categoria de gasto (Goiaba, Maracujá, Céu, Açaí, Cupuaçu), culminando no segmento Limão (`accent`) que representa a sobra livre do mês.

### Dindin Bot (Identity Mark)
Vetor geométrico editável na proporção oficial alongada (`+28%`), unindo boca superior franzida e apertada em 3 dobras translúcidas com lacre Limão, corpo de saquinho com ombros pinçados e base suavemente curvada entre duas pontinhas.
- **Versão Claro (Grafite):** Corpo `#11151C`, visor `#1B222E`, olhos `#F6F8FA` com brilho Limão, boca franzida `#36C783` com pregas internas `#085734` e lacre `#0D7044` para leitura nítida sobre fundo claro e névoa esmeralda suave.
- **Versão Escuro (Pérola):** Corpo `#F4F6F9`, visor `#11151C`, olhos `#2CE08B` com brilho branco, boca franzida `#D5F7E6` (`92%`) com pregas `#2CE08B` e lacre `#2CE08B`.
- **Escalas:** Hero (`144×176px` na Página Inicial), Auth (`96×118px` no Login; `68×84px` no Cadastro) e Mini Marca (`28×34px` nos cabeçalhos do app). A coleção completa de 10 sabores personalizáveis vive na página `Sabores · Mascote`.

## Do's and Don'ts

### Do:
- **Do** preservar a leitura imediata da sobra do mês usando o Tubo de Sobra segmentado pelos 5 sabores de categoria e encerrado em Limão (`#1FB874` claro / `#2CE08B` escuro).
- **Do** usar exclusivamente um mecanismo de elevação por superfície (poço fosco `surface-frost` sem borda OU superfície `surface` com borda hairline 1px `border`).
- **Do** manter o Dindin Bot como assinatura visual silenciosa — limpo, geométrico e vetorial — sem balões de fala ou textos conversacionais.
- **Do** manter o contraste do nó superior do Dindin Bot alto em ambos os temas (`#36C783` / `#085734` / `#0D7044` no claro; `#D5F7E6` / `#2CE08B` no escuro).
- **Do** usar ícones vetoriais da biblioteca Lucide em traço uniforme (`14–22px`) acompanhados de caixas suaves tinturadas no sabor da categoria.
- **Do** rotular valores demonstrativos com transparência (`Prévia · Dezembro`, `Ver painel com exemplo`) enquanto o app usar dados fictícios.

### Don't:
- **Don't** usar Limão em pontos ou chips de categoria padrão (a 5ª categoria é Cupuaçu `#5E7187` / `#7E94AE`; Limão pertence apenas à sobra livre e ao foco).
- **Don't** substituir o Tubo de Sobra por gráficos de rosca/pizza genéricos nem empilhar vários cartões com brilho neon no modo escuro.
- **Don't** colocar texto branco sobre Limão vivo (`#1FB874`), nem usar `#1FB874` como cor de texto pequeno sobre fundo claro (use sempre `#0D7044`).
- **Don't** adicionar eyebrows/kickers acima de títulos, numeração decorativa de seções, texto com gradiente ou emojis no lugar de ícones vetoriais.
- **Don't** combinar borda 1px com sombra difusa em linhas de lista, inputs, sheets ou cards internos.
