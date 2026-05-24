// public/app.js
import { compileSlide } from "/compiler.js";
import { emptySlide } from "/shared/schema.js";
import { themeOrDefault, FONTS } from "/shared/themes.js";

const FONT_FACE = { sans: "IBM Plex Sans", serif: "Instrument Serif", mono: "IBM Plex Mono", fraunces: "Fraunces", grotesk: "Space Grotesk" };

const $ = (s) => document.querySelector(s);
const state = { deck: null, current: 0, issues: [], selectedId: null, source: "", sourceFile: null };

// ---- API ----
async function api(path, body) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error((await r.json()).error || r.statusText);
  return r.json();
}

// ---- undo / redo history ----
const history = { stack: [], i: -1 };
const snapshot = () => JSON.parse(JSON.stringify(state.deck));
function resetHistory() { history.stack = [snapshot()]; history.i = 0; updateHistoryButtons(); }
function record() {
  if (!state.deck) return;
  history.stack = history.stack.slice(0, history.i + 1); // drop redo tail
  history.stack.push(snapshot());
  if (history.stack.length > 80) history.stack.shift();   // cap memory
  history.i = history.stack.length - 1;
  updateHistoryButtons();
}
function undo() { if (history.i > 0) { history.i--; restoreHistory(); } }
function redo() { if (history.i < history.stack.length - 1) { history.i++; restoreHistory(); } }
function restoreHistory() {
  state.deck = JSON.parse(JSON.stringify(history.stack[history.i]));
  // keep selection only if the element still exists
  const slide = state.deck.slides[state.current] || state.deck.slides[state.current = 0];
  if (slide && !slide.elements.some((e) => e.id === state.selectedId)) state.selectedId = null;
  revalidate(); render(); populateInspector(); updateHistoryButtons();
}
function updateHistoryButtons() {
  $("#undoBtn").disabled = history.i <= 0;
  $("#redoBtn").disabled = history.i >= history.stack.length - 1;
}

// ---- render ----
function render() {
  if (!state.deck) return;
  $("#deckTitle").textContent = state.deck.title || "Untitled";
  $("#sourceTag").textContent = state.source ? "planner: " + state.source : "";
  renderThumbs();
  const slide = state.deck.slides[state.current];
  if (slide) {
    compileSlide(slide, $("#stage"), {
      onEdit: () => { record(); revalidate(); renderThumbs(); },
      onSelect: (id) => { state.selectedId = id; populateInspector(); render(); },
      selectedId: state.selectedId,
      issues: state.issues.filter((i) => i.slideId === slide.id),
      theme: state.deck.theme,
    });
  }
  renderIssues();
  $("#slidePos").textContent = `${state.current + 1} / ${state.deck.slides.length}`;
  $("#reviseBtn").disabled = !state.deck;
  if (!state.selectedId) $("#inspector").hidden = true;
}

// ---- element style inspector ----
function currentElement() {
  const slide = state.deck?.slides[state.current];
  return slide?.elements.find((e) => e.id === state.selectedId) || null;
}
function populateInspector() {
  const el = currentElement();
  const box = $("#inspector");
  if (!el) { box.hidden = true; return; }
  box.hidden = false;
  $("#insType").textContent = el.type;
  const styleable = el.type === "text" || el.type === "bullets";
  $("#insStyles").hidden = !styleable;
  if (styleable) {
    const t = themeOrDefault(state.deck.theme);
    const themeColor = el.type === "text" && el.role === "title" ? t.titleColor : t.ink;
    $("#insFont").value = el.font || "";
    $("#insColor").value = el.color || themeColor;
    $("#insSize").value = el.fontSize || 24;
    $("#insSizeVal").textContent = (el.fontSize || 24) + "px";
  }
}
function deleteElement() {
  const slide = state.deck?.slides[state.current];
  if (!slide || !state.selectedId) return;
  const i = slide.elements.findIndex((e) => e.id === state.selectedId);
  if (i < 0) return;
  slide.elements.splice(i, 1);
  state.selectedId = null;
  $("#inspector").hidden = true;
  record(); revalidate(); render();
}

function renderThumbs() {
  const wrap = $("#thumbs");
  wrap.innerHTML = "";
  state.deck.slides.forEach((s, i) => {
    const t = document.createElement("button");
    t.className = "thumb" + (i === state.current ? " active" : "");
    const title = (s.elements.find((e) => e.type === "text" && e.role === "title") || {}).content;
    const hasIssue = state.issues.some((is) => is.slideId === s.id);
    t.innerHTML = `<span class="thumb-n">${i + 1}</span><span class="thumb-t">${title || "(" + s.layout + ")"}</span>${hasIssue ? '<span class="thumb-dot"></span>' : ""}`;
    t.onclick = () => { state.current = i; state.selectedId = null; render(); };
    wrap.appendChild(t);
  });
}

