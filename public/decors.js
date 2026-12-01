// Plateaux au choix : chaque décor a son propre fond peint, son sol et ses éléments 3D (le décor « Années 70 » est construit dans scene.js).
// buildSet() renvoie les positions des ampoules (animées en rythme par scene.js) et une fonction d'animation propre au décor.
import * as THREE from "three";

const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const vignette = (g, w, h, D, a = 0.85) => { const v = g.createRadialGradient(w / 2, h, h * 0.3, w / 2, h, w * 0.75); v.addColorStop(0, rgba(D.bg, 0)); v.addColorStop(1, rgba(D.bg, a)); g.fillStyle = v; g.fillRect(0, 0, w, h); };
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- fonds peints (plan de 80 × 40 derrière le public) ----------
export function backTex(id, D) {
  const [c, g] = canvas(1024, 512);
  if (id === "disco") {
    const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, D.bg); sky.addColorStop(1, D.back); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 14; i++) { const x = 40 + i * 72, col = D.rays[i % 3]; const gr = g.createLinearGradient(x, 0, x, 512); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.6, rgba(col, 0.35)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - 10, 0, 20, 512); } // colonnes de lumière
    for (let i = 0; i < 260; i++) { g.fillStyle = rgba(i % 5 ? "#ffffff" : D.rays[i % 3], 0.4 + rnd(i) * 0.6); const r = rnd(i, 2) * 2.4; g.beginPath(); g.arc(rnd(i, 3) * 1024, rnd(i, 4) * 380, r, 0, 7); g.fill(); } // paillettes
    g.strokeStyle = rgba(D.rays[0], 0.5); g.lineWidth = 6; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(512, 470, 180 + k * 110, 60 + k * 40, 0, Math.PI, 0); g.stroke(); }
  } else if (id === "alpin") {
    const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, "#0d1a2a"); sky.addColorStop(0.55, "#3d6a99"); sky.addColorStop(1, "#c9dff0"); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd(i) * 0.6})`; g.fillRect(rnd(i, 2) * 1024, rnd(i, 3) * 160, 2, 2); } // étoiles
    const peaks = [[0, 330], [90, 230], [170, 300], [260, 190], [350, 280], [430, 150], [512, 60], [560, 170], [640, 250], [720, 160], [800, 270], [880, 210], [960, 300], [1024, 250]];
    const range = (pts, base, body, snow) => {
      g.fillStyle = body; g.beginPath(); g.moveTo(0, base); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(1024, base); g.closePath(); g.fill();
      g.fillStyle = snow; pts.forEach(([x, y], i) => { if (!i || i === pts.length - 1) return; const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1], d = 0.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (px - x) * d, y + (py - y) * d); g.lineTo(x + (nx - x) * d, y + (ny - y) * d); g.closePath(); g.fill(); });
    };
    range(peaks, 512, "#5c7da3", "#f4f8ff");
    range(peaks.map(([x, y]) => [x * 1.07 - 30, y + 140]), 512, "#2c4a6b", "#dfe9f5");
    for (let i = 0; i < 60; i++) { const x = rnd(i, 5) * 1024, h = 40 + rnd(i, 6) * 60, y = 512 - rnd(i, 7) * 30; g.fillStyle = "#14281e"; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.3, y); g.lineTo(x + h * 0.3, y); g.closePath(); g.fill(); } // sapins
  } else if (id === "neon") {
    const sky = g.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, "#05050c"); sky.addColorStop(0.7, "#2a0a3a"); sky.addColorStop(1, "#ff2bd6"); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
    const sun = g.createLinearGradient(0, 120, 0, 330); sun.addColorStop(0, "#ffe14d"); sun.addColorStop(1, "#ff2bd6"); g.fillStyle = sun; g.beginPath(); g.arc(512, 330, 170, Math.PI, 0); g.fill(); // soleil rayé
    g.fillStyle = "#2a0a3a"; for (let k = 0; k < 7; k++) g.fillRect(330, 250 + k * 12, 364, 2 + k * 1.3);
    g.strokeStyle = "#00e5ff"; g.lineWidth = 2; const mts = [[0, 330], [120, 250], [220, 310], [300, 230], [400, 330]];
    for (const off of [0, 624]) { g.beginPath(); mts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x + off, y)); g.stroke(); }
    g.fillStyle = "#05050c"; g.fillRect(0, 330, 1024, 182); g.strokeStyle = rgba("#00e5ff", 0.8); g.lineWidth = 2;
    for (let k = 0; k < 9; k++) { const y = 330 + Math.pow(k / 8, 2) * 182; g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); } // grille qui file vers l'horizon
    for (let k = -12; k <= 12; k++) { g.beginPath(); g.moveTo(512 + k * 18, 330); g.lineTo(512 + k * 110, 512); g.stroke(); }
  } else if (id === "gala") {
    const bgd = g.createLinearGradient(0, 0, 0, 512); bgd.addColorStop(0, "#1a0508"); bgd.addColorStop(1, D.back); g.fillStyle = bgd; g.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 32) { g.fillStyle = rgba("#d4af37", x % 64 ? 0.06 : 0.14); g.fillRect(x, 0, 3, 512); } // fines rayures dorées
    g.strokeStyle = rgba("#d4af37", 0.75); g.lineWidth = 3;
    for (let f = 0; f < 6; f++) { const cx = 85 + f * 171, cy = 512; for (let r = 40; r <= 160; r += 30) { g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.stroke(); } for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; g.beginPath(); g.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); g.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160); g.stroke(); } } // éventails art déco
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,231,168,${0.3 + rnd(i) * 0.5})`; g.beginPath(); g.arc(rnd(i, 2) * 1024, rnd(i, 3) * 250, 1.5, 0, 7); g.fill(); }
  }
  vignette(g, 1024, 512, D, 0.6);
  return tex(c);
}

