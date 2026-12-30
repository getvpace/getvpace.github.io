"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* 1. Interactive 1:1 VPace Desktop Simulator + Synchronized Capsule */
const sources = [
  {
    name: "哔哩哔哩",
    title: "摄影入门 · 日落时分",
    total: 2160,
    note: "已通过原版快捷方式连接本机控制通道（仅 127.0.0.1），支持 0.1× – 16× 无级调速。"
  },
  {
    name: "Chrome / Edge",
    title: "CS61A Lecture 04 · 高阶函数",
    total: 3600,
    note: "已通过浏览器扩展与本机桥接实时接管当前标签视频，无需开启远程调试。"
  },
  {
    name: "PotPlayer",
    title: "纪录片 · 地球脉动 4K.mkv",
    total: 3000,
    note: "通过 Windows 原生消息直连 PotPlayer，打开本地视频即刻生效，零额外配置。"
  },
  {
    name: "mpv",
    title: "Blender 角色绑定实战.mp4",
    total: 2520,
    note: "通过 Named Pipe JSON IPC 控制 mpv 倍速，全程保持原声音调与原生 OSD。"
  }
];

const weekDays = [
  { day: "一", watch: "42 分钟", saved: "16 分钟", frac: 0.56 },
  { day: "二", watch: "55 分钟", saved: "24 分钟", frac: 0.72 },
  { day: "三", watch: "31 分钟", saved: "11 分钟", frac: 0.42 },
  { day: "四", watch: "1 小时 14 分", saved: "32 分钟", frac: 0.96 },
  { day: "五", watch: "48 分钟", saved: "19 分钟", frac: 0.64 },
  { day: "六", watch: "1 小时 05 分", saved: "28 分钟", frac: 0.85 },
  { day: "日", watch: "27 分钟", saved: "8 分钟", frac: 0.36 }
];

const pageTitles = {
  connection: "播放器与连接",
  smart: "智能调速",
  stats: "学习统计",
  keys: "快捷键",
  appearance: "外观与窗口",
  settings: "设置",
  presets: "倍速与步进",
  browser: "浏览器扩展",
  welcome: "快速设置",
  about: "关于 VPace",
  updates: "软件更新"
};

let srcIdx = 0;
let rate = 1.5;
let lastCustom = 1.5;
let stepSize = 0.25;
let playing = true;
let progress = 0.28;
let compactSolo = false;
let themeMode = "light";
let zoomPct = 100;
let boostBefore = null;
let page = "home";
const navStack = [];

const opts = {
  follow: true,
  lockSpeed: true,
  lockPlayer: false,
  continueSpeed: true,
  smartPace: false,
  skipPauses: false,
  rememberSpeed: false,
  titleRules: true,
  studyStats: true,
  hotkeys: true,
  seekRepeat: true,
  autoConnect: true,
  trayClose: true,
  capsuleHide: true,
  osd: true,
  snap: true,
  pageKeys: true
};

const ruleEnabled = [true, true, true];

const vpanel = $("#vpanel");
const vpBody = $("#vpBody");
const vcapsule = $("#vcapsule");
const vpBack = $("#vpBack");
const vpHomeBrand = $("#vpHomeBrand");
const vpPageTitle = $("#vpPageTitle");
const vpZoom = $("#vpZoom");
const vpRate = $("#vpRate");
const vpRateSpan = $("#vpRate span");
const vpRateForm = $("#vpRateForm");
const vpRateInput = $("#vpRateInput");
const vcRateSpan = $("#vcRate span");
const vpRem = $("#vpRem");
const vpSaved = $("#vpSaved");
const vcRem = $("#vcRem");
const vpBar = $("#vpBar");
const vpTitle = $("#vpTitle");
const vpSource = $("#vpSource");
const vpDot = $("#vpDot");
const vpPlayBadge = $("#vpPlayBadge");
const vpDial = $("#vpDial");
const vpDialTicks = $("#vpDialTicks");
const vpDialMarker = $("#vpDialMarker");
const vpToast = $("#vpToast");
const presetBtns = $$("#vpPresets button");
const allPresetBtns = $$("#vpAllPresets button");

// Build authentic 41-tick vertical ruler
const TICK_COUNT = 41;
const tickEls = [];
for (let i = 0; i < TICK_COUNT; i++) {
  const el = document.createElement("span");
  el.className = "vp-tick " + (i % 5 === 0 ? "major" : "minor");
  vpDialTicks.appendChild(el);
  tickEls.push(el);
}