function renderIssues() {
  const box = $("#issues");
  const n = state.issues.length;
  $("#issueCount").textContent = n;
  $("#issueCount").className = "badge " + (n ? "bad" : "ok");
  box.innerHTML = "";
  if (!n) { box.innerHTML = '<li class="ok-row">No layout issues detected.</li>'; return; }
  state.issues.forEach((i) => {
    const li = document.createElement("li");
    const idx = state.deck.slides.findIndex((s) => s.id === i.slideId);
    li.innerHTML = `<code>${i.type}</code> <span>slide ${idx + 1}: ${i.message}</span>`;
    li.onclick = () => { if (idx >= 0) { state.current = idx; state.selectedId = i.elementId || null; render(); } };
    box.appendChild(li);
  });
}

// ---- actions ----
async function revise() {
  if (!state.deck) return;
  const instruction = $("#reviseInput").value.trim();
  if (!instruction) return;
  setBusy(true, "Revising deck…");
  try {
    const { deck, note, issues } = await api("/api/revise", { deck: state.deck, instruction });
    state.deck = deck; state.issues = issues;
    if (!state.deck.slides.some((s) => s.elements.some((e) => e.id === state.selectedId))) state.selectedId = null;
    record();
    $("#fixlog").innerHTML = "<strong>Revision applied</strong><br>" + note;
    $("#reviseInput").value = "";
    render();
  } catch (e) { alert("Revise failed: " + e.message); }
  setBusy(false);
}

async function generate() {
  const prompt = $("#prompt").value.trim();
  if (!prompt && !state.sourceFile) return;
  setBusy(true, state.sourceFile ? "Reading file & planning…" : "Planning deck…");
  try {
    const { deck, source, issues } = await api("/api/generate", {
      prompt, sourceFile: state.sourceFile,
      structure: $("#structureSel").value, theme: $("#themeSel").value,
    });
    state.deck = deck; state.source = source; state.issues = issues;
    state.current = 0; state.selectedId = null;
    resetHistory();
    render();
  } catch (e) { alert("Generate failed: " + e.message); }
  setBusy(false);
}

async function revalidate() {
  if (!state.deck) return;
  const { issues } = await api("/api/validate", { deck: state.deck });
  state.issues = issues;
  renderIssues(); renderThumbs();
}

async function repairDeck() {
  if (!state.deck) return;
  setBusy(true, "Repairing…");
  try {
    const { deck, fixes, issues } = await api("/api/repair", { deck: state.deck });
    state.deck = deck; state.issues = issues;
    record();
    flashLog(fixes);
    render();
  } catch (e) { alert("Repair failed: " + e.message); }
  setBusy(false);
}

function flashLog(fixes) {
  const log = $("#fixlog");
  if (!fixes || !fixes.length) { log.textContent = "Nothing to repair — deck was already clean."; return; }
  log.innerHTML = "<strong>Repaired " + fixes.length + " issue(s):</strong><br>" +
    fixes.map((f) => `• [${f.type}] ${f.message}`).join("<br>");
}

function addSlide() {
  state.deck.slides.splice(state.current + 1, 0, emptySlide("title-content"));
  state.current += 1; state.selectedId = null;
  record(); revalidate(); render();
}
function deleteSlide() {
  if (state.deck.slides.length <= 1) return;
  state.deck.slides.splice(state.current, 1);
  state.current = Math.max(0, state.current - 1);
  record(); revalidate(); render();
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(state.deck, null, 2)], { type: "application/json" });
  download(blob, (state.deck.title || "deck") + ".json");
}

// Export to a real .pptx using pptxgenjs (loaded via CDN in index.html).
function exportPPTX() {
  if (!window.PptxGenJS) { alert("PowerPoint export library failed to load. Reload the page; if it persists, check that /vendor/pptxgen.bundle.js is being served."); return; }
  const theme = themeOrDefault(state.deck.theme);
  const hex = (c) => (c || "#000000").replace("#", "");
  const pptx = new window.PptxGenJS();
  pptx.defineLayout({ name: "S", width: 13.333, height: 7.5 });
  pptx.layout = "S";
  const SX = 13.333 / 1280, SY = 7.5 / 720; // px -> inches
  for (const s of state.deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: hex(theme.bg) };
    for (const el of s.elements) {
      const pos = { x: el.x * SX, y: el.y * SY, w: el.w * SX, h: el.h * SY };
      if (el.type === "text") {
        slide.addText(el.content || "", { ...pos, fontSize: (el.fontSize || 24) * 0.75,
          bold: el.role === "title",
          fontFace: el.font ? FONT_FACE[el.font] : undefined,
          color: hex(el.color || (el.role === "title" ? theme.titleColor : theme.ink)),
          valign: "top" });
      } else if (el.type === "bullets") {
        slide.addText((el.items || []).map((t) => ({ text: t, options: { bullet: true } })),
          { ...pos, fontSize: (el.fontSize || 24) * 0.75,
            fontFace: el.font ? FONT_FACE[el.font] : undefined,
            color: hex(el.color || theme.ink), valign: "top" });
      } else if (el.type === "chart") {
        const d = el.data || { labels: [], values: [] };
        const map = { bar: pptx.ChartType.bar, line: pptx.ChartType.line, pie: pptx.ChartType.pie };
        slide.addChart(map[el.chartType] || pptx.ChartType.bar,
          [{ name: el.title || "Series", labels: d.labels, values: d.values }],
          { ...pos, chartColors: theme.chart.map(hex) });
      } else if (el.type === "image") {
        slide.addText("[image: " + (el.query || "") + "]", { ...pos, fontSize: 12, align: "center", valign: "middle", fill: { color: "EEEEEE" } });
      }
    }
  }
  pptx.writeFile({ fileName: (state.deck.title || "deck") + ".pptx" });
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  URL.revokeObjectURL(a.href);
}

