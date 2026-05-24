// shared/templates.js
// Structural templates: named outlines that shape WHICH slides get generated.
// Used two ways:
//   - planner: the outline is injected into the prompt as the deck's structure
//   - fallback (no key, no file): one section slide is created per outline item
// An outline never forces content — it's a skeleton the content fills.

export const STRUCTURES = {
  freeform: { name: "Freeform", outline: null },
  pitch: {
    name: "Pitch deck",
    outline: ["Title", "Problem", "Solution", "Product", "Market", "Traction", "Business model", "Team", "The ask"],
  },
  investor_update: {
    name: "Investor update",
    outline: ["Title", "Highlights", "Key metrics", "Product progress", "Challenges", "Asks & next steps"],
  },
  qbr: {
    name: "Quarterly review",
    outline: ["Title", "Results vs goals", "Wins", "Misses", "Risks", "Plan for next quarter"],
  },
  candidate: {
    name: "Candidate / resume",
    outline: ["Title", "Summary", "Core skills", "Experience highlights", "Selected impact", "Education"],
  },
};

export const DEFAULT_STRUCTURE = "freeform";
export const outlineFor = (key) => (STRUCTURES[key] || STRUCTURES[DEFAULT_STRUCTURE]).outline;
