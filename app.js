/* 🎉 Fotobox – minimal: Live-Selfview (bleibt aktiv), 3er-Serie (je 3 s) als ein
   Filmstreifen-Bild, lokales Archiv (IndexedDB, reload-sicher), 1-Tap-Teilen. */
"use strict";

const video = document.getElementById("video");
const el = (id) => document.getElementById(id);
const btnShoot = el("btnShoot"), btnCamera = el("btnCamera"), btnStartCam = el("btnStartCam");
const camToggle = el("camToggle");
const countdownEl = el("countdown"), flashEl = el("flash"), camOff = el("camOff");
const previewWrap = el("previewWrap"), previewGrid = el("previewGrid");
const btnDiscard = el("btnDiscard"), btnDone = el("btnDone");
const uploadStatus = el("uploadStatus");
const boothView = el("boothView"), archivView = el("archivView");
const btnViewArchiv = el("btnViewArchiv");

let stream = null;
let facing = "user";
let busy = false;
let stripBlob = null;
let lastStripId = null;  // Archiv-ID des zuletzt aufgenommenen Streifens

const BURST_COUNT = 3;
const BURST_GAP = 3000;   // 3 Sekunden zwischen den Aufnahmen
const COUNTDOWN = 5;      // Sekunden vor der ersten Aufnahme

/* ---------- Ansichten umschalten (Kamera-Stream bleibt aktiv!) ---------- */
function showView(name) {
  const archiv = name === "archiv";
  boothView.hidden = archiv;
  archivView.hidden = !archiv;
  btnViewArchiv.textContent = archiv ? "📸 Fotobox" : "💾 Archiv";
  if (archiv) renderArchiv();
}
btnViewArchiv.onclick = () => showView(archivView.hidden ? "archiv" : "booth");
el("archivCount").onclick = (e) => { e.preventDefault(); showView("archiv"); };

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
    camToggle.checked = true;
    btnShoot.disabled = false;
    el("statusText").textContent = "Live – du siehst dich selbst";
  } catch (e) {
    camToggle.checked = false;
    camOff.querySelector("p").textContent = "⚠️ Kamera nicht verfügbar: " + e.message;
    camOff.hidden = false;
    camOff.style.display = "";
    btnShoot.disabled = true;
  }
}
function stopCamera() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  camToggle.checked = false;
  el("liveBadge").hidden = true;
  camOff.querySelector("p").textContent = "📷 Kamera starten";
  camOff.hidden = false;
  camOff.style.display = "";
  btnShoot.disabled = true;
  el("statusText").textContent = "Kamera aus";
}
btnStartCam.onclick = startCamera;
camToggle.onchange = () => { camToggle.checked ? startCamera() : stopCamera(); };
btnCamera.onclick = () => { facing = facing === "user" ? "environment" : "user"; if (stream) startCamera(); };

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
  if (busy || !stream) return;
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

