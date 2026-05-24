// public/compiler.js
// Compiles one slide spec into DOM on a scaled stage. Mirrors the PowerPoint
// absolute-positioning model: every element is placed by x/y/w/h in 1280x720.

import { CANVAS } from "/shared/schema.js";
import { themeOrDefault, FONTS } from "/shared/themes.js";

function svgChart(el) {
  const { chartType, data } = el;
  const w = el.w, h = el.h;
  const labels = data?.labels || [];
  const values = data?.values || [];
  const max = Math.max(1, ...values);
  const pad = 28;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");

  if (chartType === "pie") {
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - pad;
    let a0 = -Math.PI / 2;
    values.forEach((v, i) => {
      const a1 = a0 + (v / total) * Math.PI * 2;
      const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", `M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} Z`);
      p.setAttribute("fill", `var(--c${i % 6})`);
      svg.appendChild(p);
      a0 = a1;
    });
    return svg;
  }

  const plotW = w - pad * 2, plotH = h - pad * 2;
  if (chartType === "line") {
    const step = values.length > 1 ? plotW / (values.length - 1) : plotW;
    const pts = values.map((v, i) => `${pad + i * step},${pad + plotH - (v / max) * plotH}`).join(" ");
    const pl = document.createElementNS(ns, "polyline");
    pl.setAttribute("points", pts);
    pl.setAttribute("fill", "none");
    pl.setAttribute("stroke", "var(--c0)");
    pl.setAttribute("stroke-width", "3");
    svg.appendChild(pl);
  } else {
    // bar (default)
    const n = values.length || 1;
    const bw = (plotW / n) * 0.62;
    const gap = (plotW / n) * 0.38;
    values.forEach((v, i) => {
      const bh = (v / max) * plotH;
      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", pad + i * (bw + gap) + gap / 2);
      rect.setAttribute("y", pad + plotH - bh);
      rect.setAttribute("width", bw);
      rect.setAttribute("height", bh);
      rect.setAttribute("rx", "3");
      rect.setAttribute("fill", `var(--c${i % 6})`);
      svg.appendChild(rect);
    });
  }
  // baseline
  const ax = document.createElementNS(ns, "line");
  ax.setAttribute("x1", pad); ax.setAttribute("y1", pad + plotH);
  ax.setAttribute("x2", pad + plotW); ax.setAttribute("y2", pad + plotH);
  ax.setAttribute("stroke", "var(--hair)"); ax.setAttribute("stroke-width", "1");
  svg.appendChild(ax);
  // labels
  labels.forEach((lab, i) => {
    const t = document.createElementNS(ns, "text");
    const n = labels.length || 1;
    t.setAttribute("x", pad + (i + 0.5) * (plotW / n));
    t.setAttribute("y", h - 6);
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("font-size", "13");
    t.setAttribute("fill", "var(--muted)");
    t.textContent = lab;
    svg.appendChild(t);
  });
  return svg;
}

// Render one element node. `onEdit(el)` is called after inline edits.
function renderElement(el, scale, onEdit, onSelect, theme) {
  const node = document.createElement("div");
  node.className = "el el-" + el.type;
  node.dataset.id = el.id;
  node.style.left = el.x * scale + "px";
  node.style.top = el.y * scale + "px";
  node.style.width = el.w * scale + "px";
  node.style.height = el.h * scale + "px";

  // Enter text-edit mode: make editable, focus, place caret. Exits on blur.
  function enterEdit(commit) {
    node.contentEditable = "true";
    node.classList.add("editing");
    node.focus();
    const onBlur = () => {
      node.contentEditable = "false";
      node.classList.remove("editing");
      node.removeEventListener("blur", onBlur);
      commit();
      onEdit(el);
    };
    node.addEventListener("blur", onBlur);
  }

  if (el.type === "text") {
    node.classList.add(el.role === "title" ? "role-title" : "role-body");
    node.style.fontSize = (el.fontSize || 24) * scale + "px";
    node.style.fontFamily = (el.font && FONTS[el.font]) || (el.role === "title" ? theme.titleFont : theme.bodyFont);
    node.style.color = el.color || (el.role === "title" ? theme.titleColor : theme.ink);
    node.contentEditable = "false";
    node.spellcheck = false;
    node.title = "Double-click to edit · drag to move";
    node.textContent = el.content || "";
    node.addEventListener("dblclick", () => enterEdit(() => { el.content = node.textContent; }));
  } else if (el.type === "bullets") {
    node.style.fontSize = (el.fontSize || 24) * scale + "px";
    node.style.fontFamily = (el.font && FONTS[el.font]) || theme.bodyFont;
    node.style.color = el.color || theme.ink;
    node.contentEditable = "false";
    node.spellcheck = false;
    node.title = "Double-click to edit · drag to move";
    const ul = document.createElement("ul");
    (el.items || []).forEach((it) => {
      const li = document.createElement("li");
      li.textContent = it;
      ul.appendChild(li);
    });
    node.appendChild(ul);
    node.addEventListener("dblclick", () => enterEdit(() => {
      el.items = Array.from(node.querySelectorAll("li")).map((x) => x.textContent.trim()).filter(Boolean);
    }));
  } else if (el.type === "chart") {
    if (el.title) {
      const cap = document.createElement("div");
      cap.className = "chart-cap"; cap.textContent = el.title;
      cap.style.color = theme.ink;
      node.appendChild(cap);
    }
    node.appendChild(svgChart(el));
  } else if (el.type === "image") {
    node.classList.add("img-ph");
    node.innerHTML = `<span>🖼️ ${el.query || "image"}</span>`;
  }

  // drag-to-move with a small threshold so a plain click selects/edits instead of nudging.
  node.addEventListener("mousedown", (e) => {
    onSelect(el.id);
    if (node.contentEditable === "true") return; // editing: let the caret/selection work
    const startX = e.clientX, startY = e.clientY, ox = el.x, oy = el.y;
    let dragging = false;
    const move = (ev) => {
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) < 4) return; // below threshold = not a drag yet
      dragging = true;
      el.x = ox + dx / scale;
      el.y = oy + dy / scale;
      node.style.left = el.x * scale + "px";
      node.style.top = el.y * scale + "px";
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      if (dragging) onEdit(el); // only record a move if it actually moved
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });

  return node;
}

// Compile a whole slide into `stageEl`. Returns nothing; mutates DOM.
export function compileSlide(slide, stageEl, { onEdit, onSelect, selectedId, issues = [], theme: themeKey }) {
  const theme = themeOrDefault(themeKey);
  const scale = stageEl.clientWidth / CANVAS.w;
  stageEl.style.height = CANVAS.h * scale + "px";
  stageEl.style.background = theme.bg;
  theme.chart.forEach((c, i) => stageEl.style.setProperty(`--c${i}`, c));
  stageEl.style.setProperty("--hair", theme.ink + "33");
  stageEl.style.setProperty("--muted", theme.ink + "99");
  stageEl.innerHTML = "";
  const flagged = new Set(issues.filter((i) => i.elementId).map((i) => i.elementId));
  for (const el of slide.elements || []) {
    const node = renderElement(el, scale, onEdit, onSelect, theme);
    if (flagged.has(el.id)) node.classList.add("flagged");
    if (el.id === selectedId) node.classList.add("selected");
    stageEl.appendChild(node);
  }
}
