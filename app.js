/* 🎉 Fotobox – Kamera, 3er-Serie, Filter, Teilen ins Album (serverlos) */
"use strict";

// API-Basis (nur optionaler Server-Modus, siehe config.js)
const API = (window.FOTOBOX && window.FOTOBOX.api) || "";

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

const el = (id) => document.getElementById(id);
const btnShoot = el("btnShoot"), btnCamera = el("btnCamera"), btnStartCam = el("btnStartCam");
const selCountdown = el("selCountdown");
const countdownEl = el("countdown"), flashEl = el("flash"), camOff = el("camOff");
const previewWrap = el("previewWrap"), previewGrid = el("previewGrid");
const btnRetake = el("btnRetake"), btnKeep = el("btnKeep"), btnShare = el("btnShare"), btnDownload = el("btnDownload");
const uploadStatus = el("uploadStatus");

let stream = null;
let facing = "user";
let currentFilter = "normal";
let currentFrame = "none";
let stickerSet = [];
let busy = false;
let burstBlobs = [];

const FILTERS = [
  ["normal", "Normal"], ["sw", "Schwarz-Weiß"], ["sepia", "Sepia"],
  ["vintage", "Vintage"], ["cool", "Cool"], ["warm", "Warm"], ["kontrast", "Kontrast"]
];
const FRAMES = [
  ["none", "Ohne"], ["party", "🎉 Party"], ["gold", "Gold"], ["retro", "Retro"], ["rosa", "Rosa"]
];
const STICKERS = ["🎉", "🥳", "😎", "❤️", "⭐", "🎈", "🍾", "😜"];
const BURST_COUNT = 3, BURST_GAP = 900;

/* ---------- Chips ---------- */
function buildChips(containerId, items, isActive, onPick) {
  const c = el(containerId);
  c.innerHTML = "";
  items.forEach(([val, label]) => {
    const b = document.createElement("button");
    b.className = "chip" + (isActive(val) ? " active" : "");
    b.textContent = label;
    b.onclick = () => { onPick(val); buildChips(containerId, items, isActive, onPick); };
    c.appendChild(b);
  });
}
buildChips("filters", FILTERS, v => v === currentFilter, v => currentFilter = v);
buildChips("frames", FRAMES, v => v === currentFrame, v => currentFrame = v);
buildChips("stickers", STICKERS.map(s => [s, s]),
  v => stickerSet.includes(v),
  v => { stickerSet = stickerSet.includes(v) ? stickerSet.filter(s => s !== v) : [...stickerSet, v]; });

/* ---------- Kamera ---------- */
async function startCamera() {
  try {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false
    });
    video.srcObject = stream;
    await video.play();
    // Selfie-Spiegel nur bei Frontkamera – Rückkamera zeigt reales Bild
    video.classList.toggle("mirrored", facing === "user");
    el("liveBadge").hidden = false;
    camOff.hidden = true;
    btnShoot.disabled = false;
  } catch (e) {
    camOff.querySelector("p").textContent = "⚠️ Kamera nicht verfügbar: " + e.message;
    camOff.hidden = false;
    btnShoot.disabled = true;
  }
}
btnStartCam.onclick = startCamera;
btnCamera.onclick = () => { facing = facing === "user" ? "environment" : "user"; startCamera(); };

/* ---------- Ton ---------- */
let audioCtx = null;
function beep(freq = 880, dur = 0.08, when = 0) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = "sine";
    g.gain.setValueAtTime(0.15, audioCtx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + when + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(audioCtx.currentTime + when); o.stop(audioCtx.currentTime + when + dur);
  } catch (e) { /* optional */ }
}

/* ---------- Countdown + Auslöser ---------- */
btnShoot.onclick = () => {
  if (busy) return;
  const n = parseInt(selCountdown.value, 10);
  if (n === 0) { runBurst(); return; }
  busy = true;
  let i = n;
  countdownEl.hidden = false;
  countdownEl.textContent = i;
  beep(660, 0.1);
  const iv = setInterval(() => {
    i--;
    if (i > 0) { countdownEl.textContent = i; beep(660, 0.1); }
    else {
      clearInterval(iv);
      countdownEl.textContent = "📸";
      beep(1320, 0.25);
      setTimeout(() => { countdownEl.hidden = true; runBurst(); }, 350);
    }
  }, 1000);
};

