/* 🎉 Fotobox – minimal: Live-Selfview, 3er-Serie (je 3 s Abstand) als ein
   Filmstreifen-Bild, lokaler Zwischenspeicher (IndexedDB), 1-Tap-Teilen. */
"use strict";

const video = document.getElementById("video");
const el = (id) => document.getElementById(id);
const btnShoot = el("btnShoot"), btnCamera = el("btnCamera"), btnStartCam = el("btnStartCam");
const countdownEl = el("countdown"), flashEl = el("flash"), camOff = el("camOff");
const previewWrap = el("previewWrap"), previewGrid = el("previewGrid");
const btnRetake = el("btnRetake"), btnShare = el("btnShare");
const uploadStatus = el("uploadStatus");

let stream = null;
let facing = "user";
let busy = false;
let stripBlob = null;

const BURST_COUNT = 3;
const BURST_GAP = 3000;   // 3 Sekunden zwischen den Aufnahmen
const COUNTDOWN = 3;      // Sekunden vor der ersten Aufnahme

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
    video.classList.toggle("mirrored", facing === "user"); // Selfie-Spiegel nur vorne
    el("liveBadge").hidden = false;
    camOff.hidden = true;
    camOff.style.display = "none";
    btnShoot.disabled = false;
    el("statusText").textContent = "Live – du siehst dich selbst";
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

/* ---------- Countdown (fest 3 s) → 3er-Serie ---------- */
btnShoot.onclick = () => {
  if (busy) return;
  busy = true;
  let i = COUNTDOWN;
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

async function runBurst() {
  const shots = [];
  const burstLabel = el("burstLabel");
  burstLabel.hidden = false;
  for (let k = 0; k < BURST_COUNT; k++) {
    burstLabel.textContent = `📸 ${k + 1}/${BURST_COUNT}`;  // Live-View bleibt sichtbar
    const shot = drawShot();
    if (shot) shots.push(shot);
    flashEl.hidden = false;
    beep(1500, 0.06);
    setTimeout(() => { flashEl.hidden = true; }, 100);
    if (k < BURST_COUNT - 1) await new Promise(r => setTimeout(r, BURST_GAP)); // 3 s Pause
  }
  burstLabel.hidden = true;

  const strip = composeFilmstrip(shots);
  stripBlob = null;
  if (strip) {
    strip.toBlob(b => {
      if (b) {
        stripBlob = b;
        // dauerhaft lokal speichern (IndexedDB – überlebt Seiten-Reload)
        saveLocal(b);
        previewGrid.innerHTML = "";
        const img = document.createElement("img");
        img.src = URL.createObjectURL(b);
        img.className = "preview-thumb strip";
        previewGrid.appendChild(img);
        previewWrap.hidden = false;
        uploadStatus.textContent = "💾 im Archiv – und bereit zum Teilen";
        btnShare.classList.add("pulse");
      }
      busy = false;
    }, "image/jpeg", 0.92);
  } else {
    busy = false;
  }
}

function drawShot() {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.save();
  if (facing === "user") { x.translate(w, 0); x.scale(-1, 1); } // Selfie ent-spiegeln
  x.drawImage(video, 0, 0, w, h);
  x.restore();
  return c;
}

/* ---------- Filmstreifen (ein Bild mit 3 Feldern) ---------- */
function composeFilmstrip(shots) {
  if (!shots.length) return null;
  const panelH = 720;
  const margin = 28, gap = 18, holeBand = 34;
  const panels = shots.map(s => ({ img: s, pw: Math.round(panelH * s.width / s.height) }));
  const totalW = panels.reduce((a, p) => a + p.pw, 0) + gap * (panels.length - 1) + 2 * margin;
  const totalH = panelH + 2 * holeBand + 16;
  const c = document.createElement("canvas");
  c.width = totalW; c.height = totalH;
  const x = c.getContext("2d");
  x.fillStyle = "#141118";
  x.fillRect(0, 0, totalW, totalH);
  x.fillStyle = "#f5f2ff";
  const holeW = 20, holeH = 12, holeGap = 16;
  for (let hx = margin; hx + holeW <= totalW - margin; hx += holeW + holeGap) {
    roundRect(x, hx, 11, holeW, holeH, 3); x.fill();
    roundRect(x, hx, totalH - 11 - holeH, holeW, holeH, 3); x.fill();
  }
  let px = margin;
  const py = holeBand + 8;
  panels.forEach(p => {
    x.drawImage(p.img, px, py, p.pw, panelH);
    x.strokeStyle = "#3a3344"; x.lineWidth = 2;
    x.strokeRect(px + 1, py + 1, p.pw - 2, panelH - 2);
    px += p.pw + gap;
  });
  x.fillStyle = "#ffd23f";
  x.font = "bold 22px -apple-system, sans-serif";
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

/* ---------- lokales Archiv (IndexedDB, reload-sicher) ---------- */
async function saveLocal(blob) {
  try {
    await FotoDB.save(blob);
    updateArchivCount();
  } catch (e) {
    uploadStatus.textContent = "⚠️ lokal speichern fehlgeschlagen (Privatmodus?) – Teilen/Download nutzen.";
  }
}
async function updateArchivCount() {
  try {
    const items = await FotoDB.all();
    el("archivCount").textContent = "💾 Archiv: " + items.length;
  } catch (e) { /* Zähler optional */ }
}
updateArchivCount();

/* ---------- Teilen (1 Tap) ---------- */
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
  // kein title/text mitgeben – sonst zeigt iOS „Zu ‚Fotos‘ hinzufügen“ nicht an
  if (navigator.share && navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      uploadStatus.textContent = "👍 Geteilt – im Menü „Zu ‚Fotos‘ hinzufügen“ tippen (1 Tap).";
      return;
    } catch (e) { if (e && e.name === "AbortError") return; }
  }
  // Fallback: Download (liegt dann in „Dateien“)
  files.forEach(f => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
  });
  uploadStatus.textContent = "⬇️ Als Datei geladen (in „Dateien“).";
}

btnShare.onclick = shareStrip;
btnRetake.onclick = () => { previewWrap.hidden = true; stripBlob = null; btnShare.classList.remove("pulse"); };

/* ---------- Album-Link + QR (optional via config.js) ---------- */
function loadInfo() {
  const url = (window.FOTOBOX && window.FOTOBOX.albumUrl) || location.origin + "/";
  if (window.FOTOBOX && window.FOTOBOX.albumUrl) {
    el("albumLinkRow").hidden = false;
    el("albumLinkBtn").href = url;
  }
  if (window.QRCode) {
    el("qr").innerHTML = "";
    new QRCode(el("qr"), { text: url, width: 140, height: 140 });
  }
}
loadInfo();
