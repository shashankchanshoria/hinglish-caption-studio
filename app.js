"use strict";

// Hinglish Caption Studio v0.1
// Script -> short captions -> safe-zone preview -> SRT export.
// Everything runs in the browser. No account, no server.

const $ = (id) => document.getElementById(id);
const scriptEl = $("script");
let captions = [];        // {text, start, end} in seconds
let current = 0;
let playTimer = null;

const SAMPLE = "Ye hai Deeg, Rajasthan ka woh mahal jahan bina bijli ke baarish hoti thi. " +
  "Keshav Bhawan me nakli baadal garajte the aur fawwaron se paani barasta tha. " +
  "Ye mahal Maharaja Suraj Mal ne banwaya tha, do bade sagaron ke beech me. " +
  "Aaj bhi yahan ki hawa me itihaas ki khushboo aati hai.";

function splitScript(text, maxWords) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Split into sentences first so captions break at natural pauses.
  const sentences = clean.match(/[^।.!?\n]+[।.!?]?/g) || [clean];
  const chunks = [];
  for (const sentence of sentences) {
    const words = sentence.trim().split(" ").filter(Boolean);
    for (let i = 0; i < words.length; i += maxWords) {
      chunks.push(words.slice(i, i + maxWords).join(" "));
    }
  }
  // Merge a tiny last chunk into the previous one.
  if (chunks.length > 1) {
    const lastWords = chunks[chunks.length - 1].split(" ").length;
    if (lastWords <= 2) {
      chunks[chunks.length - 2] += " " + chunks.pop();
    }
  }
  return chunks;
}

function buildCaptions() {
  const maxWords = Number($("wordsPerCaption").value);
  const chunks = splitScript(scriptEl.value, maxWords);
  let t = 0;
  captions = chunks.map((text) => {
    const words = text.split(" ").length;
    const duration = Math.max(1.2, Math.round(words * 0.38 * 10) / 10);
    const cap = { text, start: t, end: t + duration };
    t = cap.end;
    return cap;
  });
  current = 0;
  renderList();
  renderPreview();
  const total = captions.length ? captions[captions.length - 1].end : 0;
  $("stats").textContent = captions.length
    ? `${captions.length} captions · kul lagbhag ${total.toFixed(1)} second`
    : "";
  $("srtBtn").disabled = !captions.length;
  $("copyBtn").disabled = !captions.length;
}

function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function renderList() {
  const list = $("captionList");
  list.innerHTML = "";
  if (!captions.length) {
    list.innerHTML = '<p class="muted">Script paste karke “Captions banao” dabao — captions yahan aayenge.</p>';
    return;
  }
  captions.forEach((cap, i) => {
    const item = document.createElement("div");
    item.className = "caption-item" + (i === current ? " active" : "");
    item.innerHTML = `
      <div class="caption-num">#${i + 1}</div>
      <textarea rows="2"></textarea>
      <div class="caption-times">
        <label>Start (sec) <input type="number" step="0.1" min="0" class="t-start"></label>
        <label>End (sec) <input type="number" step="0.1" min="0" class="t-end"></label>
      </div>`;
    const ta = item.querySelector("textarea");
    ta.value = cap.text;
    ta.addEventListener("input", () => { cap.text = ta.value; if (i === current) renderPreview(); });
    const startEl = item.querySelector(".t-start");
    const endEl = item.querySelector(".t-end");
    startEl.value = cap.start.toFixed(1);
    endEl.value = cap.end.toFixed(1);
    startEl.addEventListener("change", () => { cap.start = Math.max(0, Number(startEl.value) || 0); renderPreview(); });
    endEl.addEventListener("change", () => { cap.end = Math.max(cap.start + 0.1, Number(endEl.value) || cap.end); renderPreview(); });
    item.addEventListener("click", (e) => {
      if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
      current = i; renderList(); renderPreview();
    });
    list.appendChild(item);
  });
}

function renderPreview() {
  const cap = captions[current];
  const box = $("previewCaption");
  box.textContent = cap ? cap.text : "Tumhara caption yahan dikhega";
  box.style.fontSize = $("fontSize").value + "px";
  $("previewIndex").textContent = captions.length ? `${current + 1} / ${captions.length}` : "– / –";
  $("previewTime").textContent = cap ? `${fmt(cap.start)} → ${fmt(cap.end)}` : "";
  document.querySelectorAll(".caption-item").forEach((el, i) =>
    el.classList.toggle("active", i === current));
}

function srtTime(sec) {
  const ms = Math.round((sec % 1) * 1000);
  const s = Math.floor(sec) % 60;
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

function makeSrt() {
  return captions.map((cap, i) =>
    `${i + 1}\n${srtTime(cap.start)} --> ${srtTime(cap.end)}\n${cap.text.trim()}\n`
  ).join("\n");
}

function stopPlay() {
  if (playTimer) { clearTimeout(playTimer); playTimer = null; }
  $("playBtn").textContent = "▶ Play";
}

function playFrom(index) {
  stopPlay();
  if (!captions.length) return;
  current = index;
  renderPreview();
  $("playBtn").textContent = "⏸ Ruko";
  const cap = captions[current];
  const wait = Math.max(400, (cap.end - cap.start) * 1000);
  playTimer = setTimeout(() => {
    if (current < captions.length - 1) playFrom(current + 1);
    else stopPlay();
  }, wait);
}

// --- wiring ---
scriptEl.addEventListener("input", () => {
  const words = scriptEl.value.trim() ? scriptEl.value.trim().split(/\s+/).length : 0;
  $("wordCount").textContent = `${words} words`;
});
$("sampleBtn").addEventListener("click", () => {
  scriptEl.value = SAMPLE;
  scriptEl.dispatchEvent(new Event("input"));
  buildCaptions();
});
$("generateBtn").addEventListener("click", buildCaptions);
$("wordsPerCaption").addEventListener("input", (e) => { $("wordsVal").textContent = e.target.value; });
$("fontSize").addEventListener("input", (e) => { $("fontVal").textContent = e.target.value; renderPreview(); });
$("styleRow").addEventListener("click", (e) => {
  const chip = e.target.closest(".style-chip");
  if (!chip) return;
  document.querySelectorAll(".style-chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  $("previewCaption").className = "preview-caption style-" + chip.dataset.style;
  renderPreview();
});
$("prevBtn").addEventListener("click", () => { stopPlay(); current = Math.max(0, current - 1); renderPreview(); });
$("nextBtn").addEventListener("click", () => { stopPlay(); current = Math.min(captions.length - 1, current + 1); renderPreview(); });
$("playBtn").addEventListener("click", () => {
  if (playTimer) stopPlay();
  else playFrom(current >= captions.length - 1 ? 0 : current);
});
$("srtBtn").addEventListener("click", () => {
  const blob = new Blob([makeSrt()], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "hinglish-captions.srt";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("copyBtn").addEventListener("click", async () => {
  const text = captions.map((c) => c.text.trim()).join("\n");
  try {
    await navigator.clipboard.writeText(text);
    $("copyBtn").textContent = "Copy ho gaya ✓";
    setTimeout(() => { $("copyBtn").textContent = "Captions copy karo"; }, 1600);
  } catch {
    $("copyBtn").textContent = "Copy nahi hua — dobara try karo";
  }
});
