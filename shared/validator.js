// shared/validator.js
// THE DEPTH AREA. Detects the failure modes that make AI-generated slides
// "static, brittle, hard to edit", then repairs them deterministically.
//
// validate(deck)  -> { issues: Issue[] }   (read-only, for display)
// repair(deck)    -> { deck, fixes: Fix[] } (returns a NEW, corrected deck)
//
// Issue/Fix = { slideId, elementId?, type, message }

import { CANVAS } from "./schema.js";

const MIN_FONT = 12;
const PAD = 8; // overlap tolerance in px

// --- geometry helpers -------------------------------------------------------
const box = (e) => ({ x: e.x, y: e.y, w: e.w, h: e.h });
function intersects(a, b) {
  return !(
    a.x + a.w <= b.x + PAD ||
    b.x + b.w <= a.x + PAD ||
    a.y + a.h <= b.y + PAD ||
    b.y + b.h <= a.y + PAD
  );
}

// crude but stable text-fit estimate: avg glyph ~0.52*fontSize wide, line ~1.3*fontSize tall
function estimateTextHeight(text, w, fontSize) {
  const charsPerLine = Math.max(1, Math.floor(w / (fontSize * 0.52)));
  const lines = text
    .split("\n")
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
  return lines * fontSize * 1.3;
}

function elementText(e) {
  if (e.type === "text") return e.content || "";
  if (e.type === "bullets") return (e.items || []).map((i) => "• " + i).join("\n");
  if (e.type === "chart") return e.title || "";
  return "";
}

function requiresTitle(layout) {
  return layout === "title" || layout === "title-content" || layout === "section";
}

// --- validation -------------------------------------------------------------
export function validate(deck) {
  const issues = [];
  for (const slide of deck.slides) {
    const els = slide.elements || [];

    // missing/empty required title
    if (requiresTitle(slide.layout)) {
      const title = els.find((e) => e.type === "text" && e.role === "title");
      if (!title || !title.content || !title.content.trim()) {
        issues.push({ slideId: slide.id, type: "missing-title",
          message: `Layout "${slide.layout}" requires a non-empty title.` });
      }
    }

    for (const e of els) {
      // out of bounds
      if (e.x < 0 || e.y < 0 || e.x + e.w > CANVAS.w || e.y + e.h > CANVAS.h) {
        issues.push({ slideId: slide.id, elementId: e.id, type: "out-of-bounds",
          message: "Element extends outside the slide canvas." });
      }
      // text overflow
      if (e.type === "text" || e.type === "bullets") {
        const needed = estimateTextHeight(elementText(e), e.w, e.fontSize || 24);
        if (needed > e.h + 2) {
          issues.push({ slideId: slide.id, elementId: e.id, type: "text-overflow",
            message: "Text is taller than its box and will clip." });
        }
      }
      // empty chart
      if (e.type === "chart") {
        const d = e.data || {};
        if (!d.values || d.values.length === 0 || !d.labels || d.labels.length !== d.values.length) {
          issues.push({ slideId: slide.id, elementId: e.id, type: "bad-chart-data",
            message: "Chart has missing or mismatched labels/values." });
        }
      }
    }

    // overlaps (pairwise)
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        if (intersects(box(els[i]), box(els[j]))) {
          issues.push({ slideId: slide.id, elementId: els[j].id, type: "overlap",
            message: `Overlaps "${els[i].id}".` });
        }
      }
    }
  }
  return { issues };
}

// --- repair -----------------------------------------------------------------
// Returns a NEW deck (does not mutate input) plus a log of what changed.
export function repair(deck) {
  const fixes = [];
  const out = JSON.parse(JSON.stringify(deck));

  for (const slide of out.slides) {
    const els = slide.elements || (slide.elements = []);

    // 1. inject a placeholder title where required
    if (requiresTitle(slide.layout)) {
      let title = els.find((e) => e.type === "text" && e.role === "title");
      if (!title) {
        title = { id: `title_${slide.id}`, type: "text", role: "title",
          content: "Untitled", x: 80, y: 60, w: 1120, h: 90, fontSize: 44 };
        els.unshift(title);
        fixes.push({ slideId: slide.id, elementId: title.id, type: "missing-title",
          message: "Inserted placeholder title." });
      } else if (!title.content || !title.content.trim()) {
        title.content = "Untitled";
        fixes.push({ slideId: slide.id, elementId: title.id, type: "missing-title",
          message: "Filled empty title with placeholder." });
      }
    }

    for (const e of els) {
      // 2. clamp into bounds (resize if larger than canvas, then move inside)
      e.w = Math.min(e.w, CANVAS.w - 2 * 16);
      e.h = Math.min(e.h, CANVAS.h - 2 * 16);
      const nx = Math.max(0, Math.min(e.x, CANVAS.w - e.w));
      const ny = Math.max(0, Math.min(e.y, CANVAS.h - e.h));
      if (nx !== e.x || ny !== e.y) {
        e.x = nx; e.y = ny;
        fixes.push({ slideId: slide.id, elementId: e.id, type: "out-of-bounds",
          message: "Moved element back inside the canvas." });
      }

      // 3. shrink font until text fits (down to MIN_FONT)
      if (e.type === "text" || e.type === "bullets") {
        let fs = e.fontSize || 24;
        const txt = elementText(e);
        while (fs > MIN_FONT && estimateTextHeight(txt, e.w, fs) > e.h) fs -= 1;
        if (fs !== (e.fontSize || 24)) {
          e.fontSize = fs;
          fixes.push({ slideId: slide.id, elementId: e.id, type: "text-overflow",
            message: `Reduced font size to ${fs}px to fit.` });
        }
      }

      // 4. drop obviously broken chart data so the compiler can render a stub
      if (e.type === "chart") {
        const d = e.data || {};
        if (!d.values || !d.labels || d.labels.length !== d.values.length) {
          e.data = { labels: ["A", "B", "C"], values: [3, 5, 2] };
          fixes.push({ slideId: slide.id, elementId: e.id, type: "bad-chart-data",
            message: "Replaced invalid chart data with a safe placeholder." });
        }
      }
    }

    // 5. nudge overlapping elements downward until clear (bounded passes)
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let i = 0; i < els.length; i++) {
        for (let j = i + 1; j < els.length; j++) {
          if (intersects(box(els[i]), box(els[j]))) {
            const push = els[i].y + els[i].h + 12;
            const ny = Math.min(push, CANVAS.h - els[j].h);
            if (ny !== els[j].y) {
              els[j].y = ny;
              moved = true;
              fixes.push({ slideId: slide.id, elementId: els[j].id, type: "overlap",
                message: "Repositioned to remove overlap." });
            }
          }
        }
      }
      if (!moved) break;
    }
  }
  return { deck: out, fixes };
}