// ---------- sols (disque de 40 de rayon) ----------
export function floorTex(id, D) {
  const [c, g] = canvas(1024, 1024), m = 512;
  if (id === "disco") { // piste de danse en dalles colorées
    const n = 26, s = 1024 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? D.floor[1] : D.floor[(i * 3 + j) % 3 === 0 ? 3 : 5]; g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); }
  } else if (id === "alpin") { // parquet de chalet
    for (let y = 0; y < 1024; y += 28) { g.fillStyle = (y / 28) % 2 ? "#5a3a20" : "#4a2f1a"; g.fillRect(0, y, 1024, 27); g.fillStyle = "#2a1a0e"; for (let x = (y * 7) % 200; x < 1024; x += 200) g.fillRect(x, y, 2, 27); }
  } else if (id === "neon") { // sol noir quadrillé de néon
    g.fillStyle = "#05050c"; g.fillRect(0, 0, 1024, 1024);
    for (let k = 0; k <= 1024; k += 40) { g.fillStyle = k % 160 ? rgba("#00e5ff", 0.35) : rgba("#ff2bd6", 0.8); g.fillRect(k, 0, 2, 1024); g.fillRect(0, k, 1024, 2); }
  } else if (id === "gala") { // tapis rouge, frise dorée
    g.fillStyle = "#120606"; g.fillRect(0, 0, 1024, 1024);
    for (let r = 500; r > 0; r -= 60) { g.fillStyle = (r / 60) % 2 ? "#5a0a14" : "#3a0a10"; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill(); g.strokeStyle = "#d4af37"; g.lineWidth = 4; g.stroke(); }
    g.fillStyle = "#8a1020"; g.fillRect(m - 70, 0, 140, 1024); g.fillStyle = "#d4af37"; g.fillRect(m - 74, 0, 6, 1024); g.fillRect(m + 68, 0, 6, 1024);
  }
  const v = g.createRadialGradient(m, m, 100, m, m, 512); v.addColorStop(0, rgba(D.bg, 0)); v.addColorStop(1, rgba(D.bg, 0.9)); g.fillStyle = v; g.fillRect(0, 0, 1024, 1024);
  return tex(c);
}

