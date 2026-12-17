/* 🎉 Fotobox – Kamera, Live-Selfview, 3er-Serie als Filmstreifen-Bild, Teilen */
"use strict";

// API-Basis (nur optionaler Server-Modus, siehe config.js)
const API = (window.FOTOBOX && window.FOTOBOX.api) || "";

const video = document.getElementById("video");
const canvas = document.getElementById("canvas"); // nur Fallback/ zum Anstoßen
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
let stripBlob = null;   // das eine Filmstreifen-Bild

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

/* ---------- Kamera + Live-Selfview ---------- */
async function startCamera() {
  try {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false
    });
    video.srcObject = stream;
    await video.play();
    // Selfie-Spiegel nur bei Frontkamera – während der Aufnahme sieht man sich selbst
    video.classList.toggle("mirrored", facing === "user");
    el("liveBadge").hidden = false;
    camOff.hidden = true;
    camOff.style.display = "none";  // doppelt hält besser (Cache-sicher)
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

/* ---------- 3er-Serie aufnehmen → ein Filmstreifen ---------- */
async function runBurst() {
  const shots = [];
  const burstLabel = el("burstLabel");
  burstLabel.hidden = false;
  for (let k = 0; k < BURST_COUNT; k++) {
    burstLabel.textContent = `📸 ${k + 1}/${BURST_COUNT}`;   // Live-View bleibt sichtbar
    const shot = drawShot(k);
    if (shot) shots.push(shot);
    flashEl.hidden = false;
    beep(1500, 0.06);
    setTimeout(() => { flashEl.hidden = true; }, 100);
    if (k < BURST_COUNT - 1) await new Promise(r => setTimeout(r, BURST_GAP));
  }
  burstLabel.hidden = true;

  const strip = composeFilmstrip(shots);
  stripBlob = null;
  if (strip) {
    strip.toBlob(b => {
      if (b) {
        stripBlob = b;
        // lokal auf dem Gerät zwischenspeichern (IndexedDB, außerhalb der Fotos-App)
        if (window.FotoDB) FotoDB.save(b).catch(() => {});
        previewGrid.innerHTML = "";
        const img = document.createElement("img");
        img.src = URL.createObjectURL(b);
        img.className = "preview-thumb strip";
        previewGrid.appendChild(img);
        previewWrap.hidden = false;
        uploadStatus.textContent = "";
        btnShare.classList.add("pulse");  // 1 Tap genügt: „Zu ‚Fotos‘ hinzufügen“
      }
      busy = false;
    }, "image/jpeg", 0.92);
  } else {
    busy = false;
  }
}

/* Einzelbild aufnehmen (eigene Canvas, gespiegelt bei Frontkamera) */
function drawShot(shotIndex) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.save();
  if (facing === "user") { x.translate(w, 0); x.scale(-1, 1); }
  x.drawImage(video, 0, 0, w, h);
  x.restore();
  applyFilter(x, w, h);
  applyFrame(x, w, h);
  applyStickers(x, w, h, shotIndex);
  return c;
}

