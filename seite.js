"use strict";
/* Ribber-Webseite: Schnee, Abdunkeln beim Scrollen, Download-Zähler, Skin-Figur zum Ausprobieren. Die Figur selbst steckt in figur.js. */

const ruhig = matchMedia("(prefers-reduced-motion: reduce)");
const finde = (s) => document.querySelector(s);

/* ---------- Hintergrund ---------- */
addEventListener("scroll", () => {
  document.documentElement.style.setProperty("--tief", (Math.min(1, scrollY / (innerHeight * 0.9)) * 0.42).toFixed(3));
}, { passive: true });

const schnee = { c: finde("#schnee"), an: !ruhig.matches, flocken: [], raf: 0, zeit: 0 };
try { if (localStorage.getItem("schnee") === "aus") schnee.an = false; } catch { /* privates Fenster */ }

function schneeGroesse() {
  const f = Math.min(devicePixelRatio || 1, 1.5);
  schnee.c.width = innerWidth * f;
  schnee.c.height = innerHeight * f;
  const anzahl = Math.round(Math.min(150, (innerWidth * innerHeight) / 11000));
  while (schnee.flocken.length < anzahl) schnee.flocken.push({ x: Math.random(), y: Math.random(), tiefe: Math.random() ** 1.6, phase: Math.random() * 7 });
  schnee.flocken.length = anzahl;
}

function schneien(zeit) {
  schnee.raf = 0;
  if (!schnee.an || document.hidden) return;
  const x = schnee.c.getContext("2d"), { width: b, height: h } = schnee.c, dt = Math.min(0.05, (zeit - schnee.zeit) / 1000 || 0);
  schnee.zeit = zeit;
  x.clearRect(0, 0, b, h);
  x.fillStyle = "#fff";
  for (const f of schnee.flocken) {
    f.y += dt * (0.035 + f.tiefe * 0.075);
    f.x += dt * (0.006 + Math.sin(zeit / 1700 + f.phase) * 0.008);
    if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
    if (f.x > 1.02) f.x = -0.02;
    const g = Math.max(1, Math.round((1 + f.tiefe * 3.4) * (b / innerWidth))); // eckige Flocken, passend zu Blöcken
    x.globalAlpha = 0.25 + f.tiefe * 0.5;
    x.fillRect(Math.round(f.x * b), Math.round(f.y * h), g, g);
  }
  schnee.raf = requestAnimationFrame(schneien);
}

function schneeSchalten(an) {
  schnee.an = an;
  const k = finde("#schneeKnopf");
  k.textContent = an ? "Schnee aus" : "Schnee an";
  k.setAttribute("aria-pressed", String(an));
  if (!an) schnee.c.getContext("2d").clearRect(0, 0, schnee.c.width, schnee.c.height);
  else if (!schnee.raf) schnee.raf = requestAnimationFrame(schneien);
}

schneeGroesse();
schneeSchalten(schnee.an);
addEventListener("resize", schneeGroesse);
document.addEventListener("visibilitychange", () => { if (schnee.an && !schnee.raf) schnee.raf = requestAnimationFrame(schneien); });
finde("#schneeKnopf").addEventListener("click", () => {
  schneeSchalten(!schnee.an);
  try { localStorage.setItem("schnee", schnee.an ? "an" : "aus"); } catch { /* privates Fenster */ }
});