// Build 7-day statistics chart
const vpBars = $("#vpBars");
weekDays.forEach((d, idx) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "vp-barCol" + (idx === 3 ? " picked" : "");
  btn.setAttribute("role", "listitem");
  btn.innerHTML =
    '<div class="vp-barWell"><div class="vp-barFill" style="height:' +
    Math.round(d.frac * 100) +
    '%"></div></div><span>周' +
    d.day +
    "</span>";
  btn.onclick = () => {
    $$("#vpBars .vp-barCol").forEach(c => c.classList.remove("picked"));
    btn.classList.add("picked");
    showToast("周" + d.day + " · 观看 " + d.watch + " · 节省 " + d.saved);
  };
  vpBars.appendChild(btn);
});

let toastTimer = null;
function showToast(msg) {
  if (!msg) return;
  vpToast.textContent = msg;
  vpToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { vpToast.hidden = true; }, 2200);
}

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
}

function clampRate(v) {
  const rounded = Math.round(v * 20) / 20;
  return Math.max(0.25, Math.min(8.0, rounded));
}

// Same non-linear precision curve as real Home.qml (0.5-3x occupies 70% of track)
function rateToRatio(v) {
  const x = Math.max(0.25, Math.min(8, v));
  if (x < 0.5) return (x - 0.25) * 0.4;
  if (x <= 3) return 0.1 + (x - 0.5) * 0.28;
  return 0.8 + (x - 3) * 0.04;
}

function ratioToRate(t) {
  const c = Math.max(0, Math.min(1, t));
  const v = c < 0.1 ? 0.25 + c / 0.4 : c <= 0.8 ? 0.5 + (c - 0.1) / 0.28 : 3 + (c - 0.8) / 0.04;
  return clampRate(v);
}

