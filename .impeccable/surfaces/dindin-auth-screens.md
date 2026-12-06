---
version: 1
slug: "dindin-auth-screens"
primary_target: "dindin-auth-screens"
related_targets: []
---

# Surface Brief — Dindin (Telas de Login e Cadastro no Kite)

- **Scope:** 4 telas mobile-first (`390×844`) na página `Protótipo · Mobile` do arquivo Kite `Dindin` (`https://kite.new/p/mk79zver9jvjxf3z`), cobrindo `UC-01` (`HU-01` e `HU-02`): `Login (Escuro)`, `Cadastro (Escuro)`, `Login (Claro)` e `Cadastro (Claro)`.
- **Visitor Mode:** `operate` (fluxo de acesso rápido sem atrito dentro do mundo visual estabelecido do Dindin).
- **Audience & Job:** Visitante criando conta (nome, e-mail, senha ou Google) ou usuário retornando (e-mail, senha ou Google) no celular para acessar seus dados mensais salvos.
- **Constraints:** Herdar estritamente o sistema visual estabelecido (`Gelado Fosco` claro + `Companion Noturno` escuro), usando o mascote oficial finalizado (proporção alongada + boca franzida apertada + base curvada) apenas como assinatura visual silenciosa, ícones Lucide verificados e o mesmo painel inferior ancorado da Página Inicial.

## Direction contract

THESIS: Login and Cadastro extend Dindin's Companion Welcome screen seamlessly—the bottom-anchored frosted/dark sheet rises into a calm, zero-friction form beneath the finalized Dindin Bot, refusing generic boxed login modals and cluttered corporate auth walls.

OWN-WORLD: Dual-theme fidelity to the established Dindin system. Dark theme uses velvet obsidian ground (`#0D1015`), anchored slate sheet (`#151A22`, top hairline `#242C3A`), deep inputs (`#0F131A` with `#263042` border and `#2CE08B` active focus), pearl-white Dindin Bot, `#F4F6F9` ink, `#8B97A8` secondary copy, and high-contrast white pill CTA. Light theme uses Gelado Fosco ground (`#F6F8FA`), anchored crisp white sheet (`#FFFFFF`, top hairline `#E2E9F0`), frosted inputs (`#F6F8FA` with `#E2E9F0` border and `#1FB874` active focus), matte-graphite Dindin Bot, `#11151C` ink, `#58667A` secondary copy, accessible `#0D7044` mint links, and graphite pill CTA. Display in `Bricolage Grotesque` (800), UI in `Onest` (400–700).

STORY: Tapping "Começar meu mês" or "Entrar" from the Home screen reveals the Bot calmly welcoming the user above the risen anchored sheet, offering 1-tap "Continuar com Google" or fast email+password entry with live focused-field feedback, clear error/recovery affordances ("Esqueci minha senha"), and instant switching between Login and Cadastro.

FIRST VIEWPORT: Mobile `390×844` frame. Minimal back button and opposite-flow text action in the top bar; finalized Dindin Bot centered over subtle radial emerald mist above tight headline + 1-line subtitle; anchored rounded sheet (`30px` top radius) holding "Continuar com Google", hairline "ou com e-mail" separator, cleanly labeled inputs with Lucide icons (active field highlighted with mint focus border and caret), full-width pill primary CTA with accent arrow circle, and opposite-mode switch link above the home indicator.

FORM: Gelado Fosco + Companion Noturno (established world extension), seed:cfc4094949d5616a.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
