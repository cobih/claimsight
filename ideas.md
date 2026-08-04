# ClaimSight — Design Brief

The PRD (ClaimSight v1.0, Cobih Obih) and the accompanying build brief are the ground truth. The brief is explicit: this is an **internal enterprise application** in the register of the Stripe Dashboard, Linear, Retool and GitHub — not a Dribbble artefact. That constraint narrows the design space deliberately, so the three candidate directions below are all enterprise-native; they differ in which enterprise tradition they draw from.

## Candidate directions

**1. Loss Adjuster's Ledger** — Draws from the printed insurance loss-adjustment report: fine hairline rules, tabular figures, a single ink-teal accent inherited from the PRD document itself, and typography that treats numbers as the primary content. Emotional intent: institutional credibility, the sense that a figure on this screen could be defended to a regulator. Probability: 0.07

**2. Console Grey** — A dense, monochrome operator console in the tradition of trading terminals and observability tooling: neutral greys, monospace metrics, high row density, colour reserved exclusively for state. Emotional intent: speed and control. Probability: 0.04

**3. Clinical Card** — Soft-shadowed cards on a warm off-white ground, generous padding, muted sage and clay palette, closer to modern healthtech admin tooling. Emotional intent: calm and considered. Probability: 0.02

## Chosen direction: Loss Adjuster's Ledger

Chosen because it is the only direction that inherits its identity from the PRD itself. The PRD's own visual language — teal section headings, a dark-teal routing-policy banner, thin-ruled tables, and the three tinted routing outcome cards in green, amber and red — is already a design system. Reusing it makes the prototype read as the direct product embodiment of the document rather than a separate artefact, which is exactly what the brief asks for.

**Design movement.** Swiss/International typographic tradition applied to financial-document design. The reference points are the printed loss-adjustment report and the audited statement, rendered at screen density: rules instead of shadows, alignment instead of ornament, colour as data rather than decoration.

**Core principles.**

1. *Evidence over verdict.* Every number on screen is accompanied by its basis. Confidence values are interrogable, not decorative; cost lines state their source. This is a product principle from the PRD promoted to a visual rule — nothing important appears without provenance attached.
2. *Rules, not shadows.* Structure is expressed with 1px hairlines in a warm grey and with alignment. Shadows appear only on genuinely floating layers (popovers, dialogs, command palette) and never on in-flow content. No card ever "lifts".
3. *Colour is state, never style.* The palette is near-monochrome. Teal marks the system's own voice (headings, AI-authored regions). Green, amber and red are load-bearing: they encode routing outcome and confidence band and appear nowhere else.
4. *Density is respect.* The primary user reviews claims all day. Tables are tight (36–40px rows), type is small but well-leaded, and no screen requires scrolling to reach the decision.

**Colour philosophy.** A warm paper ground (`#fbfaf8`) rather than pure white, so the hairlines and the white content surfaces both read cleanly and the screen is comfortable over a long shift. Ink is a warm near-black, never `#000`. The signature colour is **ledger teal `#0f6b6b`**, lifted directly from the PRD's own headings and routing-policy banner — an unusual choice for insurance software, which defaults to corporate blue, and therefore ownable. Semantic colours are muted and desaturated so that a red row reads as a flag rather than an alarm: green `#1f7a4d`, amber `#9a6b0f`, red `#a83232`, each with a very light tinted background for row highlighting.

**Layout paradigm.** A fixed left rail (icon + label navigation, ~232px) with a dense content region — no centred marketing layouts anywhere. The assessment workspace, which is the primary screen, is a deliberately asymmetric three-column composition: evidence (images) on the left, assessment and estimate in the wide centre column, and a persistent assessment-trail rail on the right. Column proportions are uneven by design (roughly 32/44/24) because the three regions have genuinely different information weight. Headers are sticky; the decision bar in the workspace is pinned so the four actions are always reachable.

**Signature elements.**

1. *The provenance chip.* A small hairline-bordered chip that states where a value came from — `AI-ASSISTED` in teal, `REPAIR COST DATABASE` in neutral grey. It appears above every assessment table and every cost table. It is the visual thesis of the product: classification and arithmetic are different kinds of claim on the truth, and the interface never lets them blur.
2. *The interrogable confidence figure.* Confidence renders as a tabular monospace percentage with a 3px band-coloured left edge. Hovering it opens a popover decomposing the score into its inputs (image quality, classification consistency, similar historical claims, missing evidence) and stating the routing consequence. Confidence is never a bare number.
3. *The routing verdict band.* A full-width band, tinted to the outcome colour with a 3px left border, that states the outcome, the rule that produced it, and — when a blocking condition fired — the fact that confidence was overridden. Reused identically on the dashboard, the workspace and the pipeline view.

**Interaction philosophy.** The interface should reward familiarity. Everything reachable by mouse is reachable by keyboard: `⌘K` command palette, `A` approve, `E` edit, `R` request photos, `S` escalate, `?` shortcut reference. Destructive or consequential actions (approve, escalate) require a confirmation step that restates what will happen, because the PRD's central claim is that the human authorises. Hover is used for explanation, never for revealing essential content.

**Animation.** Restrained and functional. Popovers and dropdowns 150–180ms ease-out from their trigger origin; dialogs 200ms; row and chip state changes 120ms. The one place motion is expressive is the assessment pipeline: when an assessment runs, the six stages resolve in sequence with a 320ms stagger and skeleton rows in the tables, because the PRD's "time to first estimate" metric makes the pipeline itself a product concept worth showing. Upload progress animates per file. Everything gated behind `prefers-reduced-motion`.

**Typography system.** Display and headings in **Instrument Sans** — a grotesque with slightly narrow proportions that reads as institutional rather than startup. Body and UI in **Inter Tight** at 13–14px for density. All figures — currency, confidence, thresholds, timestamps, claim references — in **JetBrains Mono** with tabular figures, so columns of numbers align exactly and read as data. Section labels are 11px, uppercase, letterspaced 0.08em, in ledger teal. No font weight below 400 and no weight above 600.

**Brand essence.** ClaimSight is the assessment layer that lets a claims agent verify an AI damage estimate in seconds instead of rebuilding it — built for claims agents and senior adjusters at a motor insurer, and different because it separates what the model classifies from what the pricing database calculates, and shows both. Personality: rigorous, plain-spoken, accountable.

**Brand voice.** Declarative and unhedged, in the register of an adjuster's file note. Never markets to the user. Example lines: *"Routed to senior adjuster — structural indicator present. Confidence does not override this."* and *"Two required views are missing. Request them before an estimate is produced."*

**Wordmark & logo.** The mark is an aperture — four hairline corner brackets forming a viewfinder around a solid teal square, reading simultaneously as an inspection frame and a damaged panel. The wordmark sets "CLAIM" in regular and "SIGHT" in semibold, letterspaced, with no gap, so the join is visible without a colour change.

**Signature brand colour.** Ledger teal `#0f6b6b`.

## Style Decisions

- Serif is banned entirely; this is a working tool, not a report cover.
- No element has a radius above 4px. Buttons, inputs, chips and cards all sit at 2–4px. Nothing is a pill except confidence badges, which are rectangular anyway.
- Every table has a hairline header row on `#f4f2ee`, uppercase 11px labels, and hairline row separators. No zebra striping.
- Currency always renders as `£1,234.00` with tabular figures, right-aligned in tables.
- Confidence always renders as an integer percentage with a band-coloured left edge and a hover popover. A bare percentage is a bug.
- The words "AI" and "generated" never appear next to a cost figure.