function resolveTheme() {
  if (themeMode === "system") {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return themeMode;
}

function smartSummary() {
  if (opts.skipPauses && opts.smartPace) return "字幕 + 停顿快进";
  if (opts.skipPauses) return "停顿快进";
  if (opts.smartPace) return "字幕调速";
  if (opts.continueSpeed) return "连播沿用倍速";
  return "未开启";
}

function updateUI() {
  const cur = sources[srcIdx];
  const rawRem = cur.total * (1 - progress);
  const effRem = rawRem / rate;
  const saved = Math.max(0, rawRem - effRem);
  const formatted = rate.toFixed(2);

  vpRateSpan.textContent = formatted;
  vcRateSpan.textContent = formatted;
  vpRem.textContent = fmtTime(effRem);
  vcRem.textContent = fmtTime(effRem);
  vpSaved.textContent = rate > 1 ? fmtTime(saved) : "00:00";

  vpTitle.textContent = cur.title;
  vpSource.textContent = cur.name + " · " + (playing ? "播放中" : "已暂停");
  vpDot.classList.toggle("paused", !playing);
  vpPlayBadge.textContent = playing ? "❚❚" : "▶";
  vpBar.style.width = (progress * 100).toFixed(1) + "%";

  // Update vertical dial ticks & marker
  const ratio = rateToRatio(rate);
  vpDialMarker.style.left = (ratio * 100).toFixed(2) + "%";
  vpDial.setAttribute("aria-valuenow", formatted);
  tickEls.forEach((t, i) => t.classList.toggle("lit", i / (TICK_COUNT - 1) <= ratio + 0.005));

  presetBtns.forEach(b => b.setAttribute("aria-pressed", String(Math.abs(Number(b.dataset.rate) - rate) < 0.01)));
  allPresetBtns.forEach(b => b.setAttribute("aria-pressed", String(Math.abs(Number(b.dataset.rate) - rate) < 0.01)));

  // Sync sub-pages
  $("#vpSmartDetail").textContent = smartSummary();
  $("#vpConnTitle").textContent = cur.title;
  $("#vpConnSource").textContent = cur.name + " · " + (playing ? "播放中" : "已暂停");
  $("#vpConnNote").textContent = cur.note;
  $("#vpConnPlayBtn").textContent = playing ? "暂停模拟" : "继续播放";
  $("#vpSetPlayer").textContent = cur.name;
  $("#vpSetZoom").textContent = zoomPct + "%";
  vpZoom.textContent = zoomPct + "%";
  $("#vpZoomVal").textContent = zoomPct + "%";
  $("#vpStepVal").textContent = stepSize + "×";
  $("#vpQuick3").textContent = Math.abs(rate - 3) < 0.02 ? "恢复原倍速" : "快速切到 3×";

  $$("#vpPlayerList .vp-navRow").forEach(btn => {
    btn.classList.toggle("active", Number(btn.dataset.player) === srcIdx);
  });

  vpanel.dataset.theme = resolveTheme();
}

function setRate(v, remember = true) {
  rate = clampRate(v);
  if (remember && Math.abs(rate - 1) > 0.01) lastCustom = rate;
  updateUI();
}

function toggleReset() {
  if (Math.abs(rate - 1) <= 0.01 && Math.abs(lastCustom - 1) > 0.01) setRate(lastCustom);
  else setRate(1.0);
}

function toggleFast3() {
  if (Math.abs(rate - 3) < 0.02) {
    setRate(Math.abs(lastCustom - 3) > 0.02 ? lastCustom : 1.0);
    showToast("已恢复 " + rate.toFixed(2) + "×");
  } else {
    lastCustom = rate;
    setRate(3.0, false);
    showToast("快速切换至 3.00×");
  }
}

/* Internal Navigation */
function renderPage() {
  const isHome = page === "home";
  vpanel.dataset.page = page;
  vpBack.hidden = isHome;
  vpHomeBrand.hidden = !isHome;
  vpPageTitle.hidden = isHome;
  if (!isHome) vpPageTitle.textContent = pageTitles[page] || "设置";
  $("#vpPin").hidden = !isHome;
  $("#vpSettings").hidden = page === "settings";
  $$("#vpBody .vp-view").forEach(v => { v.hidden = v.dataset.view !== page; });
  vpBody.scrollTop = 0;
  closeRateEdit();
}

function go(target) {
  if (!target || target === page) return;
  navStack.push(page);
  page = target;
  renderPage();
}

function goBack() {
  if (!navStack.length) {
    page = "home";
  } else {
    page = navStack.pop();
  }
  renderPage();
}

function goHome() {
  navStack.length = 0;
  page = "home";
  renderPage();
}

vpBack.onclick = goBack;
vpZoom.onclick = () => go("appearance");
$("#vpSettings").onclick = () => go("settings");
$$("[data-go]").forEach(el => { el.onclick = () => go(el.dataset.go); });

$("#vpPin").onclick = () => {
  const on = $("#vpPin").getAttribute("aria-pressed") !== "true";
  $("#vpPin").setAttribute("aria-pressed", String(on));
  showToast(on ? "窗口已置顶" : "已取消窗口置顶");
};

/* Home Video Row & Play/Pause */
$("#vpPlayToggle").onclick = e => {
  e.stopPropagation();
  playing = !playing;
  updateUI();
};
$("#vpPlayerEntry").onclick = () => go("connection");
$("#vpPlayerEntry").onkeydown = e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go("connection"); }
};

/* Rate Controls & Inline Edit */
$("#vpMinus").onclick = () => { closeRateEdit(); setRate(rate - stepSize); };
$("#vpPlus").onclick = () => { closeRateEdit(); setRate(rate + stepSize); };
$("#vcMinus").onclick = () => setRate(rate - stepSize);
$("#vcPlus").onclick = () => setRate(rate + stepSize);

let clickTimer = null;
function openRateEdit() {
  vpRate.hidden = true;
  vpRateForm.hidden = false;
  vpRateInput.value = rate.toFixed(2);
  vpRateInput.focus();
  vpRateInput.select();
}
function closeRateEdit() {
  vpRateForm.hidden = true;
  vpRate.hidden = false;
}

vpRate.onclick = () => {
  clearTimeout(clickTimer);
  clickTimer = setTimeout(openRateEdit, 210);
};
vpRate.ondblclick = () => {
  clearTimeout(clickTimer);
  closeRateEdit();
  toggleReset();
};
$("#vcRate").ondblclick = toggleReset;

vpRateForm.onsubmit = e => {
  e.preventDefault();
  const v = Number(vpRateInput.value.trim().replace(/[x×]$/i, ""));
  if (!Number.isFinite(v) || v < 0.25 || v > 8) {
    showToast("请输入 0.25 到 8 之间的倍速");
    vpRateInput.select();
    return;
  }
  closeRateEdit();
  setRate(v);
};
vpRateInput.onkeydown = e => { if (e.key === "Escape") { e.stopPropagation(); closeRateEdit(); } };
vpRateInput.onblur = () => setTimeout(() => { if (!vpRateForm.contains(document.activeElement)) closeRateEdit(); }, 120);

