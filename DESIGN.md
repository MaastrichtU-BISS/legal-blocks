---
# gstack: design-md-format=spec
name: Legal Blocks
description: Friendly teal on clean white, quiet chrome framing the pipeline.
colors:
  primary: "#0F766E"
  on-primary: "#FFFFFF"
  surface: "#F9FAFB"
  ground: "#FFFFFF"
  text: "#1F2937"
  text-muted: "#6B7280"
  rule: "#E5E7EB"
  field-edge: "#858C97"
  accent-interactive: "#0F766E"
  accent-interactive-hover: "#115E59"
  accent-success: "#10B981"
  success: "#10B981"
  warning: "#F59E0B"
  error: "#C9443A"
typography:
  display:
    fontFamily: Cabinet Grotesk
    fontWeight: 700
    fontSize: clamp(32px, 4.2vw, 56px)
    letterSpacing: -0.02em
  body:
    fontFamily: DM Sans
    fontSize: 1rem
    lineHeight: 1.6
  label:
    fontFamily: DM Sans
    fontSize: 0.8125rem
    fontWeight: 600
    letterSpacing: 0
    textTransform: none
  mono:
    fontFamily: JetBrains Mono
    fontFeature: tnum
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  button-primary-hover:
    backgroundColor: "{colors.accent-interactive-hover}"
  button-secondary:
    backgroundColor: "{colors.accent-interactive}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  input:
    borderColor: "{colors.field-edge}"
    rounded: "{rounded.sm}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
  nav-link:
    textColor: "{colors.text}"
---

# Legal Blocks

## Overview

**Creative North Star:** Friendly and inviting — soft teal on clean white, gentle rounded shapes, warm type. Approachable to non-technical users; calm, not loud.

**Product context:** Legal Blocks composes applications out of existing packages. The composer designs an application, which always has a database; the platform runs it. Audience: developers and researchers (legal/annotation research). Project type: web app (Nuxt 4 / Vue 3), two apps sharing one layer.

**Mode per surface:** Composer = Operate (designing applications and pipelines). Platform = Operate (annotating, reviewing, measuring agreement).

**Reference sites:** Retool IDE, n8n editor, Label Studio, Hypothesis, CVAT.

**Key characteristics:** White ground with a soft gray surface for chrome; teal for the primary action and everything interactive; soft 8/12/16px corners; DM Sans labels, mono only for data; a horizontal pipeline canvas; motion reserved for state.

## Colors

**Strategy:** One accent. Teal marks the primary action on a screen (filled), the chosen tab or step, and interaction (links, hover, focus, outlined secondary actions). Red is kept for what is wrong or cannot be undone: errors, required marks, Remove and Delete. Calm, friendly, not loud. Every text pairing meets WCAG AA.

**Light or dark:** Always as the device or browser is set, and it changes along with it. There is no switch (`layers/base/followDeviceTheme.ts`).

