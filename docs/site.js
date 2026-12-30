"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* 1. Interactive Hero VPace Panel + Synchronized Capsule */
const sources = [
  { name: "哔哩哔哩", title: "摄影入门 · 日落时分", total: 2160 },
  { name: "Chrome · 网课", title: "CS61A Lecture 04 · 高阶函数", total: 3600 },
  { name: "PotPlayer", title: "纪录片 · 地球脉动 4K.mkv", total: 3000 }
];
let srcIdx = 0;
let rate = 1.5;
let lastCustom = 1.5;
let playing = true;
let progress = 0.28; // 0..1 of sample video
let compactSolo = false;

const vpanel = $("#vpanel");
const vcapsule = $("#vcapsule");
const vpRate = $("#vpRate span");
const vcRate = $("#vcRate span");
const vpSlider = $("#vpSlider");
const vpRem = $("#vpRem");
const vpSaved = $("#vpSaved");
const vcRem = $("#vcRem");
const vpBar = $("#vpBar");
const vpTitle = $("#vpTitle");
const vpSource = $("#vpSource");
const vpDot = $("#vpDot");
const vpPlayBadge = $("#vpPlayBadge");
const stageHint = $("#stageHint");
const presetBtns = $$("#vpPresets button");

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
}

function clampRate(v) {
  return Math.max(0.5, Math.min(3.0, Math.round(v * 20) / 20));
}

function updateUI() {
  const cur = sources[srcIdx];
  const rawRem = cur.total * (1 - progress);
  const effRem = rawRem / rate;
  const saved = Math.max(0, rawRem - effRem);
  const formatted = rate.toFixed(2);
  vpRate.textContent = formatted;
  vcRate.textContent = formatted;
  vpSlider.value = String(rate);
  vpRem.textContent = fmtTime(effRem);
  vcRem.textContent = fmtTime(effRem);
  vpSaved.textContent = rate > 1 ? fmtTime(saved) : "00:00";
  vpTitle.textContent = cur.title;
  vpSource.textContent = cur.name + " · " + (playing ? "播放中" : "已暂停") + " ▾";
  vpDot.classList.toggle("paused", !playing);
  vpPlayBadge.textContent = playing ? "❚❚" : "▶";
  vpBar.style.width = (progress * 100).toFixed(1) + "%";
  presetBtns.forEach(b => b.setAttribute("aria-pressed", String(Math.abs(Number(b.dataset.rate) - rate) < 0.01)));
}

function setRate(v) {
  rate = clampRate(v);
  if (Math.abs(rate - 1) > 0.01) lastCustom = rate;
  updateUI();
}

function toggleReset() {
  if (Math.abs(rate - 1) <= 0.01 && Math.abs(lastCustom - 1) > 0.01) setRate(lastCustom);
  else setRate(1.0);
}

$("#vpMinus").onclick = () => setRate(rate - 0.25);
$("#vpPlus").onclick = () => setRate(rate + 0.25);
$("#vcMinus").onclick = () => setRate(rate - 0.25);
$("#vcPlus").onclick = () => setRate(rate + 0.25);
vpSlider.addEventListener("input", () => setRate(Number(vpSlider.value)));
$("#vpRate").ondblclick = toggleReset;
$("#vcRate").ondblclick = toggleReset;
presetBtns.forEach(b => b.onclick = () => setRate(Number(b.dataset.rate)));

// Wheel adjustment on speed readout & capsule
[$("#vpRate"), vcapsule].forEach(el => {
  el.addEventListener("wheel", e => {
    e.preventDefault();
    setRate(rate + (e.deltaY < 0 ? 0.25 : -0.25));
  }, { passive: false });
});

// Toggle light/dark theme on panel
$("#vpTheme").onclick = () => {
  const next = vpanel.dataset.theme === "dark" ? "light" : "dark";
  vpanel.dataset.theme = next;
};

// Toggle compact solo capsule mode
function setCompactSolo(on) {
  compactSolo = on;
  vpanel.classList.toggle("compactHidden", on);
  vcapsule.classList.toggle("solo", on);
  if (!on) vcapsule.dataset.folded = "false";
  stageHint.textContent = on
    ? "✨ 迷你胶囊模式：点击右侧 ‹ 可折叠，点 ↗ 返回主面板"
    : "✨ 可直接点击体验：调倍速、切深色、收起成胶囊";
}
$("#vpToCapsule").onclick = () => setCompactSolo(true);
$("#vcExpand").onclick = () => setCompactSolo(false);
$("#vcFold").onclick = () => {
  vcapsule.dataset.folded = vcapsule.dataset.folded === "true" ? "false" : "true";
};

// Switch mock player or play/pause
$("#vpSource").onclick = e => {
  e.stopPropagation();
  srcIdx = (srcIdx + 1) % sources.length;
  progress = 0.28;
  updateUI();
};
$("#vpMediaCard").onclick = () => { playing = !playing; updateUI(); };
$("#vpMediaCard").onkeydown = e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); playing = !playing; updateUI(); }
};

// Interactive switches
$$(".vp-toggle").forEach(btn => {
  btn.onclick = () => btn.setAttribute("aria-checked", String(btn.getAttribute("aria-checked") !== "true"));
});

// Animated progress bar driven by live playback rate
let lastFrame = performance.now();
const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function tick(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (playing && !reduceMotion) {
    // Accelerated visual pace so speed differences are immediately noticeable (full bar ~36s at 1x)
    progress += (dt * rate) / 36;
    if (progress >= 0.96) progress = 0.08;
    vpBar.style.width = (progress * 100).toFixed(2) + "%";
  }
  requestAnimationFrame(tick);
}
updateUI();
requestAnimationFrame(tick);

/* 2. Installation Guide Tabs (Edge / Chrome / Bilibili / Local) */
const modeBtns = $$("#modes button");
const panes = $$("#instructions .guidePane");
function selectMode(i) {
  modeBtns.forEach((btn, j) => btn.setAttribute("aria-pressed", String(j === i)));
  panes.forEach((pane, j) => { pane.hidden = j !== i; });
}
modeBtns.forEach((btn, i) => btn.onclick = () => selectMode(i));
selectMode(0);

/* 3. Download Trust Guide Modal */
const trustModal = $("#trustModal");
function openTrust() { trustModal.hidden = false; }
function closeTrust() { trustModal.hidden = true; }

$$("a.download").forEach(a => a.addEventListener("click", () => {
  // Let browser start the .exe download immediately, then show 2-step trust guide
  setTimeout(openTrust, 180);
}));
$("#openTrust").onclick = openTrust;
$("#openTrust2").onclick = openTrust;
$("#trustClose").onclick = closeTrust;
trustModal.addEventListener("click", e => { if (e.target === trustModal) closeTrust(); });
window.addEventListener("keydown", e => { if (e.key === "Escape" && !trustModal.hidden) closeTrust(); });

$("#copySha").onclick = async () => {
  const sha = $("#shaValue").textContent.trim();
  if (!sha || sha.includes(" ")) return;
  try {
    await navigator.clipboard.writeText(sha);
    const btn = $("#copySha");
    btn.textContent = "已复制 ✓";
    setTimeout(() => { btn.textContent = "复制摘要"; }, 1800);
  } catch (_) {}
};

/* 4. Privacy anchor auto-open */
function privacy() { if (location.hash === "#privacy") $("#privacy").open = true; }
window.addEventListener("hashchange", privacy);
privacy();