presetBtns.forEach(b => { b.onclick = () => { closeRateEdit(); setRate(Number(b.dataset.rate)); }; });
allPresetBtns.forEach(b => {
  b.onclick = () => {
    setRate(Number(b.dataset.rate));
    goHome();
    showToast("已设为 " + Number(b.dataset.rate) + "×");
  };
});
$("#vpQuick3").onclick = () => { toggleFast3(); goHome(); };

/* Vertical Tick Ruler Dragging */
let dialDragging = false;
function scrubDial(clientX) {
  const rect = vpDial.getBoundingClientRect();
  if (!rect.width) return;
  const t = (clientX - rect.left) / rect.width;
  setRate(ratioToRate(t));
}
vpDial.addEventListener("pointerdown", e => {
  dialDragging = true;
  closeRateEdit();
  vpDial.setPointerCapture(e.pointerId);
  scrubDial(e.clientX);
});
vpDial.addEventListener("pointermove", e => { if (dialDragging) scrubDial(e.clientX); });
vpDial.addEventListener("pointerup", () => { dialDragging = false; });
vpDial.addEventListener("pointercancel", () => { dialDragging = false; });
vpDial.onkeydown = e => {
  if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); setRate(rate + stepSize); }
  if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); setRate(rate - stepSize); }
};

[vpRate, vpDial, vcapsule].forEach(el => {
  el.addEventListener("wheel", e => {
    e.preventDefault();
    setRate(rate + (e.deltaY < 0 ? stepSize : -stepSize));
  }, { passive: false });
});

/* Connection Sub-page */
$$("#vpPlayerList .vp-navRow").forEach(btn => {
  btn.onclick = () => {
    srcIdx = Number(btn.dataset.player);
    progress = 0.28;
    updateUI();
    showToast("已切换至 " + sources[srcIdx].name);
  };
});
$("#vpConnReconnect").onclick = () => showToast("已同步 " + sources[srcIdx].name + " 播放状态");
$("#vpConnPlayBtn").onclick = () => { playing = !playing; updateUI(); };

/* Smart Rules */
$$("[data-apply-rate]").forEach(btn => {
  btn.onclick = () => {
    const r = Number(btn.dataset.applyRate);
    setRate(r);
    showToast("已预览规则倍速 " + r.toFixed(2) + "×");
  };
});
$$("[data-rule-toggle]").forEach(btn => {
  btn.onclick = () => {
    const idx = Number(btn.dataset.ruleToggle);
    ruleEnabled[idx] = !ruleEnabled[idx];
    btn.textContent = ruleEnabled[idx] ? "已启用" : "已停用";
    btn.closest(".vp-ruleItem").classList.toggle("off", !ruleEnabled[idx]);
  };
});

/* Hotkeys Sub-page */
const keyTabBtns = $$("#vpKeyTabs button");
const keyPanes = $$("[data-kpane]");
keyTabBtns.forEach(btn => {
  btn.onclick = () => {
    const idx = btn.dataset.ktab;
    keyTabBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ktab === idx)));
    keyPanes.forEach(p => { p.hidden = p.dataset.kpane !== idx; });
  };
});

$$("[data-simkey]").forEach(btn => {
  btn.onclick = () => {
    const k = btn.dataset.simkey;
    if (k === "up") { setRate(rate + stepSize); showToast("加速 → " + rate.toFixed(2) + "×"); }
    else if (k === "down") { setRate(rate - stepSize); showToast("减速 → " + rate.toFixed(2) + "×"); }
    else if (k === "fast") { toggleFast3(); }
    else if (k === "play") { playing = !playing; updateUI(); showToast(playing ? "继续播放" : "已暂停播放"); }
    else if (k === "back") { progress = Math.max(0.05, progress - 0.08); updateUI(); showToast("已后退 5 秒"); }
    else if (k === "fwd") { progress = Math.min(0.92, progress + 0.08); updateUI(); showToast("已前进 5 秒"); }
  };
});