- `accent-interactive` (#0F766E) teal — primary buttons and the chosen tab with white text, links, focus rings, outlined secondary actions. Hover on a fill: #115E59. Darkened from #0D9488 (3.7:1 on white) to 5.5:1 so it can be text.
- `field-edge` (#858C97) — input borders, 3:1 against the page so a field reads as a field.
- `danger` (#C9443A) red — errors, required marks, Remove and Delete. Never a primary action, a chosen state or something merely unfinished.
- `accent-success` (#10B981) emerald — success, completed states.
- Neutrals are soft grays; accents are muted but distinct. No yellow.
- **Block colours** (`--block-1` … `--block-11` in tokens.css): the one exception to the single accent. Each composer block has its own colour, used only for its border, icon and studs, never as a fill under text, and none is red. Sign-in takes the first; modules the rest in order of their ids. Every one is at least 4.5:1 against the ground in both themes. A chosen or picked block is marked in its own colour (see Node); in the blueprint, blocks that cannot be picked are grey, colour included.

**Dark mode:** optional. Dark uses soft charcoal surfaces (#0F1115 / #1A1D23) with off-white text; accents shift lighter for contrast (danger #F06A5F, teal #2DD4BF, emerald #34D399). Modules keep their own styling.

## Typography

- **Display — Cabinet Grotesk** (Fontshare; load it from `api.fontshare.com`, Google Fonts does not serve it): modern, friendly, slightly geometric. Warm but not childish. Used for headlines and the memorable first impression.
- **Body — DM Sans** (Google Fonts): clean, highly legible, neutral-warm. UI text and body copy.
- **Labels** (section labels, field labels, table heads, nav links): DM Sans 13px / 600, sentence case, untracked. Never uppercase or letter-spaced.
- **Mono — JetBrains Mono** (Google Fonts): data and code only: ports (corpus@1), hints that name ports, code samples. Tabular numerals via `tnum`.

Scale: display 32–56px / 700 (56px only on the landing hero); section heads 24–44px; body 16px / 400 (the root size, so `rem` is 16px); labels 13px / 600. Generous, readable.

## Layout

- Breakpoints: 375 / 768 / 1024 / 1280.
- Max content width: 1120px on the landing (one container for every section), 900px on Docs and Projects; headers run full width; the composer is full-bleed.
- Density: moderate. Spacing rhythm 4/8/16/24/32/48.
- Chrome (palette, settings, forms) is grid-disciplined; the pipeline canvas is a creative-editorial horizontal flow.

## Elevation & Depth

- Depth via 1px borders on the white ground. Shadows are at most a 1–2px soft shadow on controls and nodes, and a light teal shadow under primary buttons; never a large drop shadow or a hard offset shadow.
- The chosen node keeps its own colour: a heavier border, a faint wash of it and a soft 4px shadow.
- No zero-offset glow; no radial halos.

## Shapes

- Radius hierarchy: sm 8px (buttons, inputs), md 12px (cards), lg 16px (panels). Soft, friendly, approachable.
- Nested inner radius = outer radius − gap.

## Components

- **Button:** 8px radius, 1px border, 8/20px padding, 14px / 600. Primary = teal fill, one per screen; secondary = teal outline; default = surface with a rule border. Disabled = gray fill, gray ink, not-allowed cursor (never opacity alone).
- **Input:** 8px radius, 1px `field-edge` border, label above.
- **Node (pipeline step):** a brick. 8px radius, a 2px border in the block's own colour (dashed for an adapter), icon in that colour + title + package id in muted body text. Small studs stick out of two edges in the block's colour: hollow ones (a socket) for what it takes, solid ones for what it makes; their places along the edge stand for the data type, so an output's studs sit where the input studs of every block it feeds sit. The studs are on the left and right everywhere, clear of the connection dot in the middle; the block list draws the same card, as wide as its column, with the description under the name. The whole card is a button; chosen = its border doubled, a 12% wash of its own colour and a soft shadow, never a solid fill or a ring around it.
- **Connector:** drawn by pressing on an output dot and letting go on an input dot (or clicking one, then the other); while drawing, a dashed ink line with an arrowhead follows the pointer. Once drawn, a 2px ink curve (near black; off-white in dark mode) with an arrowhead from one block's output dot to another's input dot, for a link that fits; ink rather than teal so arrows stand apart from the coloured blocks; a link that does not fit is a dashed grey curve with a hint beside it. A flowing teal dot along a 2px rule (`.lb-connector`) is defined in the base stylesheet but not yet used.
- **Card:** 12px radius, surface background, 1px border. No nested cards.
- **Nav link:** text only, no border or fill; hover turns it teal; the current page has a 2px teal underline.
- **Status:** a label in words. A pulse dot (`.status-dot`) is allowed only next to a label for a real running state, never as decoration.

## Do's and Don'ts

- Do: fill one primary action per screen with teal; outline the rest.
- Don't: use red for anything but errors, required marks and deleting. A label without a colour is not given red either.
- Do: keep chrome quiet so the canvas is the loud element.
- Do: respect prefers-reduced-motion (static dots, no pulse).
- Do: meet AA: white text only on teal (#0F766E) or danger (#C9443A); in dark mode, dark text on the lighter accents.
- Don't: use colored status badges/pills — use motion + label.
- Don't: nest cards.
- Don't: use purple/indigo gradients, 3-column feature grids, centered everything, decorative blobs, icon tiles above headings.
- Don't: use system-ui or -apple-system as primary display/body font.

## Motion & Interaction

- **Approach:** motion is state, never decoration: hover, press, focus and the pipeline's flow. Animate `transform` and `opacity` only.
- **Easing:** enter(ease-out) exit(ease-in) move(ease-in-out)
- **Duration:** micro(50-100ms) short(150-250ms) medium(250-400ms) long(400-700ms)
- **The one authored moment (planned):** dots flowing along pipeline connectors while a platform assembles. The styles exist (`.lb-connector`, `.status-dot`); the composer does not use them yet.
- **Hover:** nodes lift 1px (their border keeps its colour); buttons shift border and text to teal; primary buttons deepen.
- **Press:** buttons move down 1px.
- **Focus:** an instant 2px teal outline, 2px offset, on every focusable element; never transitioned.
- **Empty states:** centered headline + guidance + shortcut hint; never a bare "no data".
- **Keyboard:** Escape deselects and cancels a connection; Delete removes a selected link; the dots are buttons, so Tab reaches them and Enter connects; Enter on a block in the palette adds it.
- **Blueprint (composer):** a modal drawing every connection with the board's own blocks, dots and arrows (the same canvas view, read-only), in topological columns, each block level with what it connects to; an arrow that skips columns runs along a lane in each column it passes, never behind a block. Blocks that can be clicked next take a teal border and the arrows to them turn teal and dashed; picked blocks are marked in their own colour with a numbered teal badge, and the arrows between picks are solid ink. Picks may branch into a subtree (Import feeding both Annotate and Train). A pick comes in connected from every pick that feeds it; clicking an ink arrow drops it and clicking a teal one adds it. Clicking a pick again takes it back with whatever only it fed; the rest are disabled (gray fill). Sign-in is a block of its own that can be switched at any time.
- **Canvas (composer):** blocks stay where they are dropped and are dragged to move; nothing is rearranged for the person. Each block has an input dot on its left and an output dot on its right. Clicking an output dot starts a link (a dashed ink line follows the pointer); while connecting, inputs that would take it turn teal with a soft ring, those that would through an adapter get a dashed teal ring and "via <adapter>", and the rest fade. Sign-in is a block like the others, with no dots. The board takes a dashed teal outline while a block is dragged over it; on a touch screen a tap adds a block.
- **Adapters (composer):** blocks that only convert (`role: "adapter"`, such as Get full text and Get annotations) are drawn as shorter connector pieces (4rem tall, icon and name in a row, "adapter" beneath) with a dashed teal border on the ground colour, and listed apart under Adapters in the palette. A link that does not fit carries a hint ("X cannot feed Y directly") with a teal button that puts the right adapter in between, clear of the other blocks.
- **Block preview (composer):** a small teal outlined Preview button on a palette card opens a lightbox on a dimmed page: one to five screenshots of that block, arrows at the sides, dots below, a title of one to three words for each picture, with a sentence under it on what it shows. Screenshots show the light theme with invented data, 960px wide for a dialog and up to 1280px for a full page, at double density, as WebP. A block without screenshots has no button.
- **Respects prefers-reduced-motion:** all animation disabled; static indicators remain.

## Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-10-23 | Initial design system created | Created by /design-consultation based on product context + research + Claude subagent direction ("Living Paper Schematic") |
| 2026-11-17 | Hallmark polish: tokens moved to `layers/base/app/assets/tokens.css`; deeper coral fill and teal for AA contrast; field edge token; Cabinet Grotesk from Fontshare; labels in DM Sans sentence case; focus as an instant 2px teal outline; disabled shown by fill, ink and cursor | The audit found white on coral at 3.5:1, the display face never loading, and `--danger` resolving to nothing in light mode |
| 2026-11-17 | Removed contradictions: soft 8/12/16px corners (not 2px), DM Sans sentence-case labels (not mono), coral for primary action and chosen state as well as the pipeline, teal focus (not blue), real hover colours, Nuxt 4, content widths, connector and pulse marked as planned | The doc described an earlier "Living Paper Schematic" direction in places; it now describes what ships |
| 2026-11-30 | Modules take the platform's colours through themes in `layers/base/app/assets/themes/`; the workspace shell's styles sit in `@layer shell`, so a module's own styles always win over it. Annotate, Agreement metrics and Import documents get a real dark theme. The query builder and the case-law visualizer show as a light, rounded panel in dark mode | The shell's button rules were overriding modules (teal on teal). The two big modules hard-code a light palette throughout; restating it for dark mode would be dozens of overrides that break on every package update. The light panel is a deliberate exception until those packages support dark mode |
| 2026-12-01 | Composer blocks are dragged onto the board instead of added with buttons; anything may go anywhere, and only Export checks that the blocks join up (the list appears on the first try to export). An arrow is drawn only between blocks that join | Building is easier on a board that does not refuse each move; the missing arrow shows a bad join where it is, and the export list says why |
| 2026-12-01 | Build from blueprint: a graph of every connection, clicked as a path, replaces the board on OK. The workspace ring is gone: both kinds are one line, and Sign-in is an ordinary block | One picture of what can connect is the quickest way into a design; a ring drew a database platform as something different when it is the same blocks |
| 2026-12-04 | The composer is a free canvas: blocks stay where they are dropped and people draw the links by clicking dots, with hints on what can connect and a one-click fix through an adapter. Adapters are their own lighter pieces | Treat it like a game: more pieces and more freedom, with the board pointing at what would work instead of refusing what does not |
| 2026-12-04 | The blueprint picks subtrees, not only one path. Importing a CSV asks, in a small modal, which column holds the full text (preset: a column named `text`, else the one with the longest values) | A design is often one source feeding two uses; a CSV's text column cannot be guessed safely, and the wrong one would be annotated |
| 2026-12-04 | The blueprint no longer guesses which arrows to keep: a pick connects from every pick that feeds it, and arrows are clicked to drop or add. Agreement metrics and Explore documents hand nothing on | Dropping "shortcut" arrows turned a tree into one line; what the person sees connected is what they get |
| 2026-12-04 | Composer blocks look like bricks: each has its own border colour (11 `--block-N` tokens) and small studs whose places stand for the data type, hollow for what it takes and solid for what it makes. Chosen and pickable become rings outside the border | The composer is meant to feel like snapping pieces together; studs that line up show which pieces fit before any arrow is drawn. The colours stay off text and fills, so the two accents keep their meaning |
| 2026-12-04 | Arrows are ink, not coral; a chosen block is marked in its own colour (heavier border, faint wash, soft shadow) instead of a coral ring; the blueprint drops its teal ring for pickable blocks | With every block in its own colour, coral arrows were one more colour among many, and a coral ring around the chosen block was too loud |
| 2026-12-04 | The block list uses the board's own cards (studs on the sides), with Build from blueprint as a teal call to action and a search above it that does not scroll. Arrows can be dragged from dot to dot | One look for a block wherever it shows; the blueprint is the quickest way in, so it leads the panel; dragging an arrow is what people try first |
| 2026-12-08 | No database switch in the composer header. Without Sign-in the board shows a warning note (left border in `--warning`) that the export is a test platform; the platform shows a test-mode banner and an Acting as menu with Add a person. A search's results show as a Searches tab, each row with Visualize (or Run again when nothing after it shows results) | Every platform has a database, so the question was noise. A platform nobody signs in to is for trying out or a class demo, and both apps should say so where it is seen |
| 2026-12-09 | Platform tabs follow the work: Searches, Documents, Labels, Tasks, Training data, Models, Publications. Each action has one home: Get annotations only in Training data (showing only the sources the design links in), Train a model opens the wizard directly and ends on the model's page; a button that cannot work yet is greyed out with the reason | Opening an ML window showed a second model list with two more create buttons, and Get annotations appeared both in a task and in its own tab: three ways to do one thing |
| 2026-12-18 | Coral is gone and teal is the one accent; red is only for errors, required marks and deleting. The theme follows the device, with no switch | Coral buttons and tabs read as danger beside the teal modules. A switch duplicated a setting every device already has |