/* Countdown (3-2-1) zwischen den Aufnahmen */
function countdownBreak() {
  return new Promise(res => {
    let n = Math.round(BURST_GAP / 1000); // 3
    countdownEl.hidden = false;
    countdownEl.textContent = n;
    beep(660, 0.1);
    const iv = setInterval(() => {
      n--;
      if (n > 0) { countdownEl.textContent = n; beep(660, 0.1); }
      else { clearInterval(iv); countdownEl.hidden = true; res(); }
    }, 1000);
  });
}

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
    if (k < BURST_COUNT - 1) await countdownBreak(); // 3 s Pause mit Countdown 3-2-1
  }
  burstLabel.hidden = true;

  const strip = composeFilmstrip(shots);
  stripBlob = null;
  if (strip) {
    strip.toBlob(async b => {
      if (b) {
        stripBlob = b;
        lastStripId = await saveLocal(b);   // dauerhaft lokal (IndexedDB)
        previewGrid.innerHTML = "";
        const img = document.createElement("img");
        img.src = URL.createObjectURL(b);
        img.className = "preview-thumb";
        previewGrid.appendChild(img);
        previewWrap.hidden = false;
        uploadStatus.textContent = "💾 im Archiv gespeichert";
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

/* ---------- Filmstreifen: 3 Bilder, nur schmaler weißer Rand ---------- */
function composeFilmstrip(shots) {
  if (!shots.length) return null;
  const panelH = 720;
  const rand = 12;   // schmaler weißer Rand
  const gap = 12;
  const panels = shots.map(s => ({ img: s, pw: Math.round(panelH * s.width / s.height) }));
  const totalW = panels.reduce((a, p) => a + p.pw, 0) + gap * (panels.length - 1) + 2 * rand;
  const totalH = panelH + 2 * rand;
  const c = document.createElement("canvas");
  c.width = totalW; c.height = totalH;
  const x = c.getContext("2d");
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, totalW, totalH);
  let px = rand;
  panels.forEach(p => {
    x.drawImage(p.img, px, rand, p.pw, panelH);
    px += p.pw + gap;
  });
  return c;
}

/* ---------- lokales Archiv (IndexedDB, reload-sicher) ---------- */
async function saveLocal(blob) {
  try {
    const id = await FotoDB.save(blob);
    updateArchivCount();
    renderStrip();
    return id;
  } catch (e) {
    uploadStatus.textContent = "⚠️ lokal speichern fehlgeschlagen (Privatmodus?).";
    return null;
  }
}
async function updateArchivCount() {
  try {
    const items = await FotoDB.all();
    el("archivCount").textContent = "💾 Archiv: " + items.length;
  } catch (e) { /* Zähler optional */ }
}

/* ---------- Streifen in der Hauptansicht (nur ansehen/vergrößern/löschen) ---------- */
async function renderStrip() {
  let items = [];
  try { items = await FotoDB.all(); } catch (e) { /* Privatmodus */ }
  const strip = el("strip");
  strip.hidden = !items.length;
  strip.innerHTML = "";
  items.forEach(entry => {
    const d = document.createElement("div");
    d.className = "sthumb";
    const img = document.createElement("img");
    img.src = URL.createObjectURL(entry.blob);
    img.alt = "Filmstreifen";
    img.onclick = () => openLb(entry, true);
    const del = document.createElement("button");
    del.className = "del";
    del.textContent = "🗑";
    del.title = "Löschen";
    del.onclick = async (e) => {
      e.stopPropagation();
      if (!confirm("Filmstreifen löschen?")) return;
      try { await FotoDB.del(entry.id); } catch (err) {}
      renderStrip();
      if (!archivView.hidden) renderArchiv();
    };
    d.appendChild(img);
    d.appendChild(del);
    strip.appendChild(d);
  });
}

/* ---------- Archiv-Ansicht mit Mehrfachauswahl ---------- */
let currentEntry = null;
let selectMode = false;
const selected = new Set();

function updateSelButton() {
  const b = el("btnMoveSel");
  b.hidden = selected.size === 0;
  b.textContent = `📤 Auswahl in Foto-App (${selected.size})`;
}

async function renderArchiv() {
  let items = [];
  try { items = await FotoDB.all(); } catch (e) { /* Privatmodus */ }
  el("empty").style.display = items.length ? "none" : "block";
  el("archivActions").hidden = !items.length;
  el("btnSelectMode").textContent = selectMode ? "✖ Abbrechen" : "☑ Auswählen";
  const grid = el("grid");
  grid.innerHTML = "";
  items.forEach(entry => {
    const card = document.createElement("div");
    card.className = "card" + (selected.has(entry.id) ? " sel" : "");
    const check = document.createElement("span");
    check.className = "selcheck";
    check.textContent = "✓";
    const img = document.createElement("img");
    img.loading = "lazy";
    img.src = URL.createObjectURL(entry.blob);
    img.onclick = () => {
      if (selectMode) {
        if (selected.has(entry.id)) selected.delete(entry.id);
        else selected.add(entry.id);
        card.classList.toggle("sel", selected.has(entry.id));
        updateSelButton();
      } else {
        openLb(entry, false);
      }
    };
    card.appendChild(img);
    card.appendChild(check);
    grid.appendChild(card);
  });
  updateSelButton();
  updateArchivCount();
}
function fileOf(entry) {
  return new File([entry.blob], `fotobox-filmstreifen-${entry.id}.jpg`, { type: "image/jpeg" });
}
function openLb(entry, fromStrip) {
  currentEntry = entry;
  const f = fileOf(entry);
  el("lightboxImg").src = URL.createObjectURL(entry.blob);
  el("lbDl").href = el("lightboxImg").src;
  el("lbDl").download = f.name;
  // aus dem Streifen der Hauptansicht: kein Senden/Download, nur vergrößern + löschen
  el("lbShare").hidden = !!fromStrip;
  el("lbDl").hidden = !!fromStrip;
  el("lightbox").classList.add("open");
}
el("lbClose").onclick = () => el("lightbox").classList.remove("open");
el("lightbox").onclick = (e) => { if (e.target === el("lightbox")) el("lightbox").classList.remove("open"); };
el("lbShare").onclick = async () => {
  if (!currentEntry) return;
  const files = [fileOf(currentEntry)];
  if (navigator.share && navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); } catch (e) { /* abgebrochen */ }
  }
};
el("lbDel").onclick = async () => {
  if (currentEntry && confirm("Filmstreifen wirklich löschen?")) {
    try { await FotoDB.del(currentEntry.id); } catch (e) {}
    el("lightbox").classList.remove("open");
    renderStrip();
    if (!archivView.hidden) renderArchiv();
  }
};

/* Mehrere Dateien auf einmal teilen (iOS: „Zu ‚Fotos‘ hinzufügen“ nimmt alle) */
async function shareFiles(files) {
  if (!(navigator.share && navigator.canShare && navigator.canShare({ files }))) {
    throw new Error("share-not-possible");
  }
  await navigator.share({ files });  // Abbruch → AbortError
}

async function moveEntriesToPhotos(entries, label) {
  if (!entries.length) return;
  if (!confirm(`${entries.length} ${label} in die Fotos-App verschieben?\nDanach werden sie aus dem Archiv gelöscht.`)) return;
  try {
    await shareFiles(entries.map(fileOf));
  } catch (e) {
    if (e && e.name === "AbortError") return;  // abgebrochen: nichts löschen
    alert("Teilen nicht möglich – bitte einzeln über das Menü verschieben.");
    return;
  }
  for (const entry of entries) {
    try { await FotoDB.del(entry.id); } catch (e) {}
    selected.delete(entry.id);
  }
  renderStrip();
  if (!archivView.hidden) renderArchiv();
  alert("✅ In der Fotos-App – aus dem Archiv entfernt.");
}

el("btnSelectMode").onclick = () => {
  selectMode = !selectMode;
  if (!selectMode) selected.clear();
  renderArchiv();
};
el("btnMoveSel").onclick = async () => {
  let items = [];
  try { items = await FotoDB.all(); } catch (e) {}
  await moveEntriesToPhotos(items.filter(e => selected.has(e.id)), "ausgewählte Filmstreifen");
};
el("btnMoveAll").onclick = async () => {
  let items = [];
  try { items = await FotoDB.all(); } catch (e) {}
  await moveEntriesToPhotos(items, "Filmstreifen");
};

/* ---------- Vorschau: kein Teilen in der Hauptansicht ---------- */
btnDone.onclick = () => { previewWrap.hidden = true; stripBlob = null; lastStripId = null; };
btnDiscard.onclick = async () => {
  // „Verwerfen“: zuletzt aufgenommenen Streifen aus dem Archiv löschen
  if (lastStripId) {
    try { await FotoDB.del(lastStripId); } catch (e) {}
    renderStrip();
  }
  previewWrap.hidden = true;
  stripBlob = null;
  lastStripId = null;
};

/* ---------- Album-Link + QR (nur wenn albumUrl konfiguriert) ---------- */
function loadInfo() {
  const albumUrl = window.FOTOBOX && window.FOTOBOX.albumUrl;
  if (albumUrl) {
    el("albumLinkRow").hidden = false;
    el("albumLinkBtn").href = albumUrl;
    if (window.QRCode) {
      el("qr").hidden = false;
      el("qr").innerHTML = "";
      new QRCode(el("qr"), { text: albumUrl, width: 140, height: 140 });
    }
  }
}
loadInfo();
updateArchivCount();
renderStrip();
