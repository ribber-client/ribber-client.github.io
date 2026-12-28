"use strict";
/* Aus ribber\web\skins.js übernommen (werkzeuge\website_aktualisieren.py), hier nicht ändern. */

/* ---------- Mathe (4×4-Matrizen spaltenweise wie in WebGL) ---------- */
const M4 = {
  ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mal(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  },
  versch(x, y, z) { const m = M4.ident(); m[12] = x; m[13] = y; m[14] = z; return m; },
  rotX(w) { const c = Math.cos(w), s = Math.sin(w); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  rotY(w) { const c = Math.cos(w), s = Math.sin(w); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  rotZ(w) { const c = Math.cos(w), s = Math.sin(w); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
  },
  inv(a) {
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return M4.ident();
    det = 1 / det;
    return new Float32Array([
      (a11 * b11 - a12 * b10 + a13 * b09) * det, (a02 * b10 - a01 * b11 - a03 * b09) * det,
      (a31 * b05 - a32 * b04 + a33 * b03) * det, (a22 * b04 - a21 * b05 - a23 * b03) * det,
      (a12 * b08 - a10 * b11 - a13 * b07) * det, (a00 * b11 - a02 * b08 + a03 * b07) * det,
      (a32 * b02 - a30 * b05 - a33 * b01) * det, (a20 * b05 - a22 * b02 + a23 * b01) * det,
      (a10 * b10 - a11 * b08 + a13 * b06) * det, (a01 * b08 - a00 * b10 - a03 * b06) * det,
      (a30 * b04 - a31 * b02 + a33 * b00) * det, (a21 * b02 - a20 * b04 - a23 * b00) * det,
      (a11 * b07 - a10 * b09 - a12 * b06) * det, (a00 * b09 - a01 * b07 + a02 * b06) * det,
      (a31 * b01 - a30 * b03 - a32 * b00) * det, (a20 * b03 - a21 * b01 + a22 * b00) * det]);
  },
  punkt(m, p) {
    const [x, y, z] = p;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w];
  },
  richtung(m, d) {
    return [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];
  },
};

/* ---------- Spielermodell ---------- */
// Figur schaut nach +z, ihre rechte Seite liegt bei −x (wie im Spiel). 1 Einheit = 1 Skin-Pixel.
const FLAECHEN = ["oben", "unten", "rechts", "vorne", "links", "hinten"];
const TEIL_NAME = { kopf: "Kopf", koerper: "Körper", armR: "Rechter Arm", armL: "Linker Arm", beinR: "Rechtes Bein", beinL: "Linkes Bein" };

function skinTeile(slim) {
  const a = slim ? 3 : 4;
  return [
    { id: "kopf", min: [-4, 24, -4], gr: [8, 8, 8], uv: [0, 0], uv2: [32, 0], dick: 0.5, dreh: [0, 24, 0] },
    { id: "koerper", min: [-4, 12, -2], gr: [8, 12, 4], uv: [16, 16], uv2: [16, 32], dick: 0.25, dreh: [0, 12, 0] },
    { id: "armR", min: [-4 - a, 12, -2], gr: [a, 12, 4], uv: [40, 16], uv2: [40, 32], dick: 0.25, dreh: [-5, 22, 0] },
    { id: "armL", min: [4, 12, -2], gr: [a, 12, 4], uv: [32, 48], uv2: [48, 48], dick: 0.25, dreh: [5, 22, 0] },
    { id: "beinR", min: [-4, 0, -2], gr: [4, 12, 4], uv: [0, 16], uv2: [0, 32], dick: 0.25, dreh: [-2, 12, 0] },
    { id: "beinL", min: [0, 0, -2], gr: [4, 12, 4], uv: [16, 48], uv2: [0, 48], dick: 0.25, dreh: [2, 12, 0] },
  ];
}

// Alle 72 Flächen (6 Teile × innen/außen × 6 Seiten): Rechteck in der Textur (r) und Lage im Raum
// (o = Ecke des Texels 0/0, a = Richtung der Texturspalten, b = Richtung der Zeilen, n = Normale).
function skinFlaechen(slim) {
  const liste = [];
  skinTeile(slim).forEach((t, ti) => {
    for (const aussen of [false, true]) {
      const e = aussen ? t.dick : 0;
      const [w, h, d] = t.gr;
      const [u, v] = aussen ? t.uv2 : t.uv;
      const x0 = t.min[0] - e, y0 = t.min[1] - e, z0 = t.min[2] - e;
      const x1 = t.min[0] + w + e, y1 = t.min[1] + h + e, z1 = t.min[2] + d + e;
      const W = x1 - x0, H = y1 - y0, D = z1 - z0;
      const def = {
        oben: { r: [u + d, v, w, d], o: [x0, y1, z0], a: [W, 0, 0], b: [0, 0, D], n: [0, 1, 0] },
        unten: { r: [u + d + w, v, w, d], o: [x0, y0, z0], a: [W, 0, 0], b: [0, 0, D], n: [0, -1, 0] },
        rechts: { r: [u, v + d, d, h], o: [x0, y1, z0], a: [0, 0, D], b: [0, -H, 0], n: [-1, 0, 0] },
        vorne: { r: [u + d, v + d, w, h], o: [x0, y1, z1], a: [W, 0, 0], b: [0, -H, 0], n: [0, 0, 1] },
        links: { r: [u + d + w, v + d, d, h], o: [x1, y1, z1], a: [0, 0, -D], b: [0, -H, 0], n: [1, 0, 0] },
        hinten: { r: [u + 2 * d + w, v + d, w, h], o: [x1, y1, z0], a: [-W, 0, 0], b: [0, -H, 0], n: [0, 0, -1] },
      };
      for (const f of FLAECHEN) liste.push({ teil: ti, teilId: t.id, aussen, name: f, box: [x0, y0, z0, x1, y1, z1], ...def[f] });
    }
  });
  return liste;
}

// Welcher Texel gehört zu welcher Fläche, und welcher Texel ist sein Spiegelbild (links ↔ rechts)?
const KARTEN = {};
function skinKarte(slim) {
  const k = slim ? "slim" : "classic";
  if (KARTEN[k]) return KARTEN[k];
  const fl = skinFlaechen(slim);
  const flaeche = new Int16Array(64 * 64).fill(-1);
  const lage = new Map();
  const punkte = [];
  const rund = (x) => Math.sign(x) * Math.round(Math.abs(x) * 64);
  const schluessel = (p, n, aussen) => `${aussen ? 1 : 0}|${p.map(rund).join(",")}|${n.map((x) => x || 0).join(",")}`;
  fl.forEach((f, fi) => {
    const [ru, rv, rw, rh] = f.r;
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
      const idx = (rv + j) * 64 + ru + i;
      flaeche[idx] = fi;
      const p = [0, 1, 2].map((q) => f.o[q] + (f.a[q] * (i + 0.5)) / rw + (f.b[q] * (j + 0.5)) / rh);
      lage.set(schluessel(p, f.n, f.aussen), idx);
      punkte.push([idx, p, f]);
    }
  });
  const spiegel = new Int16Array(64 * 64).fill(-1);
  for (const [idx, p, f] of punkte) {
    const m = lage.get(schluessel([-p[0], p[1], p[2]], [-f.n[0], f.n[1], f.n[2]], f.aussen));
    if (m !== undefined) spiegel[idx] = m;
  }
  return (KARTEN[k] = { fl, flaeche, spiegel });
}

