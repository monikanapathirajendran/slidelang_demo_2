// shared/themes.js
// Visual themes applied at COMPILE time (and carried into .pptx export).
// A theme never changes the deck spec's content — only how it renders — so you
// can switch themes on an existing deck without regenerating.

export const THEMES = {
  editorial: {
    name: "Editorial",
    bg: "#ffffff", ink: "#2c2820", titleColor: "#17140f", accent: "#e0492c",
    titleFont: "'Instrument Serif', Georgia, serif",
    bodyFont: "'IBM Plex Sans', system-ui, sans-serif",
    chart: ["#e0492c", "#2b4a6f", "#d39a2d", "#4f7a4c", "#8a4f8c", "#3a8a8f"],
  },
  corporate: {
    name: "Corporate",
    bg: "#ffffff", ink: "#1c2b3a", titleColor: "#0f2540", accent: "#1f6feb",
    titleFont: "'IBM Plex Sans', system-ui, sans-serif",
    bodyFont: "'IBM Plex Sans', system-ui, sans-serif",
    chart: ["#1f6feb", "#0f2540", "#3aa0a0", "#e0a32e", "#7a4fd8", "#d8553a"],
  },
  midnight: {
    name: "Midnight",
    bg: "#16181d", ink: "#e6e8ee", titleColor: "#ffffff", accent: "#f5b342",
    titleFont: "'Instrument Serif', Georgia, serif",
    bodyFont: "'IBM Plex Sans', system-ui, sans-serif",
    chart: ["#f5b342", "#5dcaa5", "#6aa6f0", "#ee93b1", "#b39ae0", "#e0846a"],
  },
  minimal: {
    name: "Minimal",
    bg: "#fafaf8", ink: "#1a1a1a", titleColor: "#000000", accent: "#1a1a1a",
    titleFont: "'IBM Plex Mono', ui-monospace, monospace",
    bodyFont: "'IBM Plex Sans', system-ui, sans-serif",
    chart: ["#1a1a1a", "#6b6b6b", "#9a9a9a", "#c2c2c2", "#444444", "#808080"],
  },
};

export const DEFAULT_THEME = "editorial";
export const themeOrDefault = (key) => THEMES[key] || THEMES[DEFAULT_THEME];

// Per-element font overrides (keys used by the inspector; values are CSS stacks).
export const FONTS = {
  sans: "'IBM Plex Sans', system-ui, sans-serif",
  serif: "'Instrument Serif', Georgia, serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
  fraunces: "'Fraunces', Georgia, serif",
  grotesk: "'Space Grotesk', system-ui, sans-serif",
};
