// shared/schema.js
// The "DSL": a deck is plain data. Coordinates live in a fixed 1280x720 canvas
// (16:9), exactly like PowerPoint's absolute-positioning model. The compiler
// renders this; the validator checks it; the AI planner produces it.

export const CANVAS = { w: 1280, h: 720 };

export const LAYOUTS = ["title", "title-content", "two-column", "section", "blank"];

export const CHART_TYPES = ["bar", "line", "pie"];

// A minimal JSON-schema-ish description we hand to the LLM so it emits valid specs.
export const SPEC_CONTRACT = `
A deck is JSON: { "title": string, "slides": Slide[] }.
Slide = { "id": string, "layout": one of ${JSON.stringify(LAYOUTS)}, "elements": Element[] }.
Element is one of:
  { "type":"text", "role":"title"|"body", "content": string, "x":num,"y":num,"w":num,"h":num, "fontSize":num }
  { "type":"bullets", "items": string[], "x":num,"y":num,"w":num,"h":num, "fontSize":num }
  { "type":"chart", "chartType":"bar"|"line"|"pie", "title": string,
    "data": { "labels": string[], "values": number[] }, "x":num,"y":num,"w":num,"h":num }
  { "type":"image", "query": string, "x":num,"y":num,"w":num,"h":num }
Coordinates are in a ${CANVAS.w}x${CANVAS.h} canvas. Keep all elements inside it and non-overlapping.
A "title" or "title-content" or "section" slide must include exactly one text element with role "title".
Return ONLY the JSON object. No markdown, no prose.
`.trim();

let _id = 0;
export const uid = (prefix = "el") => `${prefix}_${Date.now().toString(36)}_${(_id++).toString(36)}`;

export function emptyDeck(title = "Untitled Deck") {
  return { title, slides: [] };
}

export function emptySlide(layout = "title-content") {
  return { id: uid("slide"), layout, elements: [] };
}