// Posen: Arme/Beine schwingen um x (vor/zurück) und spreizen um z
const STAND = { armR: 0.08, armL: -0.08, beinR: -0.06, beinL: 0.06, armRZ: -0.06, armLZ: 0.06 };
const MAL_POSE = { armRZ: -0.2, armLZ: 0.2, beinRZ: -0.05, beinLZ: 0.05 };
function laufPose(t) {
  const s = Math.sin(t * 3.4) * 0.6;
  return { armR: s, armL: -s, beinR: -s * 0.9, beinL: s * 0.9, armRZ: -0.05, armLZ: 0.05, kopfYaw: Math.sin(t * 0.8) * 0.14, kopfPitch: Math.sin(t * 1.3) * 0.04 };
}

/* ---------- WebGL-Zeichner ---------- */
const SKIN_VS = `
attribute vec3 a_pos; attribute vec2 a_uv; attribute vec3 a_n; attribute vec2 a_info; attribute vec4 a_rand;
uniform mat4 u_proj; uniform mat4 u_view; uniform mat4 u_teile[6];
varying vec2 v_uv; varying float v_hell; varying float v_aussen; varying vec4 v_rand;
void main() {
  mat4 m = u_teile[int(a_info.x + 0.5)];
  vec4 p = u_view * m * vec4(a_pos, 1.0);
  vec3 n = normalize((u_view * m * vec4(a_n, 0.0)).xyz);
  v_hell = 0.5 + 0.5 * max(dot(n, normalize(vec3(-0.35, 0.55, 0.78))), 0.0);
  v_uv = a_uv; v_aussen = a_info.y; v_rand = a_rand;
  gl_Position = u_proj * p;
}`;
const SKIN_FS = `
precision highp float;
uniform sampler2D u_tex; uniform float u_aussenAlpha; uniform vec4 u_mark; // Mauszeiger: x, y, Breite, Höhe (0 = keiner)
varying vec2 v_uv; varying float v_hell; varying float v_aussen; varying vec4 v_rand;
void main() {
  vec2 uv = clamp(v_uv, v_rand.xy, v_rand.zw); // die Kantenglättung greift sonst auf das Bild daneben über
  vec4 c = texture2D(u_tex, uv);
  vec2 t = floor(uv * 64.0) - u_mark.xy;
  bool markiert = u_mark.z > 0.5 && t.x >= 0.0 && t.y >= 0.0 && t.x < u_mark.z && t.y < u_mark.w;
  if (v_aussen > 0.5) {
    if (c.a < 0.1) { if (!markiert) discard; c = vec4(1.0, 1.0, 1.0, 0.5); }
    else c.a *= u_aussenAlpha;
  } else c.a = 1.0;
  vec3 f = c.rgb * v_hell;
  if (markiert) f = mix(f, vec3(1.0), 0.5);
  gl_FragColor = vec4(f, c.a);
}`;