/* ---------- 3er-Serie aufnehmen ---------- */
async function runBurst() {
  burstBlobs = [];
  const burstLabel = el("burstLabel");
  burstLabel.hidden = false;
  for (let k = 0; k < BURST_COUNT; k++) {
    burstLabel.textContent = `📸 ${k + 1}/${BURST_COUNT}`;
    const blob = await drawShot(k);
    if (blob) burstBlobs.push(blob);
    flashEl.hidden = false;
    beep(1500, 0.06);
    setTimeout(() => { flashEl.hidden = true; }, 100);
    if (k < BURST_COUNT - 1) await new Promise(r => setTimeout(r, BURST_GAP));
  }
  burstLabel.hidden = true;
  previewGrid.innerHTML = "";
  burstBlobs.forEach(b => {
    const img = document.createElement("img");
    img.src = URL.createObjectURL(b);
    img.className = "preview-thumb";
    previewGrid.appendChild(img);
  });
  previewWrap.hidden = false;
  uploadStatus.textContent = "";
  busy = false;
}

function drawShot(shotIndex) {
  return new Promise((resolve) => {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) { resolve(null); return; }
    canvas.width = w; canvas.height = h;
    ctx.save();
    if (facing === "user") { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();
    applyFilter();
    applyFrame(w, h);
    applyStickers(w, h, shotIndex);
    canvas.toBlob(b => resolve(b), "image/jpeg", 0.92);
  });
}

/* ---------- Teilen / Download / optionaler Server-Upload ---------- */
function burstFiles() {
  const stamp = Date.now();
  return burstBlobs.filter(Boolean).map((b, i) =>
    new File([b], `fotobox-${stamp}-${i + 1}.jpg`, { type: "image/jpeg" }));
}

async function shareToAlbum() {
  const files = burstFiles();
  if (!files.length) return;
  uploadStatus.textContent = "";
  // WICHTIG: kein title/text/url mitgeben – sonst behandelt iOS die Dateien
  // als Dokument und „Zu ‚Fotos‘ hinzufügen“ erscheint nicht im Share-Menü.
  if (navigator.share && navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      uploadStatus.textContent = "👍 Geteilt – im Share-Menü „Zu ‚Fotos‘ hinzufügen“ wählen (1 Tap, ohne Kurzbefehl).";
      return;
    } catch (e) { if (e && e.name === "AbortError") return; /* sonst Fallback */ }
  }
  if (navigator.share && files.length === 1 && navigator.canShare({ files })) {
    try { await navigator.share({ files }); return; } catch (e) { /* Fallback */ }
  }
  // Fallback: einzeln herunterladen
  files.forEach(f => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
  });
  uploadStatus.textContent = "⬇️ Als Dateien geladen – im Teilen-Dialog „Zu Album hinzufügen“ möglich.";
}

btnShare.onclick = shareToAlbum;
btnDownload.onclick = () => {
  burstFiles().forEach(f => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
  });
};
btnRetake.onclick = () => { previewWrap.hidden = true; burstBlobs = []; };
btnKeep.onclick = async () => {
  if (!API) { shareToAlbum(); return; }  // ohne Server: direkt teilen
  previewWrap.hidden = true;
  const blobs = burstBlobs.filter(Boolean);
  burstBlobs = [];
  uploadStatus.textContent = "";
  let ok = 0;
  for (const b of blobs) { if (await upload(b)) ok++; }
  uploadStatus.textContent = ok > 0
    ? `✅ ${ok} Foto(s) auf dem Server – Freigabe in der Review-Ansicht.`
    : "⚠️ Upload fehlgeschlagen";
};

/* ---------- Filter ---------- */
function applyFilter() {
  if (currentFilter === "normal") return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    let nr = r, ng = g, nb = b;
    switch (currentFilter) {
      case "sw": { const v = 0.299 * r + 0.587 * g + 0.114 * b; nr = ng = nb = v; break; }
      case "sepia": nr = r * 0.393 + g * 0.769 + b * 0.189; ng = r * 0.349 + g * 0.686 + b * 0.168; nb = r * 0.272 + g * 0.534 + b * 0.131; break;
      case "vintage": nr = r * 0.9 + 40; ng = g * 0.8 + 25; nb = b * 0.6 + 10; break;
      case "cool": nr = r * 0.85; ng = g * 0.95; nb = Math.min(255, b * 1.15 + 10); break;
      case "warm": nr = Math.min(255, r * 1.12 + 12); ng = g * 0.98; nb = b * 0.82; break;
      case "kontrast": { const f = 1.5; nr = (r - 128) * f + 128; ng = (g - 128) * f + 128; nb = (b - 128) * f + 128; break; }
    }
    d[i] = Math.min(255, Math.max(0, nr));
    d[i + 1] = Math.min(255, Math.max(0, ng));
    d[i + 2] = Math.min(255, Math.max(0, nb));
  }
  ctx.putImageData(img, 0, 0);
}