/* ---------- Downloads ---------- */
// GitHub zählt mit, wie oft jede Datei einer Release geladen wurde, hier steht die Summe über alle Versionen.
// data-stand ist die Zahl vom letzten Hochladen, falls GitHub gerade nicht antwortet
(async () => {
  const feld = finde("#zaehler"), zahl = feld.querySelector("b"), schreiben = (n) => { zahl.textContent = Math.round(n).toLocaleString("de-DE"); };
  let summe = Number(feld.dataset.stand);
  try {
    const r = await fetch("https://api.github.com/repos/ribber-client/ribber-client.github.io/releases?per_page=100", { signal: AbortSignal.timeout(6000) });
    if (r.ok) summe = (await r.json()).flatMap((v) => v.assets).reduce((s, d) => s + d.download_count, 0);
  } catch { /* ohne Internet oder zu viele Anfragen */ }
  schreiben(summe);
  feld.hidden = false;
  if (ruhig.matches || summe < 5) return;
  const beginn = performance.now(), schritt = (zeit) => {
    const t = Math.min(1, Math.max(0, zeit - beginn) / 900);
    schreiben(summe * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
})();

/* ---------- Figur ---------- */
const NAMEN = { haut: "Haut", haare: "Haare", augen: "Augen", oberteil: "Oberteil", hose: "Hose", schuhe: "Schuhe" };
const AUSWAHL = {
  haut: ["#f5d0b5", "#e0ac8a", "#c68863", "#a66a45", "#8d5a3b", "#5c3a24"], haare: ["#2b1d14", "#4a3020", "#6b4423", "#b8863b", "#e3c27a", "#1a1a1f", "#a33b22", "#c9ccd2"],
  augen: ["#2c488c", "#3c7a4a", "#5a3a20", "#4a8aa8", "#6a6e76"], oberteil: ["#3d6fe0", "#b8323e", "#2f7a43", "#e8e0d0", "#2a2d35", "#e0a030", "#6a4fb8", "#d9668f", "#3aa3a8"],
  hose: ["#3a3f4b", "#243a5e", "#5c4a36", "#1f2126", "#7a7f8a"], schuhe: ["#e8eaee", "#2a2d35", "#6b4423", "#b8323e"],
};
const farben = Object.fromEntries(Object.entries(FIGUR_FARBEN).map(([k, v]) => [k, rgbZuHex(...v)]));
const figur = { gl: null, ziehen: null, raf: 0, sichtbar: false, ruheBis: 0 };

function figurFaerben() {
  if (!figur.gl) return;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  c.getContext("2d").putImageData(new ImageData(grundfigurDaten(Object.fromEntries(Object.entries(farben).map(([k, f]) => [k, hexZuRgb(f)]))), 64, 64), 0, 0);
  figur.gl.textur(c);
  figurMalen();
}

function figurMalen() { if (!figur.raf) figur.raf = requestAnimationFrame(figurSchleife); }

function figurSchleife(zeit) {
  figur.raf = 0;
  if (!figur.sichtbar || document.hidden) return;
  const bewegt = !ruhig.matches;
  figur.gl.pose = bewegt ? laufPose(zeit / 1300) : STAND;
  if (bewegt && !figur.ziehen && zeit > figur.ruheBis) figur.gl.kamera.yaw = -0.45 + Math.sin(zeit / 2600) * 0.5;
  figur.gl.zeichne();
  if (bewegt) figurMalen();
}

finde("#farben").innerHTML = Object.entries(NAMEN).map(([k, n]) => `<label><input type="color" data-farbe="${k}" value="${farben[k]}">${n}</label>`).join("");
finde("#farben").addEventListener("input", (e) => { farben[e.target.dataset.farbe] = e.target.value; figurFaerben(); });
finde("#zufall").addEventListener("click", () => {
  for (const [k, l] of Object.entries(AUSWAHL)) {
    farben[k] = l[Math.floor(Math.random() * l.length)];
    finde(`[data-farbe="${k}"]`).value = farben[k];
  }
  figurFaerben();
});

(() => {
  const c = finde("#figur");
  try { figur.gl = new SkinGL(c); } catch { c.replaceWith("Dein Browser kann die Figur nicht anzeigen (WebGL fehlt)."); return; }
  figur.gl.kamera = { yaw: -0.45, pitch: 0.1, zoom: 1.02 };
  figur.gl.modell(false);
  figurFaerben();
  c.addEventListener("pointerdown", (e) => { figur.ziehen = e.clientX; c.setPointerCapture(e.pointerId); c.classList.add("ziehen"); });
  c.addEventListener("pointermove", (e) => {
    if (figur.ziehen === null) return;
    figur.gl.kamera.yaw += (e.clientX - figur.ziehen) * 0.012;
    figur.ziehen = e.clientX;
    figur.ruheBis = performance.now() + 2500;
    figurMalen();
  });
  const los = () => { figur.ziehen = null; c.classList.remove("ziehen"); };
  c.addEventListener("pointerup", los);
  c.addEventListener("pointercancel", los);
  new IntersectionObserver(([e]) => { figur.sichtbar = e.isIntersecting; if (figur.sichtbar) figurMalen(); }).observe(c);
  addEventListener("resize", figurMalen);
})();