class SkinGL {
  constructor(canvas, { erhalten = false, groesse = null } = {}) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: erhalten }); // so mischt zeichne()
    if (!gl) throw new Error("WebGL fehlt");
    this.canvas = canvas;
    this.gl = gl;
    this.groesse = groesse;
    this.kamera = { yaw: 0.55, pitch: 0.16, zoom: 1 };
    this.pose = STAND;
    this.slim = null;
    this.hatTextur = false;
    this.versteckt = new Set(); // Körperteile, die gerade ausgeblendet sind
    this.quelle = null;
    this.letzte = {};
    // Nach Standby oder wenn Minecraft die Grafik braucht, kann Windows die Zeichenfläche wegnehmen
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => {
      this.verloren = false;
      this.aufbauen();
      const slim = this.slim;
      this.slim = null;
      if (slim !== null) this.modell(slim);
      if (this.quelle) this.textur(this.quelle);
      this.zeichne(this.letzte);
    });
    this.aufbauen();
  }

  aufbauen() {
    const gl = this.gl;
    this.fassung = (this.fassung || 0) + 1; // wer noch auf dieser Fläche zeichnet, merkt daran, dass alles neu ist
    this.programm = this.programmBauen(SKIN_VS, SKIN_FS);
    this.ort = {};
    for (const n of ["u_proj", "u_view", "u_teile", "u_tex", "u_aussenAlpha", "u_mark"]) this.ort[n] = gl.getUniformLocation(this.programm, n);
    this.puffer = gl.createBuffer();
    this.binden();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(this.ort.u_tex, 0);
  }

  programmBauen(ecken, punkte) {
    const gl = this.gl;
    const p = gl.createProgram();
    for (const [typ, text] of [[gl.VERTEX_SHADER, ecken], [gl.FRAGMENT_SHADER, punkte]]) {
      const s = gl.createShader(typ);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  // Programm und Puffer der Figur einstellen (am Anfang und nachdem jemand anderes gezeichnet hat)
  binden() {
    const gl = this.gl;
    gl.useProgram(this.programm);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer);
    for (const [name, anzahl, versatz] of [["a_pos", 3, 0], ["a_uv", 2, 12], ["a_n", 3, 20], ["a_info", 2, 32], ["a_rand", 4, 40]]) {
      const ort = gl.getAttribLocation(this.programm, name);
      gl.enableVertexAttribArray(ort);
      gl.vertexAttribPointer(ort, anzahl, gl.FLOAT, false, 56, versatz);
    }
  }

  modell(slim) {
    if (this.slim === slim) return;
    this.slim = slim;
    this.teile = skinTeile(slim);
    this.fl = skinFlaechen(slim);
    const eps = 0.01;
    const daten = [];
    const reihen = [this.fl.filter((f) => !f.aussen), this.fl.filter((f) => f.aussen)];
    for (const liste of reihen) for (const f of liste) {
      const [ru, rv, rw, rh] = f.r;
      const u0 = (ru + eps) / 64, u1 = (ru + rw - eps) / 64, v0 = (rv + eps) / 64, v1 = (rv + rh - eps) / 64;
      const p = (s, t) => [0, 1, 2].map((q) => f.o[q] + f.a[q] * s + f.b[q] * t);
      const ecke = (s, t, u, v) => daten.push(...p(s, t), u, v, ...f.n, f.teil, f.aussen ? 1 : 0, u0, v0, u1, v1);
      ecke(0, 0, u0, v0); ecke(1, 0, u1, v0); ecke(1, 1, u1, v1);
      ecke(0, 0, u0, v0); ecke(1, 1, u1, v1); ecke(0, 1, u0, v1);
    }
    this.anzahl = reihen[0].length * 6;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(daten), gl.STATIC_DRAW);
    // Quader für die Treffersuche (je Teil innen + außen)
    this.boxen = [];
    for (const f of this.fl) if (f.name === "oben") this.boxen.push({ teil: f.teil, aussen: f.aussen, box: f.box });
  }

  textur(quelle) {
    const gl = this.gl;
    this.quelle = quelle;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
    this.hatTextur = true;
  }

  groesseAnpassen() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const [w, h] = this.groesse || [Math.round(this.canvas.clientWidth * dpr), Math.round(this.canvas.clientHeight * dpr)];
    if (w && h && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  matrizen() {
    const { width: w, height: h } = this.canvas;
    const k = this.kamera;
    this.proj = M4.persp(0.52, w / Math.max(h, 1), 4, 400);
    this.view = M4.mal(M4.versch(0, 0, -70 / k.zoom), M4.mal(M4.rotX(k.pitch), M4.mal(M4.rotY(k.yaw), M4.versch(0, -(k.y ?? 16.5), 0))));
    this.teilM = this.teile.map((t) => this.teilMatrix(t, this.pose || {}));
  }

  /** Lage eines Körperteils in einer Haltung. */
  teilMatrix(t, p) {
    let r = M4.ident();
    if (t.id === "kopf") r = M4.mal(M4.rotY(p.kopfYaw || 0), M4.rotX(p.kopfPitch || 0));
    else if (t.id !== "koerper") r = M4.mal(M4.rotZ(p[t.id + "Z"] || 0), M4.rotX(p[t.id] || 0));
    const [x, y, z] = t.dreh;
    return M4.mal(M4.versch(x, y, z), M4.mal(r, M4.versch(-x, -y, -z)));
  }

  zeichne({ aussenAlpha = 1, mark = null } = {}) {
    const gl = this.gl;
    this.letzte = { aussenAlpha, mark };
    if (this.verloren) return;
    this.groesseAnpassen();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.hatTextur || this.slim === null) return;
    this.matrizen();
    const teile = new Float32Array(16 * 6);
    this.teilM.forEach((m, i) => teile.set(m, i * 16));
    gl.uniformMatrix4fv(this.ort.u_proj, false, this.proj);
    gl.uniformMatrix4fv(this.ort.u_view, false, this.view);
    gl.uniformMatrix4fv(this.ort.u_teile, false, teile);
    gl.uniform4f(this.ort.u_mark, ...(mark || [0, 0, 0, 0]));
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const teil = this.anzahl / this.teile.length; // Ecken je Körperteil
    const reihe = (ab) => {
      if (!this.versteckt.size) return gl.drawArrays(gl.TRIANGLES, ab, this.anzahl);
      this.teile.forEach((t, i) => { if (!this.versteckt.has(t.id)) gl.drawArrays(gl.TRIANGLES, ab + i * teil, teil); });
    };
    gl.uniform1f(this.ort.u_aussenAlpha, 1);
    gl.depthMask(true);
    reihe(0);
    if (aussenAlpha > 0) {
      gl.uniform1f(this.ort.u_aussenAlpha, aussenAlpha);
      gl.depthMask(aussenAlpha >= 1);
      reihe(this.anzahl);
      gl.depthMask(true);
    }
    if (this.danach) { // Cosmetics (cosmetics.js)
      this.danach();
      this.binden();
    }
  }

  // Welcher Texel liegt unter dem Punkt (px/py in CSS-Pixeln)? aussen = nur äußere Schicht, sonst nur innere.
  treffer(px, py, aussen) {
    if (!this.proj || this.slim === null) return null;
    const rand = this.canvas.getBoundingClientRect();
    const x = (px / rand.width) * 2 - 1, y = 1 - (py / rand.height) * 2;
    const inv = M4.inv(M4.mal(this.proj, this.view));
    const nah = M4.punkt(inv, [x, y, -1]), fern = M4.punkt(inv, [x, y, 1]);
    const d0 = [fern[0] - nah[0], fern[1] - nah[1], fern[2] - nah[2]];
    let best = null;
    for (const b of this.boxen) {
      if (b.aussen !== aussen || this.versteckt.has(this.teile[b.teil].id)) continue;
      const mi = M4.inv(this.teilM[b.teil]);
      const o = M4.punkt(mi, nah), d = M4.richtung(mi, d0);
      const t = strahlBox(o, d, b.box);
      if (t && (!best || t.t < best.t)) best = { ...t, o, d, b };
    }
    if (!best) return null;
    const name = [["rechts", "links"], ["unten", "oben"], ["hinten", "vorne"]][best.achse][best.seite > 0 ? 1 : 0];
    const fi = this.fl.findIndex((f) => f.teil === best.b.teil && f.aussen === aussen && f.name === name);
    const f = this.fl[fi];
    const p = [0, 1, 2].map((q) => best.o[q] + best.d[q] * best.t - f.o[q]);
    const anteil = (achse) => (p[0] * achse[0] + p[1] * achse[1] + p[2] * achse[2]) / (achse[0] ** 2 + achse[1] ** 2 + achse[2] ** 2);
    const [ru, rv, rw, rh] = f.r;
    const i = Math.min(rw - 1, Math.max(0, Math.floor(anteil(f.a) * rw)));
    const j = Math.min(rh - 1, Math.max(0, Math.floor(anteil(f.b) * rh)));
    return { fi, x: ru + i, y: rv + j };
  }
}