// ---------- éléments 3D de chaque côté du public (là où les arcs-en-ciel se trouvent en Années 70) ----------
export function buildSet(id, D, scene, toon) {
  const bulbPos = [], parts = [];
  const add = (m, parent = scene) => { parent.add(m); return m; };
  const glow = col => new THREE.MeshBasicMaterial({ color: col, fog: false });
  const sideGroup = side => { const g = new THREE.Group(); g.position.set(side * 13, 0, -19.5); g.rotation.y = -side * 0.4; scene.add(g); return g; };
  const bulb = (g, x, y, z, k, side) => { g.updateMatrixWorld(); bulbPos.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld), k, side }); };

  if (id === "disco") {
    // boule à facettes au-dessus du public
    const [c, gx] = canvas(256, 128);
    for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 150 + rnd(i * 16 + j) * 105; gx.fillStyle = `rgb(${v},${v},${v + 10})`; gx.fillRect(i * 8, j * 8, 7, 7); }
    // deux boules à facettes, de part et d'autre de l'écran géant (sinon cachées par lui)
    const balls = [-1, 1].map(sx => { const b = add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), new THREE.MeshBasicMaterial({ map: tex(c), fog: false }))); b.position.set(sx * 9, 11.5, -12);
      const rod = add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6, 6), toon("#888"))); rod.position.set(sx * 9, 16, -12); return b; });
    parts.push(t => balls.forEach((b, k) => { b.rotation.y = t * (k ? -0.6 : 0.6); }));
    for (const side of [-1, 1]) { // tours d'enceintes lumineuses
      const g = sideGroup(side);
      for (let k = 0; k < 4; k++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2), toon(k % 2 ? D.arch[4] : "#1a0d22")); box.position.set(0, 1.1 + k * 2.3, 0); g.add(box);
        const cone = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), glow(D.arch[k % 3])); cone.position.set(0, 1.1 + k * 2.3, 1.02); g.add(cone);
        for (let b = 0; b < 6; b++) bulb(g, -1.4 + b * 0.56, 2.15 + k * 2.3, 1.05, k * 6 + b, side);
      }
    }
  } else if (id === "alpin") {
    for (const side of [-1, 1]) { // façade de chalet et sapins enneigés
      const g = sideGroup(side);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(7, 5, 1.2), toon("#6b4423")); wall.position.set(0, 2.5, 0); g.add(wall);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.6, 4, 1), toon("#3a2414")); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.35); roof.position.set(0, 6.3, 0); g.add(roof);
      const snow = new THREE.Mesh(new THREE.ConeGeometry(5.5, 0.6, 4, 1), toon("#f4f8ff")); snow.rotation.y = Math.PI / 4; snow.scale.set(1, 1, 0.37); snow.position.set(0, 7.3, 0); g.add(snow);
      for (const wx of [-2, 2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), glow("#ffd27a")); w.position.set(wx, 3, 0.62); g.add(w); const cross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.05), toon("#3a2414")); cross.position.set(wx, 3, 0.65); g.add(cross); }
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.5, 1), toon("#c8372d")); balcony.position.set(0, 1.4, 0.9); g.add(balcony);
      for (let k = 0; k <= 16; k++) { const u = k / 16, x = -3.6 + u * 7.2, y = 5 + (1 - Math.abs(u - 0.5) * 2) * 2.4; bulb(g, x, y, 0.8, k, side); } // guirlande sous le toit
      for (let f = 0; f < 4; f++) {
        const tree = new THREE.Group(); tree.position.set(side * (17 + f * 2.2), 0, -16 - f * 2.5 + (f % 2) * 3); scene.add(tree);
        for (let l = 0; l < 3; l++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6 - l * 0.4, 2.2, 10), toon(l === 2 ? "#e8f0f8" : "#1f4a2e")); cone.position.y = 1.4 + l * 1.3; tree.add(cone); }
      }
    }
  } else if (id === "neon") {
    for (const side of [-1, 1]) { // cadres de néon : triangles et anneaux emboîtés
      const g = sideGroup(side), rings = [];
      for (let k = 0; k < 4; k++) {
        const tri = new THREE.Mesh(new THREE.TorusGeometry(5.6 - k * 1.2, 0.09, 6, 3), glow(D.arch[k % 4])); tri.rotation.z = Math.PI / 2; tri.position.set(0, 5, 0); g.add(tri); rings.push(tri);
      }
      for (let k = 0; k < 24; k++) { const a = Math.PI / 2 + (k / 24) * Math.PI * 2; bulb(g, Math.cos(a) * 6.3, 5 + Math.sin(a) * 6.3, 0.2, k, side); }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.6, 24), toon("#101030")); base.position.set(0, 0.3, 0); g.add(base);
      parts.push(t => rings.forEach((r, k) => { r.rotation.y = Math.sin(t * 0.6 + k) * 0.35 * side; }));
    }
  } else if (id === "gala") {
    for (const side of [-1, 1]) { // colonnes dorées et lustre
      const g = sideGroup(side);
      for (const cx of [-3, 3]) {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 9, 16), toon("#b8862b")); shaft.position.set(cx, 4.5, 0); g.add(shaft);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 2), toon("#d4af37")); cap.position.set(cx, 9.3, 0); g.add(cap);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 2), toon("#d4af37")); foot.position.set(cx, 0.3, 0); g.add(foot);
        for (let k = 0; k < 5; k++) bulb(g, cx, 1.5 + k * 1.8, 0.85, k * 2 + (cx > 0 ? 1 : 0), side);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.8, 2.2), toon("#8a1020")); lintel.position.set(0, 10, 0); g.add(lintel);
      const lustre = new THREE.Group(); lustre.position.set(side * 10, 12, -12); scene.add(lustre);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 7, 6), toon("#d4af37")); chain.position.y = 3.8; lustre.add(chain);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), toon("#d4af37")); lustre.add(hub);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 6, 32), toon("#d4af37")); ring.rotation.x = Math.PI / 2; ring.position.y = -0.4; lustre.add(ring);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; bulb(lustre, Math.cos(a) * 1.6, -0.1, Math.sin(a) * 1.6, k, side); const drop = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6), glow("#fff3c4")); drop.rotation.x = Math.PI; drop.position.set(Math.cos(a) * 1.6, -0.8, Math.sin(a) * 1.6); lustre.add(drop); }
    }
  }
  return { bulbPos, update: t => parts.forEach(f => f(t)) };
}
