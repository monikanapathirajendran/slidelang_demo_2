// shared/generator.js
// Deterministic fallback "planner". Used when no ANTHROPIC_API_KEY is set, so
// the app is always demoable. It deliberately introduces a couple of realistic
// layout flaws (overflow / out-of-bounds) so the validate+repair loop has
// something to catch on screen.

import { CANVAS, uid } from "./schema.js";

function titleSlide(title, subtitle) {
  return {
    id: uid("slide"), layout: "title",
    elements: [
      { id: uid(), type: "text", role: "title", content: title,
        x: 120, y: 240, w: 1040, h: 120, fontSize: 56 },
      { id: uid(), type: "text", role: "body", content: subtitle,
        x: 120, y: 380, w: 1040, h: 60, fontSize: 26 },
    ],
  };
}

function contentSlide(heading, bullets, flaw = false) {
  const els = [
    { id: uid(), type: "text", role: "title", content: heading,
      x: 80, y: 60, w: 1120, h: 90, fontSize: 40 },
    { id: uid(), type: "bullets", items: bullets,
      x: 80, y: 180, w: 1120, h: flaw ? 120 : 460, fontSize: 26 }, // flaw: too short -> overflow
  ];
  return { id: uid("slide"), layout: "title-content", elements: els };
}

function chartSlide(heading, labels, values, flaw = false) {
  return {
    id: uid("slide"), layout: "title-content",
    elements: [
      { id: uid(), type: "text", role: "title", content: heading,
        x: 80, y: 60, w: 1120, h: 90, fontSize: 40 },
      { id: uid(), type: "chart", chartType: "bar", title: "",
        data: { labels, values },
        x: flaw ? 900 : 240, y: 200, w: 800, h: 420 }, // flaw: pushed off the right edge
    ],
  };
}

export function fallbackDeck(prompt, sourceFile, outline) {
  const content = sourceFile && sourceFile.content && sourceFile.content.trim();
  if (content) return deckFromContent(prompt, content, sourceFile.name);

  const topic = (prompt || "Your Topic").trim();

  // Structure template chosen, no file: scaffold one slide per outline item.
  if (outline && outline.length) {
    const [first, ...rest] = outline;
    const slides = [titleSlide(topic, first && /title/i.test(first) ? "" : first)];
    for (const section of rest.length ? rest : outline) {
      slides.push(contentSlide(section, [
        `Add ${section.toLowerCase()} here`,
        "Replace with your content, or regenerate with a prompt/file",
      ]));
    }
    return { title: topic, slides };
  }

  return {
    title: topic,
    slides: [
      titleSlide(topic, "An AI-generated, structured, editable deck"),
      contentSlide("Why this matters", [
        "Prompt-to-static slides are brittle and hard to edit",
        "Structured deck specs compile into real, editable slides",
        "Layout issues are validated and repaired automatically",
        "Humans stay in control of every element",
      ]),
      contentSlide("The problem (note the overflow)", [
        "AI emits absolutely-positioned objects with hardcoded coordinates",
        "Text overflows its box, charts collide, edits break the layout",
        "This box was intentionally made too small to show the repair loop",
        "Run 'Validate' then 'Repair' to watch it get fixed",
        "Each fix is logged so a human can review what changed",
      ], true),
      chartSlide("A chart primitive (note the off-canvas bar chart)",
        ["Q1", "Q2", "Q3", "Q4"], [12, 19, 14, 23], true),
      { id: uid("slide"), layout: "section",
        elements: [{ id: uid(), type: "text", role: "title", content: "Thank you",
          x: 120, y: 300, w: 1040, h: 120, fontSize: 52 }] },
    ],
  };
}