function setBusy(b, msg) {
  $("#busy").style.display = b ? "flex" : "none";
  if (msg) $("#busyMsg").textContent = msg;
  $("#genBtn").disabled = b;
}

// ---- wire up ----
const fileInput = $("#fileInput"), fileBtn = $("#fileBtn"), fileClear = $("#fileClear"), fileName = $("#fileName");
fileBtn.onclick = () => fileInput.click();
fileInput.onchange = async () => {
  const f = fileInput.files[0];
  if (!f) return;
  if (f.size > 10 * 1024 * 1024) { alert("Please choose a file under 10 MB."); fileInput.value = ""; return; }
  const isPdf = /\.pdf$/i.test(f.name) || f.type === "application/pdf";
  if (isPdf) {
    const buf = await f.arrayBuffer();
    let bin = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    state.sourceFile = { name: f.name, type: "application/pdf", dataBase64: btoa(bin) };
  } else {
    state.sourceFile = { name: f.name, content: await f.text() };
  }
  fileName.textContent = `📄 ${f.name} (${(f.size / 1024).toFixed(1)} KB)${isPdf ? " — PDF, text will be extracted" : " — deck will be built from this"}`;
  fileClear.hidden = false;
  if (!$("#prompt").value.trim()) $("#prompt").value = "Build a deck from this file";
};
fileClear.onclick = () => {
  state.sourceFile = null; fileInput.value = "";
  fileName.textContent = ""; fileClear.hidden = true;
};

function renderThemeSwatch() {
  const t = themeOrDefault($("#themeSel").value);
  const chips = [t.bg, t.titleColor, t.accent, ...t.chart.slice(0, 3)];
  $("#themeSwatch").innerHTML =
    chips.map((c) => `<span class="swatch" style="background:${c}"></span>`).join("") +
    `<span class="swatch-name">${t.name}</span>`;
}

$("#genBtn").onclick = generate;
$("#reviseBtn").onclick = revise;
$("#reviseInput").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) revise(); });
// inspector controls — live preview on input, history commit on change
$("#insFont").onchange = () => { const el = currentElement(); if (!el) return; const v = $("#insFont").value; if (v) el.font = v; else delete el.font; render(); record(); };
$("#insColor").oninput = () => { const el = currentElement(); if (!el) return; el.color = $("#insColor").value; render(); };
$("#insColor").onchange = () => { if (currentElement()) record(); };
$("#insColorReset").onclick = () => { const el = currentElement(); if (!el) return; delete el.color; populateInspector(); render(); record(); };
$("#insSize").oninput = () => { const el = currentElement(); if (!el) return; el.fontSize = +$("#insSize").value; $("#insSizeVal").textContent = el.fontSize + "px"; render(); };
$("#insSize").onchange = () => { if (currentElement()) record(); };
$("#undoBtn").onclick = undo;
$("#redoBtn").onclick = redo;
$("#insDelete").onclick = deleteElement;
$("#themeSel").onchange = () => {
  renderThemeSwatch();
  if (state.deck) { state.deck.theme = $("#themeSel").value; render(); record(); }
};
renderThemeSwatch();
$("#prompt").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) generate(); });
$("#validateBtn").onclick = revalidate;
$("#repairBtn").onclick = repairDeck;
$("#addBtn").onclick = addSlide;
$("#delBtn").onclick = deleteSlide;
$("#prevBtn").onclick = () => { if (state.current > 0) { state.current--; state.selectedId = null; render(); } };
$("#nextBtn").onclick = () => { if (state.current < state.deck.slides.length - 1) { state.current++; state.selectedId = null; render(); } };
$("#jsonBtn").onclick = exportJSON;
$("#pptxBtn").onclick = exportPPTX;
window.addEventListener("resize", () => render());
window.addEventListener("keydown", (e) => {
  const ae = document.activeElement;
  const editing = ae && (ae.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(ae.tagName));
  if (editing) return; // let the browser handle text undo while typing
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
  else if ((e.key === "Delete" || e.key === "Backspace") && state.selectedId) { e.preventDefault(); deleteElement(); }
});

// seed with an example so the canvas isn't empty on load
$("#prompt").value = "A 5-slide pitch for a deck-as-code authoring platform";
