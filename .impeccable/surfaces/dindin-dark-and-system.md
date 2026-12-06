---
version: 1
slug: "dindin-dark-and-system"
primary_target: "dindin-dark-and-system"
related_targets: ["dindin-kite-prototype", "dindin-auth-screens"]
---

# Surface Brief — Dindin (Modo Escuro Completo + Design System)

- **Scope:** (1) Completar a paridade de Modo Escuro (*Companion Noturno*) na página `Protótipo · Mobile` do arquivo Kite `Dindin` (`https://kite.new/p/mk79zver9jvjxf3z`) com os 3 frames faltantes (`02 · Painel do Mês (Escuro)`, `03 · Lançar Gasto (Escuro)` e `04 · Ganho & Fechamento (Escuro)`); (2) Estruturar o Design System real do arquivo no Kite (modos `Claro` e `Escuro`, variáveis completas e estilos tipográficos) + página visual dedicada `Design System` no Kite; (3) Atualizar `DESIGN.md` e `.impeccable/design.json` para cobrir ambos os temas, tipografia, componentes de acesso e o mascote oficial finalizado.
- **Visitor Mode:** `operate` (telas financeiras noturnas sem cansaço visual) + `read` (página visual do Design System para consulta direta de cores, fontes, espaçamentos e componentes).
- **Audience & Job:** Usuário consultando saldo, lançando gastos e conferindo renda à noite no celular sem ofuscamento; designer/dev consultando uma única fonte visual de verdade para construir o dindin em código.
- **Constraints:** Paridade exata de conteúdo, hierarquia e arquitetura com as telas claras (`02`, `03`, `04`); fidelidade absoluta às regras de `DESIGN.md` (`The Flavor-Has-Meaning Rule`, `The Accessible Mint Rule`, `The Centavos Recede Rule`, `The Single-Elevation Rule`); Dindin Bot finalizado (pérola no escuro, grafite no claro) apenas como identidade visual silenciosa; contraste WCAG ≥4,5:1 em todo texto, rótulo, subtítulo e metadado.

## Direction contract

THESIS: Companion Noturno brings Dindin's calm frosted minimalism into velvet obsidian (`#0D1015`) without turning into a glowing crypto terminal—the segmented Tubo de Sobra, luminous natural-flavor category accents, and tactile keyless-feel surfaces remain immediately scannable at night, backed by a live dual-mode Design System board that makes every color, typeface, radius, and component unmistakable at a glance.

OWN-WORLD: Dual-mode `Dindin system` uniting Gelado Fosco (Light) and Companion Noturno (Dark). Dark mode pairs velvet obsidian ground (`#0D1015`), elevated slate rows (`#151A22` + `1px solid #242C3A`), frost wells and numeric keys (`#1C2330`, borderless), recessed tube track (`#18202B`), pearl ink (`#F4F6F9`), slate secondary ink (`#94A0B3`), receded cents (`#7D8BA0`), luminous Limão (`#2CE08B` on `#132B22` soft badge), inverted pearl primary CTAs/FAB (`#F4F6F9` with `#0D1015` ink and `#2CE08B` accent badge), and tuned high-contrast Dark Flavors (Goiaba `#FF6B84`, Maracujá `#FFB020`, Céu `#4DA3FF`, Açaí `#A26BFF`, Cupuaçu `#7E94AE`) inside dark tinted icon wells. Display in `Bricolage Grotesque` (700–800), UI in `Onest` (400–700).

STORY: Switching Dindin to Dark Mode preserves muscle memory pixel-for-pixel from Home (`01`) through Painel (`02`), Lançar Gasto (`03`), Ganho & Fechamento (`04`), and Auth (`05–06`), while opening the `Design System` page lets anyone inspect both Light and Dark palettes, type hierarchy, spacing/radii scale, Dindin Bot marks, and reusable UI components side by side.

FIRST VIEWPORT: Three `390×844` Dark screens aligned in Row 2 (`y=990`) directly below their Light counterparts on `Protótipo · Mobile`, using Kite's real `Escuro` theme mode; plus a dedicated `Design System` page holding structured presentation boards (`01 · Fundações & Cores`, `02 · Tipografia, Espaçamento & Raios`, `03 · Componentes · Claro & Escuro`) with generous breathing room, zero cramped grids, and real component specimens.

FORM: Gelado Fosco + Companion Noturno (established dual-theme world), seed:cfc4094949d5616a.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