/* ---------- Rahmen ---------- */
function applyFrame(w, h) {
  const pad = Math.round(w * 0.035);
  const styles = {
    party: { c1: "#ff2d78", c2: "#ffd23f", text: "🎉 PARTY! 🎉", tc: "#ffffff" },
    gold:  { c1: "#d4af37", c2: "#f7e08b", text: "★ ★ ★", tc: "#7a5c00" },
    retro: { c1: "#3a2e2e", c2: "#c9b18c", text: "since today", tc: "#e8dcc8" },
    rosa:  { c1: "#ff8fb3", c2: "#ffd1e0", text: "♥ ♥ ♥", tc: "#a3004f" }
  };
  if (currentFrame === "none" || !styles[currentFrame]) return;
  const s = styles[currentFrame];
  ctx.fillStyle = s.c1; ctx.fillRect(0, 0, w, pad); ctx.fillRect(0, h - pad, w, pad);
  ctx.fillRect(0, 0, pad, h); ctx.fillRect(w - pad, 0, pad, h);
  ctx.fillStyle = s.c2; ctx.fillRect(pad, pad, w - 2 * pad, 4); ctx.fillRect(pad, h - pad - 4, w - 2 * pad, 4);
  ctx.fillStyle = s.tc;
  ctx.font = `bold ${Math.round(pad * 0.55)}px sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(s.text, w / 2, pad / 2);
  ctx.fillText(s.text, w / 2, h - pad / 2);
}

/* ---------- Sticker ---------- */
function applyStickers(w, h, shotIndex = 0) {
  if (!stickerSet.length) return;
  const size = Math.round(w * 0.09);
  ctx.font = `${size}px sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const spots = [
    [0.15, 0.18], [0.85, 0.18], [0.15, 0.82], [0.85, 0.82], [0.5, 0.12],
    [0.5, 0.88], [0.08, 0.5], [0.92, 0.5], [0.3, 0.85], [0.7, 0.85]
  ];
  const jitter = (shotIndex * 0.03) % 0.06;
  stickerSet.forEach((s, i) => {
    const [x, y] = spots[i % spots.length];
    ctx.fillText(s, w * ((x + jitter) % 1), h * ((y + jitter) % 1));
  });
}

/* ---------- Optionaler Server-Upload ---------- */
async function upload(blob) {
  const name = new Date().toISOString().replace(/[:.]/g, "-") + ".jpg";
  try {
    const res = await fetch(API + "/api/photo", {
      method: "POST",
      headers: { "Content-Type": "image/jpeg", "X-Filename": name },
      body: blob
    });
    const data = await res.json();
    return !!data.ok;
  } catch (e) {
    return false;
  }
}

/* ---------- Info ---------- */
async function loadInfo() {
  const galleryUrl = location.origin + "/gallery.html";
  el("galleryUrl").textContent = galleryUrl;
  // Optionaler oeffentlicher Album-Link (config.js -> albumUrl)
  if (window.FOTOBOX && window.FOTOBOX.albumUrl) {
    el("albumLinkRow").hidden = false;
    el("albumLinkBtn").href = window.FOTOBOX.albumUrl;
    el("albumUrlText").textContent = window.FOTOBOX.albumUrl;
  }
  if (window.QRCode) {
    el("qr").innerHTML = "";
    new QRCode(el("qr"), { text: galleryUrl, width: 140, height: 140 });
  }
  if (!API) {
    el("statusDot").className = "dot on";
    el("statusText").textContent = "GitHub-Pages-Modus – Fotos per „Teilen“ ins Album (kein Server nötig)";
    btnKeep.hidden = true;
    return;
  }
  try {
    const res = await fetch(API + "/api/config");
    const cfg = await res.json();
    el("albumName").textContent = "„" + cfg.album + "“";
    el("statusDot").className = "dot on";
    el("statusText").textContent = "Server verbunden – Album „" + cfg.album + "“, Galerie & Review aktiv";
    btnKeep.hidden = false;
  } catch (e) {
    el("statusDot").className = "dot off";
    el("statusText").textContent = "Server nicht erreichbar (config.js) – Teilen-Modus aktiv";
    btnKeep.hidden = true;
  }
}
loadInfo();
setInterval(loadInfo, 15000);