function strahlBox(o, d, b) {
  let tmin = -Infinity, tmax = Infinity, achse = -1, seite = 0;
  for (let k = 0; k < 3; k++) {
    const lo = b[k], hi = b[k + 3];
    if (Math.abs(d[k]) < 1e-12) {
      if (o[k] < lo || o[k] > hi) return null;
      continue;
    }
    let t1 = (lo - o[k]) / d[k], t2 = (hi - o[k]) / d[k], s = -1;
    if (t1 > t2) { [t1, t2] = [t2, t1]; s = 1; }
    if (t1 > tmin) { tmin = t1; achse = k; seite = s; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (tmax < 0 || achse < 0 || tmin < 0) return null;
  return { t: tmin, achse, seite };
}

const hexZuRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbZuHex = (r, g, b) => "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");

// Eigene Grundfigur (kein Mojang-Skin): Kapuzenpulli in Ribber-Blau, dunkle Hose, helle Schuhe.
// Farben sind austauschbar – „Bild → Skin“ füllt damit auf, was im Bild nicht zu sehen ist.
const FIGUR_FARBEN = { haut: [224, 172, 138], haare: [74, 48, 32], augen: [44, 72, 140], oberteil: [61, 111, 224], hose: [58, 63, 75], schuhe: [232, 234, 238] };
function grundfigurDaten(farben = {}, slim = false) {
  const daten = new Uint8ClampedArray(64 * 64 * 4);
  const karte = skinKarte(slim);
  let saat = 1337;
  const zufall = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };
  const { haut, haare, augen, oberteil: pulli, hose, schuhe: schuh } = { ...FIGUR_FARBEN, ...farben };
  const mal = (f, r, g = r, b = r) => [f[0] * r, f[1] * g, f[2] * b];
  const pulliD = farben.oberteil ? mal(pulli, 0.77) : [44, 82, 176], hoseD = farben.hose ? mal(hose, 0.77) : [44, 48, 58];
  const sohle = farben.schuhe ? mal(schuh, 0.65) : [150, 154, 164], mund = farben.haut ? mal(haut, 0.79, 0.6, 0.68) : [176, 104, 96];
  const weiss = [246, 246, 248];
  for (let idx = 0; idx < 64 * 64; idx++) {
    const fi = karte.flaeche[idx];
    if (fi < 0) continue;
    const f = karte.fl[fi];
    if (f.aussen) continue;
    const i = (idx % 64) - f.r[0], j = Math.floor(idx / 64) - f.r[1];
    let farbe = haut;
    if (f.teilId === "kopf") {
      if (f.name === "oben" || f.name === "hinten") farbe = haare;
      else if (f.name === "unten") farbe = haut;
      else if (f.name === "vorne") {
        farbe = haut;
        if (j < 2 || (j === 2 && (i === 0 || i === 7))) farbe = haare;
        if (j === 3 && (i === 1 || i === 2 || i === 5 || i === 6)) farbe = haare.map((v) => v * 0.85);
        if (j === 4) farbe = i === 1 || i === 6 ? weiss : i === 2 || i === 5 ? augen : haut;
        if (j === 5 && (i === 3 || i === 4)) farbe = haut.map((v) => v * 0.9);
        if (j === 6 && (i === 3 || i === 4)) farbe = mund;
      } else farbe = j < 3 || (j === 3 && i < 2) || (f.name === "rechts" ? i < 3 : i > 4) && j < 5 ? haare : haut;
    } else if (f.teilId === "koerper") {
      farbe = pulli;
      if (f.name === "vorne") {
        if ((i === 2 || i === 5) && j < 4) farbe = weiss;
        if (j >= 7 && j <= 9 && i >= 2 && i <= 5) farbe = pulliD;
        if (j >= 10) farbe = pulliD;
      } else if (f.name === "unten" || j >= 10) farbe = pulliD;
      if (f.name === "oben" && j < 2 && i > 1 && i < 6) farbe = pulliD;
    } else if (f.teilId.startsWith("arm")) {
      farbe = f.name === "unten" ? haut : f.name === "oben" ? pulli : j < 9 ? pulli : j === 9 ? pulliD : haut;
    } else {
      farbe = f.name === "unten" ? sohle : f.name === "oben" ? hose : j < 9 ? hose : j === 9 ? hoseD : schuh;
    }
    const s = 1 + (zufall() * 2 - 1) * 0.045;
    daten.set([...farbe.map((v) => Math.max(0, Math.min(255, Math.round(v * s)))), 255], idx * 4);
  }
  return daten;
}