const simBoost = $("#vpSimBoost");
function startBoost() {
  if (boostBefore !== null) return;
  boostBefore = rate;
  simBoost.classList.add("held");
  setRate(3.0, false);
  showToast("临时加速 3.00×（松手恢复）");
}
function stopBoost() {
  if (boostBefore === null) return;
  const prev = boostBefore;
  boostBefore = null;
  simBoost.classList.remove("held");
  setRate(prev, false);
  showToast("已恢复 " + prev.toFixed(2) + "×");
}
simBoost.addEventListener("pointerdown", e => { e.preventDefault(); simBoost.setPointerCapture(e.pointerId); startBoost(); });
simBoost.addEventListener("pointerup", stopBoost);
simBoost.addEventListener("pointercancel", stopBoost);

/* Appearance Sub-page */
$$("#vpThemeSeg button").forEach(btn => {
  btn.onclick = () => {
    themeMode = btn.dataset.themeChoice;
    $$("#vpThemeSeg button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    updateUI();
  };
});

$$("#vpZoomGrid button").forEach(btn => {
  btn.onclick = () => {
    zoomPct = Number(btn.dataset.zoom);
    $$("#vpZoomGrid button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    const scaleMap = { 75: 0.94, 100: 1, 125: 1.03, 150: 1.05 };
    vpanel.style.transform = compactSolo ? "" : "scale(" + (scaleMap[zoomPct] || 1) + ")";
    updateUI();
    showToast("界面缩放预览 " + zoomPct + "%");
  };
});

$$("#vpStepSeg button").forEach(btn => {
  btn.onclick = () => {
    stepSize = Number(btn.dataset.step);
    $$("#vpStepSeg button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    updateUI();
    showToast("倍速步进已设为 " + stepSize + "×");
  };
});

$("#vpAlphaRange").addEventListener("input", e => {
  const val = Number(e.target.value);
  $("#vpAlphaVal").textContent = val + "%";
  vpanel.style.opacity = compactSolo ? "" : String(val / 100);
});

/* All Switches */
$$(".vp-toggle").forEach(btn => {
  btn.onclick = () => {
    const key = btn.dataset.opt;
    const next = btn.getAttribute("aria-checked") !== "true";
    btn.setAttribute("aria-checked", String(next));
    if (key && key in opts) opts[key] = next;
    updateUI();
    if (key === "skipPauses" && next) showToast("停顿快进已开启（最高 4×，本机检测）");
    if (key === "lockPlayer") showToast(next ? "已锁定当前播放器" : "已解除播放器锁定");
  };
});

/* Capsule Solo Mode & Fold */
function setCompactSolo(on) {
  compactSolo = on;
  vpanel.classList.toggle("compactHidden", on);
  if (on) {
    vpanel.style.transform = "";
    vpanel.style.opacity = "";
  } else {
    const val = Number($("#vpAlphaRange").value);
    vpanel.style.opacity = String(val / 100);
  }
  vcapsule.classList.toggle("solo", on);
  if (!on) vcapsule.dataset.folded = "false";
}
$("#vpToCapsule").onclick = () => setCompactSolo(true);
$("#vpSetCapsule").onclick = () => setCompactSolo(true);
$("#vcExpand").onclick = () => setCompactSolo(false);
$("#vcFold").onclick = () => {
  vcapsule.dataset.folded = vcapsule.dataset.folded === "true" ? "false" : "true";
};

/* Animated progress bar driven by live playback rate */
let lastFrame = performance.now();
const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function tick(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (playing && !reduceMotion) {
    progress += (dt * rate) / 36;
    if (progress >= 0.96) progress = 0.08;
    vpBar.style.width = (progress * 100).toFixed(2) + "%";
  }
  requestAnimationFrame(tick);
}

renderPage();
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
  setTimeout(openTrust, 180);
}));
$("#openTrust").onclick = openTrust;
$("#openTrust2").onclick = openTrust;
$("#trustClose").onclick = closeTrust;
trustModal.addEventListener("click", e => { if (e.target === trustModal) closeTrust(); });
window.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (!trustModal.hidden) closeTrust();
    else if (page !== "home") goBack();
  }
});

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


$("#vpVersion").textContent = "VPace · " + $("#version").textContent;
$$("[data-guide]").forEach(link => {
  link.onclick = () => selectMode(Number(link.dataset.guide));
});
$("#vpShare").onclick = async () => {
  try {
    await navigator.clipboard.writeText("https://getvpace.github.io/");
    showToast("已复制 VPace 官网链接");
  } catch {
    showToast("请复制地址栏中的官网链接");
  }
};
