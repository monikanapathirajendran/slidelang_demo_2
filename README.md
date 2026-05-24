# Slidelang MVP

Prompt → **structured deck spec** → **compiler** → **editable slides**, with a
**validate / repair loop** that catches the layout breakage AI-generated slides
usually ship with.

This is intentionally *not* a thin wrapper around an LLM. The model only produces
a structured spec; a real compiler renders it, a validator inspects it, and a
deterministic repair pass fixes it. The app runs with **or without** an API key.

---

## Run it locally

Requires **Node 18.17+** (tested on Node 22).

```bash
# 1. install
npm install

# 2. (optional) enable the Claude planner
cp .env.example .env
#    then put your key in .env:  ANTHROPIC_API_KEY=sk-ant-...
#    no key? skip this — a deterministic fallback generator is used instead.

# 3. run
npm start

# 4. open
#    http://localhost:3000
```

Type a prompt → **Generate deck** → click **Validate** then **Repair** to watch
the layout issues get fixed. Edit any text inline; drag elements to move them.
Export the spec as `.json` or a real `.pptx`.

---

## Architecture

```
prompt
  │
  ▼
/api/generate ──► Claude planner ──(JSON spec)──┐   (falls back to a
  (server.js)     shared/schema.js SPEC_CONTRACT │    deterministic generator
                                                 │    if no API key)
                                                 ▼
                                          deck spec (JSON DSL)
                                                 │
              ┌──────────────────────────────────┼───────────────────────┐
              ▼                                   ▼                        ▼
   shared/validator.js                  public/compiler.js          export .pptx
   validate() → issues                  spec → scaled DOM           (pptxgenjs)
   repair()   → fixed deck + log        editable + draggable
```

The deck spec is a small DSL over a fixed **1280×720** canvas — the same
absolute-positioning model PowerPoint uses, which is exactly why naive AI output
breaks. `shared/` modules are plain ES modules imported by **both** the Node
server and the browser, so validation logic is identical on both sides.

### Depth area: layout validation + repair (`shared/validator.js`)

`validate()` detects: out-of-bounds elements, element overlap, text overflow
(estimated against box size), missing required titles, and malformed chart data.
`repair()` returns a corrected deck plus a log of every change: clamps elements
into the canvas, shrinks fonts until text fits, nudges overlaps apart, injects
placeholder titles, and replaces broken chart data. Every fix is surfaced to the
user for review — humans stay in control.

---

## Build note (challenge labels)

**What I personally built:** the deck-spec DSL/schema, the validate+repair
pipeline (the depth area), the browser compiler (DOM layout + inline SVG
charts), the editor interactions (inline edit + drag), the Express API, and the
prompt→spec planning prompt/contract.

**What I reused:** Express (server), pptxgenjs (PPTX export, via CDN), Google
Fonts, and the Anthropic Messages API for planning.

**What broke / how I debugged it:** initial AI specs frequently overflowed boxes
and ran off-canvas — which is the whole problem this product targets. Rather than
prompt-engineer it away, I added the validator to *measure* it and the repair
pass to *fix* it deterministically, then re-validate to confirm zero remaining
issues. The fallback generator deliberately seeds an overflow and an off-canvas
chart so the repair loop is demoable without a key.

**Known limits (MVP):** text-fit is an estimate, not a real text-measurement
pass; repair nudges overlaps downward only; image elements are placeholders
(no generation yet); no persistence/auth.