/* ---------- Filmstreifen komponieren (ein einzelnes Bild) ---------- */
function composeFilmstrip(shots) {
  if (!shots.length) return null;
  const panelH = 720;
  const margin = 28, gap = 18, holeBand = 34;       // Lochstreifen oben/unten
  const panels = shots.map(s => ({ img: s, pw: Math.round(panelH * s.width / s.height) }));
  const totalW = panels.reduce((a, p) => a + p.pw, 0) + gap * (panels.length - 1) + 2 * margin;
  const totalH = panelH + 2 * holeBand + 16;
  const c = document.createElement("canvas");
  c.width = totalW; c.height = totalH;
  const x = c.getContext("2d");

  // schwarzer Film
  x.fillStyle = "#141118";
  x.fillRect(0, 0, totalW, totalH);

  // Lochstreifen (weiß)
  x.fillStyle = "#f5f2ff";
  const holeW = 20, holeH = 12, holeGap = 16;
  for (let hx = margin; hx + holeW <= totalW - margin; hx += holeW + holeGap) {
    roundRect(x, hx, 11, holeW, holeH, 3); x.fill();
    roundRect(x, hx, totalH - 11 - holeH, holeW, holeH, 3); x.fill();
  }

  // Bildfelder
  let px = margin;
  const py = holeBand + 8;
  panels.forEach(p => {
    x.drawImage(p.img, px, py, p.pw, panelH);
    x.strokeStyle = "#3a3344";
    x.lineWidth = 2;
    x.strokeRect(px + 1, py + 1, p.pw - 2, panelH - 2);
    px += p.pw + gap;
  });

  // Beschriftung
  x.fillStyle = "#ffd23f";
  x.font = `bold 22px -apple-system, sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText("🎉 FOTOBOX · " + new Date().toLocaleDateString("de-DE"), totalW / 2, totalH - holeBand / 2 - 4);
  return c;
}

function roundRect(x, rx, ry, rw, rh, r) {
  x.beginPath();
  x.moveTo(rx + r, ry);
  x.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
  x.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
  x.arcTo(rx, ry + rh, rx, ry, r);
  x.arcTo(rx, ry, rx + rw, ry, r);
  x.closePath();
}

/* ---------- Teilen / Download / optionaler Server ---------- */
function stripFile() {
  return stripBlob
    ? [new File([stripBlob], `fotobox-filmstreifen-${Date.now()}.jpg`, { type: "image/jpeg" })]
    : [];
}

async function shareStrip() {
  const files = stripFile();
  if (!files.length) return;
  btnShare.classList.remove("pulse");
  uploadStatus.textContent = "";
  // WICHTIG: kein title/text mitgeben – sonst behandelt iOS die Datei als Dokument
  // und „Zu ‚Fotos‘ hinzufügen“ erscheint nicht im Share-Menü.
  if (navigator.share && navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      uploadStatus.textContent = "👍 Geteilt – im Share-Menü „Zu ‚Fotos‘ hinzufügen“ wählen (1 Tap).";
      return;
    } catch (e) { if (e && e.name === "AbortError") return; }
  }
  files.forEach(f => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
  });
  uploadStatus.textContent = "⬇️ Als Datei geladen.";
}

btnShare.onclick = shareStrip;
btnDownload.onclick = () => {
  stripFile().forEach(f => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
  });
};
btnRetake.onclick = () => { previewWrap.hidden = true; stripBlob = null; btnShare.classList.remove("pulse"); };
btnKeep.onclick = async () => {
  if (!API) { shareStrip(); return; }
  previewWrap.hidden = true;
  const blob = stripBlob;
  stripBlob = null;
  if (blob && await upload(blob)) {
    uploadStatus.textContent = "✅ Filmstreifen auf dem Server – Freigabe in der Review-Ansicht.";
  } else {
    uploadStatus.textContent = "⚠️ Upload fehlgeschlagen";
  }
};

/* ---------- Filter (Pixel, läuft in jedem Browser) ---------- */
function applyFilter(x, w, h) {
  if (currentFilter === "normal") return;
  const img = x.getImageData(0, 0, w, h);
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
  x.putImageData(img, 0, 0);
}

/* ---------- Rahmen ---------- */
function applyFrame(x, w, h) {
  const pad = Math.round(w * 0.035);
  const styles = {
    party: { c1: "#ff2d78", c2: "#ffd23f", text: "🎉 PARTY! 🎉", tc: "#ffffff" },
    gold:  { c1: "#d4af37", c2: "#f7e08b", text: "★ ★ ★", tc: "#7a5c00" },
    retro: { c1: "#3a2e2e", c2: "#c9b18c", text: "since today", tc: "#e8dcc8" },
    rosa:  { c1: "#ff8fb3", c2: "#ffd1e0", text: "♥ ♥ ♥", tc: "#a3004f" }
  };
  if (currentFrame === "none" || !styles[currentFrame]) return;
  const s = styles[currentFrame];
  x.fillStyle = s.c1; x.fillRect(0, 0, w, pad); x.fillRect(0, h - pad, w, pad);
  x.fillRect(0, 0, pad, h); x.fillRect(w - pad, 0, pad, h);
  x.fillStyle = s.c2; x.fillRect(pad, pad, w - 2 * pad, 4); x.fillRect(pad, h - pad - 4, w - 2 * pad, 4);
  x.fillStyle = s.tc;
  x.font = `bold ${Math.round(pad * 0.55)}px sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(s.text, w / 2, pad / 2);
  x.fillText(s.text, w / 2, h - pad / 2);
}

/* ---------- Sticker ---------- */
function applyStickers(x, w, h, shotIndex = 0) {
  if (!stickerSet.length) return;
  const size = Math.round(w * 0.09);
  x.font = `${size}px sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle";
  const spots = [
    [0.15, 0.18], [0.85, 0.18], [0.15, 0.82], [0.85, 0.82], [0.5, 0.12],
    [0.5, 0.88], [0.08, 0.5], [0.92, 0.5], [0.3, 0.85], [0.7, 0.85]
  ];
  const jitter = (shotIndex * 0.03) % 0.06;
  stickerSet.forEach((s, i) => {
    const [sx, sy] = spots[i % spots.length];
    x.fillText(s, w * ((sx + jitter) % 1), h * ((sy + jitter) % 1));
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
  if (window.QRCode) {
    el("qr").innerHTML = "";
    new QRCode(el("qr"), { text: galleryUrl, width: 140, height: 140 });
  }
  if (window.FOTOBOX && window.FOTOBOX.albumUrl) {
    el("albumLinkRow").hidden = false;
    el("albumLinkBtn").href = window.FOTOBOX.albumUrl;
    el("albumUrlText").textContent = window.FOTOBOX.albumUrl;
  }
  if (!API) {
    el("statusDot").className = "dot on";
    el("statusText").textContent = "GitHub-Pages-Modus – Filmstreifen per „Teilen“ in die Fotos-App (kein Server nötig)";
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