// Deterministic content->deck parser used when no API key is set. Splits the
// file on markdown-style headings; lines under each heading become bullets.
// This makes the "generate from a content file" feature demoable without a key.
function deckFromContent(prompt, content, fileName) {
  content = normalizeBlob(content);
  const lines = content.split(/\r?\n/);
  const sections = [];
  let cur = null;
  const pushLine = (text) => {
    const t = text.trim();
    if (!t) return;
    if (!cur) cur = { heading: null, bullets: [] };
    cur.bullets.push(t.replace(/^[-*+•]\s+/, "").replace(/^#+\s*/, ""));
  };
  for (const raw of lines) {
    const h = raw.match(/^(#{1,3})\s+(.*)$/); // markdown heading
    // ALL-CAPS section header heuristic (e.g. "TECHNICAL SKILLS"): short, mostly
    // uppercase letters, no sentence punctuation — common in resumes & briefs.
    const line = raw.trim();
    const isCapsHeader =
      line.length > 0 && line.length <= 45 &&
      /[A-Z]/.test(line) && line === line.toUpperCase() &&
      !/[.:;]$/.test(line) && (line.match(/[a-zA-Z]/g) || []).length >= 3;
    if (h) {
      if (cur) sections.push(cur);
      cur = { heading: h[2].trim(), bullets: [] };
    } else if (isCapsHeader) {
      if (cur) sections.push(cur);
      cur = { heading: line.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w/g, (c) => c.toLowerCase()), bullets: [] };
    } else {
      pushLine(raw);
    }
  }
  if (cur) sections.push(cur);

  // If there were no headings at all, chunk paragraphs into slides of ~5 bullets.
  let usable = sections.filter((s) => s.heading || s.bullets.length);
  if (!usable.length || (usable.length === 1 && !usable[0].heading)) {
    const all = (usable[0]?.bullets || content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
    usable = [];
    for (let i = 0; i < all.length; i += 5)
      usable.push({ heading: i === 0 ? null : "Continued", bullets: all.slice(i, i + 5) });
  }

  const rawTitle = (usable[0]?.heading) ||
    (usable[0] && !usable[0].heading && usable[0].bullets[0]) ||
    (fileName ? fileName.replace(/\.[^.]+$/, "") : (prompt || "Generated deck"));
  const deckTitle = rawTitle.length > 70 ? rawTitle.slice(0, 67).trim() + "…" : rawTitle;

  const slides = [titleSlide(deckTitle, prompt ? prompt.trim() : "Generated from " + (fileName || "your content"))];
  const body = usable[0]?.heading ? usable.slice(1) : usable;
  for (const sec of body.slice(0, 9)) {
    if (!sec.bullets.length) continue;
    slides.push(contentSlide(sec.heading || deckTitle, sec.bullets.slice(0, 6)));
  }
  if (slides.length === 1)
    slides.push(contentSlide(deckTitle, (usable[0]?.bullets || ["(no extractable content)"]).slice(0, 6)));
  return { title: deckTitle, slides };
}

// Deterministic revision used when no API key is set. Handles a few common
// natural-language edits; anything else is reported as unsupported (no silent no-op).
export function fallbackRevise(deck, instruction) {
  const out = JSON.parse(JSON.stringify(deck));
  const s = (instruction || "").toLowerCase();

  let m;
  if ((m = s.match(/\badd\b.*?\bslide\b(?:.*?\b(?:about|titled|on|for|covering)\b\s+(.+))?/))) {
    const topic = (m[1] || "New slide").replace(/[."]+$/, "").trim();
    out.slides.push(contentSlide(topic.replace(/\b\w/g, (c) => c.toUpperCase()),
      [`Add ${topic} here`, "Double-click to edit"]));
    return { deck: out, note: `added a slide "${topic}"` };
  }
  if (/\b(delete|remove)\b.*\blast\b.*\bslide\b/.test(s)) {
    if (out.slides.length > 1) { out.slides.pop(); return { deck: out, note: "removed the last slide" }; }
    return { deck: out, note: "only one slide left — not removed" };
  }
  const targetsTitle = /\b(titles?|fonts?|text|headings?)\b/.test(s);
  const bigger = /\b(bigger|larger|increase|grow|huge)\b/.test(s);
  const smaller = /\b(smaller|decrease|reduce|shrink|tinier|tiny)\b/.test(s);
  if (targetsTitle && bigger) { bumpTitles(out, +6); return { deck: out, note: "increased title sizes" }; }
  if (targetsTitle && smaller) { bumpTitles(out, -6); return { deck: out, note: "reduced title sizes" }; }
  if ((m = s.match(/\btheme\b.*\b(editorial|corporate|midnight|minimal)\b/))) {
    out.theme = m[1]; return { deck: out, note: `switched theme to ${m[1]}` };
  }
  return { deck: out, note: "couldn't apply that without an API key — try 'add a slide about X', 'remove last slide', 'make titles bigger', or set ANTHROPIC_API_KEY for free-form edits" };
}

function bumpTitles(deck, delta) {
  for (const sl of deck.slides)
    for (const e of sl.elements)
      if (e.type === "text" && e.role === "title")
        e.fontSize = Math.max(16, Math.min(96, (e.fontSize || 40) + delta));
}

// Some PDF extractors return text as one long run with no line breaks. If so,
// re-introduce structure: put bullets on their own lines and break before common
// section headers. No-op when the text already has line structure.
function normalizeBlob(text) {
  if ((text.match(/\n/g) || []).length > 5) return text;
  let t = text.replace(/\s*•\s*/g, "\n• ");
  const heads = ["PROFESSIONAL SUMMARY", "TECHNICAL SKILLS", "PROFESSIONAL EXPERIENCE",
    "WORK EXPERIENCE", "EXPERIENCE", "EDUCATION", "SKILLS", "SUMMARY", "PROJECTS",
    "CERTIFICATIONS", "ACHIEVEMENTS", "HIGHLIGHTS"];
  for (const h of heads) t = t.replace(new RegExp("\\s+" + h + "\\s+", "g"), "\n" + h + "\n");
  return t;
}
