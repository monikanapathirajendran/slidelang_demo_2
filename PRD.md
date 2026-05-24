# Slidelang — Product Requirements Document

**One line:** A deck-as-code authoring platform where humans and AI agents produce a structured deck *spec* that compiles into editable, reviewable, presentable slides — instead of brittle prompt-to-static output.

**Status:** MVP built and running (prompt/file → spec → compiler → editable slides → validate/repair → revise → export). This PRD is a show-your-work document, not a finished spec.

---

## 1. Target user and workflow

**Primary user — the recurring deck creator.** Someone who builds the *same shape* of deck over and over: a founder doing the weekly investor update, a PM writing the quarterly review, an analyst producing a monthly metrics readout. They are not designers. They want correct, on-brand, editable slides fast — and they already paste prompts into an LLM and get disappointed.

**The job to be done:** "Turn what I know into a deck I can trust and still edit, without doing layout by hand."

**Workflow today (broken):** prompt an LLM → get static slides or an image → discover text overflows, charts collide, nothing is editable → fall back to PowerPoint and rebuild manually. The AI saved nothing.

**Workflow with Slidelang:** describe the deck (or upload a brief / PDF) → the planner emits a structured deck spec → the compiler renders editable slides → the validator flags layout problems and one click repairs them → edit inline or revise by prompt → publish or export to `.pptx` / `.json`.

---

## 2. Why structured authoring beats prompt-to-static slides

Prompt-to-static output fails because slides are an **absolute-positioning** medium: every object lives at fixed coordinates. An LLM emitting coordinates directly produces output that *looks* right and is wrong — overflow, collisions, off-canvas elements — and the moment you edit one thing, the rest breaks. There is no underlying model to reflow against.

Structured authoring separates **intent** (a semantic spec: "a title, four bullets, a bar chart of Q1–Q4") from **rendering** (the compiler that places it). That separation buys editability (edit the spec, the deck stays coherent), verifiability (a program can check a spec; a flat image cannot), and reusability (the same spec recompiles to web, `.pptx`, or print). It takes the robustness of a structured document and compiles it into visual slides.

---

## 3. How Slidelang differs from existing tools

Slidelang is **not** a better slide editor, and it does not try to be. Google Slides and PowerPoint are mature direct-manipulation canvases: you place objects by hand and the document *is* the pixels. They win decisively on editor polish — multiplayer, comments, version history, template galleries, image handling, animations, presenter mode. Slidelang does not compete on that axis and would lose if it tried.

Slidelang occupies a different category: the **generation-and-verification layer upstream of wherever the deck ends up.** The deck is a structured spec, not a canvas, and that yields three things incumbents structurally cannot offer:

- **Machine-verifiable layout.** Because the deck is data, a program inspects it for overflow, collisions, off-canvas elements, and missing titles, then repairs them and logs every change. A canvas tool has no model of "correct" — it can only let you eyeball it.
- **AI-native at the format level.** Humans and AI agents edit the *same* spec the compiler and validator understand, and every AI edit is re-validated before the user sees it. Incumbents bolt AI onto a human canvas; the brittle slides their AI features emit are precisely the problem Slidelang exists to fix.
- **Diffable, reproducible decks.** A spec can be templated, version-controlled, diffed, and regenerated against fresh data. Pixels cannot. This is what turns a recurring deck into something you *re-run*, not rebuild.

Crucially, Slidelang **exports to** PowerPoint (and could export to Slides), so it complements rather than replaces the tools people already present in. The competition is not "which editor," it is "how does a trustworthy deck get created in the first place." One line: *Google Slides is a canvas you manipulate; Slidelang is a deck-as-code spec that humans and AI co-author, with verification a canvas cannot have.*

---

## 4. What makes the generated deck trustworthy and editable

Trust is not "the AI got it right." Trust is **"the system caught and fixed what the AI got wrong, and showed me."** A validator inspects every spec for the failure modes that make AI slides untrustworthy (overflow, out-of-bounds, overlap, missing titles, bad chart data); a repair pass fixes them deterministically and **logs each change** for human review; every element is directly editable (double-click) and repositionable; and a deterministic fallback runs when the model is unavailable, so the product is never hostage to a single API call. This mirrors how a good engineer treats AI output: accept the speed, verify before shipping.

---

## 5. The wedge and the expansion

**Wedge (now):** recurring business and technical decks — investor updates, QBRs, metrics readouts. Narrow, painful, repeated weekly, and the population most failed by prompt-to-static tools. The spec model shines because the *shape* repeats, so a recurring deck becomes a saved template that re-runs against fresh data.

**Expansion path:** templates & brand over the spec → team-consistent decks; data-bound decks → spec elements bound to live sources so a deck regenerates on a schedule; an agent/CLI/plugin surface → other agents target the deck spec as an output format; collaboration & review → comment, approve, and diff specs in a way pixels don't allow. The platform thesis: **the deck spec becomes the interchange format for machine-and-human deck authoring.**

---

## 6. MVP scope vs. out of scope

**In (built):** prompt/brief/PDF intake; AI planner with deterministic fallback; deck-spec DSL; browser compiler with text, bullets, chart, image primitives; double-click inline editing, drag-to-move, per-element font/color/size; structure templates and visual themes; prompt-driven revision; validate/repair loop with change log; undo/redo; export to `.json` and `.pptx`.

**Out (next):** real font-metric measurement (MVP estimates); image *generation* (placeholders today); math primitive rendering; persistence, auth, multiplayer; brand/template management; live data binding. Deferred deliberately so the depth area — the trust loop — was built well rather than broadly.

## 7. How we'll measure it

Time-to-first-trustworthy-deck (prompt → zero validation issues); edits-per-deck before satisfaction; repeat use of saved templates; share of decks exported vs. abandoned. The headline metric is **issues remaining after repair → 0**, because that is the product promise made measurable.
