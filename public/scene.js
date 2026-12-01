// Amphithéâtre 3D : gradins en arc face à la scène, un personnage par siège occupé.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildAvatar, toon, tint, mood } from "./avatar.js";
import { backTex, floorTex as setFloorTex, buildSet } from "./decors.js";

const C = { cream: "#f2e3c6", brown: "#3b2416", dark: "#1a0f08", orange: "#e2611f", mustard: "#e7a72a", teal: "#2f7d74", red: "#c8372d", green: "#7fae3c" };
// 5 décors au choix (Paramètres) : fond, rayons, arcs, projecteurs, moquette, scène et ampoules
export const DECORS = {
  seventies: { name: "Années 70", bg: "#1a0f08", back: "#3b2416", rays: ["#e2611f", "#e7a72a", "#8c3b2a", "#f2e3c6"], disc: ["#e2611f", "#e7a72a", "#8c3b2a", "#f2e3c6", "#2f7d74", "#e7a72a"], core: ["#e7a72a", "#e2611f"],
    arch: ["#e2611f", "#e7a72a", "#2f7d74", "#f2e3c6", "#8c3b2a"], beams: ["#e7a72a", "#ff8f6a", "#7fe0d0", "#e7a72a"], floor: ["#24160e", "#3a1f10", "#24160e", "#5a2a12", "#24160e", "#6b4a14"],
    stage: "#2f7d74", rim: "#e7a72a", wall: ["#fff3c4", "#ffb347", "#ff6a3c", "#7fe0d0"], dim: "#3a2410",
    seat: "#e7a72a", seatBack: "#e2611f", tiers: ["#5a3520", "#6b3f24"], riser: "#c4541c" },
  disco: { name: "Disco", bg: "#120818", back: "#2a0f3a", rays: ["#c2378f", "#7b2fbf", "#2fb5c8", "#f0d9ff"], disc: ["#ff4fa3", "#7b2fbf", "#3fd6e8", "#f0d9ff", "#b45cff", "#2a0f3a"], core: ["#f0d9ff", "#ff4fa3"],
    arch: ["#ff4fa3", "#b45cff", "#3fd6e8", "#f5e6ff", "#7b2fbf"], beams: ["#ff4fa3", "#b45cff", "#3fd6e8", "#ff4fa3"], floor: ["#160a1e", "#2a0f3a", "#160a1e", "#4a1a5a", "#160a1e", "#1f3a5a"],
    stage: "#7b2fbf", rim: "#ff4fa3", wall: ["#ffd9f5", "#ff4fa3", "#b45cff", "#3fd6e8"], dim: "#20102a",
    seat: "#ff4fa3", seatBack: "#b45cff", tiers: ["#2a1438", "#341a46"], riser: "#7b2fbf" },
  alpin: { name: "Chalet alpin", bg: "#0d1a2a", back: "#1d3550", rays: ["#c8372d", "#f2f2f2", "#4f86c6", "#9fc4e8"], disc: ["#c8372d", "#f2f2f2", "#4f86c6", "#9fc4e8", "#2f5d3a", "#f2f2f2"], core: ["#ffffff", "#c8372d"],
    arch: ["#c8372d", "#f2f2f2", "#4f86c6", "#9fc4e8", "#2f5d3a"], beams: ["#fff6e0", "#9fc4e8", "#9fc4e8", "#fff6e0"], floor: ["#1a120c", "#3a2616", "#1a120c", "#5a3a20", "#1a120c", "#2f5d3a"],
    stage: "#c8372d", rim: "#f2f2f2", wall: ["#fff6e0", "#ffffff", "#9fc4e8", "#ff6a5a"], dim: "#182434",
    seat: "#c8372d", seatBack: "#f2f2f2", tiers: ["#4a2f1a", "#5a3a20"], riser: "#2f5d3a" },
  neon: { name: "Néon 80", bg: "#05050c", back: "#0b0b1e", rays: ["#ff2bd6", "#00e5ff", "#1a1a3a", "#ffe14d"], disc: ["#ff2bd6", "#00e5ff", "#1a1a3a", "#ffe14d", "#8a4dff", "#1a1a3a"], core: ["#ffe14d", "#ff2bd6"],
    arch: ["#ff2bd6", "#00e5ff", "#ffe14d", "#7cff4d", "#8a4dff"], beams: ["#ff2bd6", "#00e5ff", "#00e5ff", "#ff2bd6"], floor: ["#05050c", "#101030", "#05050c", "#2a0a3a", "#05050c", "#0a2a3a"],
    stage: "#101030", rim: "#00e5ff", wall: ["#ff2bd6", "#00e5ff", "#ffe14d", "#7cff4d"], dim: "#10101e",
    seat: "#00e5ff", seatBack: "#ff2bd6", tiers: ["#101030", "#16163e"], riser: "#2a0a3a" },
  gala: { name: "Grand gala", bg: "#0c0606", back: "#2a0a0e", rays: ["#8a1020", "#d4af37", "#3a0a10", "#f5e6c0"], disc: ["#8a1020", "#d4af37", "#3a0a10", "#f5e6c0", "#b8862b", "#5a0a14"], core: ["#f5e6c0", "#d4af37"],
    arch: ["#d4af37", "#8a1020", "#f5e6c0", "#b8862b", "#5a0a14"], beams: ["#ffe7a8", "#ffd27a", "#ffd27a", "#ffe7a8"], floor: ["#120606", "#3a0a10", "#120606", "#5a0a14", "#120606", "#4a3a14"],
    stage: "#8a1020", rim: "#d4af37", wall: ["#fff3c4", "#ffd27a", "#d4af37", "#ffe7a8"], dim: "#2a1408",
    seat: "#8a1020", seatBack: "#d4af37", tiers: ["#2a0a0e", "#3a0a10"], riser: "#5a0a14" },
};
let D = DECORS.seventies;
const shade = a => { const n = parseInt(D.bg.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const R0 = 6, RGAP = 1.55, RISE = 0.62, SPACING = 1.15, STAGE_Z = 1.2;

export function webglOK() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; }
}

function sunburst() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d");
  g.fillStyle = D.back; g.fillRect(0, 0, 1024, 512);
  const cols = D.rays, cx = 512, cy = 560;
  for (let i = 0; i < 28; i++) {
    const a0 = Math.PI + (i / 28) * Math.PI, a1 = a0 + Math.PI / 28;
    g.fillStyle = cols[i % 4]; g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * 1400, cy + Math.sin(a0) * 1400); g.lineTo(cx + Math.cos(a1) * 1400, cy + Math.sin(a1) * 1400); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  const v = g.createRadialGradient(cx, cy, 150, cx, cy, 760); v.addColorStop(0, shade(0)); v.addColorStop(1, shade(.85));
  g.fillStyle = v; g.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// grand soleil rayonnant (disque qui tourne lentement derrière le public)
function raysDisc() {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d"), m = 512;
  const cols = D.disc;
  for (let i = 0; i < 36; i++) { const a0 = (i / 36) * Math.PI * 2, a1 = a0 + Math.PI / 36; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(m, m); g.arc(m, m, 720, a0, a1); g.closePath(); g.fill(); }
  const v = g.createRadialGradient(m, m, 60, m, m, 512); v.addColorStop(0, shade(0)); v.addColorStop(0.55, shade(.25)); v.addColorStop(1, shade(1));
  g.fillStyle = v; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = D.core[0]; g.beginPath(); g.arc(m, m, 70, 0, 7); g.fill(); g.fillStyle = D.core[1]; g.beginPath(); g.arc(m, m, 52, 0, 7); g.fill(); // le soleil
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const heartTex = [];
// étiquette de nom (finalistes sur scène)
function nameTex(name) { // enseigne de music-hall : cadre doré, ampoules, petit bandeau « FINALISTE »
  const W = 512, H = 176, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.roundRect(14, 30, W - 20, H - 36, 46); g.fill(); // ombre portée
  const bg = g.createLinearGradient(0, 22, 0, H - 10); bg.addColorStop(0, "#5a2a12"); bg.addColorStop(1, C.brown);
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 22, W - 22, H - 36, 44); g.fill();
  const gold = g.createLinearGradient(0, 22, 0, H); gold.addColorStop(0, "#ffe08a"); gold.addColorStop(0.5, C.mustard); gold.addColorStop(1, "#b9781a");
  g.strokeStyle = gold; g.lineWidth = 8; g.stroke();
  g.strokeStyle = "rgba(255,224,138,.45)"; g.lineWidth = 2; g.beginPath(); g.roundRect(22, 36, W - 50, H - 64, 32); g.stroke();
  for (let k = 0; k < 18; k++) { const x = 40 + k * ((W - 94) / 17); for (const y of [30, H - 22]) { g.fillStyle = k % 2 ? "#fff3c4" : "#ffb347"; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); } } // ampoules
  g.fillStyle = C.red; g.beginPath(); g.roundRect(W / 2 - 92, 4, 184, 34, 17); g.fill(); g.strokeStyle = gold; g.lineWidth = 3; g.stroke();
  g.fillStyle = C.cream; g.font = 'bold 22px "Archivo Narrow", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("F I N A L I S T E", W / 2, 22);
  let size = 64; const font = n => `400 ${n}px "Shrikhand", "Archivo Narrow", serif`; g.font = font(size);
  while (g.measureText(name).width > W - 90 && size > 26) { size -= 2; g.font = font(size); }
  g.lineJoin = "round"; g.lineWidth = 8; g.strokeStyle = "#2a1408"; g.strokeText(name, W / 2 - 4, 100);
  const tx = g.createLinearGradient(0, 70, 0, 130); tx.addColorStop(0, "#fff7dc"); tx.addColorStop(1, "#ffd27a");
  g.fillStyle = tx; g.fillText(name, W / 2 - 4, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// marathon : le score à la place des cœurs (et la carte du joker s'il reste)
function scoreTex(pts, joker) {
  const key = "s" + pts + (joker ? "j" : "");
  if (heartTex[key]) return heartTex[key];
  const c = document.createElement("canvas"); c.width = 168; c.height = 40; const g = c.getContext("2d"), w = joker ? 128 : 168;
  g.fillStyle = C.brown; g.beginPath(); g.roundRect(4, 4, w - 8, 32, 14); g.fill();
  g.fillStyle = C.mustard; g.font = 'bold 24px "Archivo Narrow", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(pts + " pts", w / 2, 21);
  if (joker) { g.fillStyle = C.cream; g.strokeStyle = C.brown; g.lineWidth = 3; g.beginPath(); g.roundRect(136, 4, 26, 32, 5); g.fill(); g.stroke(); g.fillStyle = C.red; g.fillText("J", 149, 21); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (heartTex[key] = t);
}
// cœurs au-dessus de la tête, et une petite carte « J » tant que le joker n'est pas utilisé
function hearts(n, joker) {
  const key = n + (joker ? "j" : "");
  if (heartTex[key]) return heartTex[key];
  const c = document.createElement("canvas"); c.width = 168; c.height = 40; const g = c.getContext("2d"), x0 = joker ? 0 : 20;
  if (joker) {
    g.fillStyle = C.cream; g.strokeStyle = C.brown; g.lineWidth = 3; g.beginPath(); g.roundRect(136, 4, 26, 32, 5); g.fill(); g.stroke();
    g.fillStyle = C.red; g.font = 'bold 22px "Archivo Narrow", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("J", 149, 21);
  }
  for (let i = 0; i < 3; i++) {
    const x = x0 + 22 + i * 42, y = 20;
    g.fillStyle = i < n ? C.red : "rgba(26,15,8,.55)"; g.strokeStyle = C.cream; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y + 12); g.bezierCurveTo(x - 20, y - 2, x - 10, y - 16, x, y - 6); g.bezierCurveTo(x + 10, y - 16, x + 20, y - 2, x, y + 12); g.fill(); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (heartTex[key] = t);
}
// écran géant du décor : la question (ou le titre, le thème, le gagnant) dessinée sur une texture
function wrapText(g, text, maxW) {
  const words = String(text).split(" "), lines = []; let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
// moquette du plateau : grands cercles concentriques brun, rouille et moutarde, très seventies
function floorTex() {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d"), m = 512;
  const cols = D.floor;
  for (let r = 512, i = 0; r > 0; r -= 18, i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill(); }
  const v = g.createRadialGradient(m, m, 100, m, m, 512); v.addColorStop(0, shade(0)); v.addColorStop(1, shade(.9)); g.fillStyle = v; g.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function sector(rIn, rOut, a, depth) {
  const s = new THREE.Shape(), N = 40;
  for (let k = 0; k <= N; k++) { const t = -a + (2 * a * k) / N; s[k ? "lineTo" : "moveTo"](rOut * Math.sin(t), rOut * Math.cos(t)); }
  for (let k = N; k >= 0; k--) { const t = -a + (2 * a * k) / N; s.lineTo(rIn * Math.sin(t), rIn * Math.cos(t)); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); return g;
}

export function createStage(parent, rows, h, quality = {}) {
  const low = !!quality.low, decorId = DECORS[quality.decor] ? quality.decor : "seventies", is70 = decorId === "seventies"; D = DECORS[decorId];
  const renderer = new THREE.WebGLRenderer({ antialias: !low, powerPreference: low ? "low-power" : "high-performance" });
  renderer.setPixelRatio(low ? 1 : Math.min(Math.max(devicePixelRatio, 1.5), 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  parent.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(D.bg); scene.fog = new THREE.Fog(D.bg, 26, 48);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.5, 90);

  const hemi = new THREE.HemisphereLight("#ffe7c2", "#2a160b", 1.6); scene.add(hemi);
  const key = new THREE.DirectionalLight("#fff1d6", 1.6); key.position.set(4, 14, 12); scene.add(key);
  if (!low) { // ombres douces (désactivées en mode « 3D légère »)
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
    Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 2, far: 50 }); key.shadow.camera.updateProjectionMatrix();
  }
  const spot = new THREE.SpotLight("#ffd27a", 0, 40, 0.18, 0.6, 1); spot.position.set(0, 12, 4); scene.add(spot, spot.target);
  const warm = new THREE.Color("#ffe7c2"), redC = new THREE.Color("#ff5a3c"), keyWarm = new THREE.Color("#fff1d6");

  // sol, fond en rayons de soleil, scène ronde avec ampoules
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshToonMaterial({ map: is70 ? floorTex() : setFloorTex(decorId, D), gradientMap: toon("#000").gradientMap })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ map: is70 ? sunburst() : backTex(decorId, D), fog: false })); back.position.set(0, 9, -27); scene.add(back);
  // décor du fond : soleil qui tourne, arcs-en-ciel seventies avec ampoules, faisceaux de projecteurs qui balayent la salle
  // les autres décors ont leur propre plateau (public/decors.js) : boule à facettes, chalets, néons, colonnes et lustres
  const decorSet = is70 ? null : buildSet(decorId, D, scene, toon);
  const sun = is70 ? new THREE.Mesh(new THREE.CircleGeometry(30, 72), new THREE.MeshBasicMaterial({ map: raysDisc(), fog: false })) : null; if (sun) { sun.position.set(0, 6, -25.5); scene.add(sun); }
  const ARCH_COL = D.arch, archBulbPos = decorSet ? decorSet.bulbPos : [];
  if (is70) for (const side of [-1, 1]) {
    const arch = new THREE.Group(); arch.position.set(side * 13, 0, -19.5); arch.rotation.y = -side * 0.4; scene.add(arch);
    ARCH_COL.forEach((col, i) => { const r = 6.4 - i * 0.85; const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.38, 10, 48, Math.PI), toon(col)); arch.add(m); });
    for (let k = 0; k <= 22; k++) { const a = (k / 22) * Math.PI, v = new THREE.Vector3(Math.cos(a) * 6.95, Math.sin(a) * 6.95, 0.25); arch.updateMatrixWorld(); archBulbPos.push({ p: v.applyMatrix4(arch.matrixWorld), k, side }); }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.2, 20), toon(C.brown)); post.position.set(0, 0.6, 0); arch.add(post); // petit socle au centre
  }
  const archBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), archBulbPos.length);
  { const m = new THREE.Matrix4(); archBulbPos.forEach((b, i) => { m.makeTranslation(b.p.x, b.p.y, b.p.z); archBulbs.setMatrixAt(i, m); archBulbs.setColorAt(i, new THREE.Color("#5a3a1a")); }); } scene.add(archBulbs);
  const beamG = new THREE.ConeGeometry(2.4, 20, 28, 1, true); beamG.translate(0, -10, 0);
  const BEAMS = [[-15, 17, -16, D.beams[0]], [-6, 18, -22, D.beams[1]], [6, 18, -22, D.beams[2]], [15, 17, -16, D.beams[3]]].map(([x, y, z, col], i) => {
    const b = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    b.position.set(x, y, z); scene.add(b); const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.9, 16), toon(C.dark)); lamp.position.set(x, y + 0.3, z); scene.add(lamp);
    return { b, i, x };
  });
  const truss = new THREE.Mesh(new THREE.BoxGeometry(36, 0.35, 0.35), toon("#4a3526")); truss.position.set(0, 18.8, -19); scene.add(truss);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.35, 40), toon(D.stage)); stage.position.set(0, 0.17, STAGE_Z); stage.receiveShadow = true; scene.add(stage);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.06, 6, 60), toon(D.rim)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.36, STAGE_Z); scene.add(rim);
  const bulbs = [], bulbG = new THREE.SphereGeometry(0.07, 8, 6);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, b = new THREE.Mesh(bulbG, new THREE.MeshBasicMaterial({ color: "#ffe9a8" }));
    b.position.set(Math.sin(a) * 3.48, 0.2, STAGE_Z + Math.cos(a) * 3.48); scene.add(b); bulbs.push(b);
  }
  // l'animateur est de trois quarts, côté droit de la scène, tourné vers le public ; le pupitre est devant lui
  const HOST = { x: 2.6, z: 0.2, ry: -2.3 }, hdx = Math.sin(HOST.ry) * 0.85, hdz = Math.cos(HOST.ry) * 0.85;
  const desk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.9, 6), toon(C.orange)); desk.position.set(HOST.x + hdx, 0.8, HOST.z + hdz); scene.add(desk);
  const deskTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 6), toon(C.cream)); deskTop.position.set(HOST.x + hdx, 1.28, HOST.z + hdz); scene.add(deskTop);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.5, 16), toon(C.mustard)); stool.position.set(HOST.x, 0.6, HOST.z); scene.add(stool);
  let hostAv = null, hostKey = "", hostAnim = { kind: "", t0: -9 };

  // écran géant derrière l'animateur, tourné vers le public (on le voit dans les gros plans sur Gégé)
  const SCR = { x: 0, y: 0, z: 0, w: 5.2, h: 2.6 };
  const scrGroup = new THREE.Group(); scrGroup.position.set(4.8, 1.75, 6.3); scrGroup.rotation.y = 3.6; scene.add(scrGroup);
  const pillarM = toon(C.brown); for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.25), pillarM); p.position.set(sx * 2.2, -1.1, -0.3); scrGroup.add(p); }
  const scrCanvas = document.createElement("canvas"); scrCanvas.width = 1024; scrCanvas.height = 512;
  const scrTex = new THREE.CanvasTexture(scrCanvas); scrTex.colorSpace = THREE.SRGBColorSpace;
  const screenM = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), new THREE.MeshBasicMaterial({ map: scrTex, fog: false }));
  screenM.position.set(SCR.x, SCR.y, SCR.z); scrGroup.add(screenM);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(SCR.w + 0.3, SCR.h + 0.3, 0.2), toon(C.brown)); frame.position.set(SCR.x, SCR.y, SCR.z - 0.12); scrGroup.add(frame);
  let scrKey = "", scrImg = null, scrImgSrc = "";
  function drawScreen() {
    const g = scrCanvas.getContext("2d"), W = 1024, H = 512, q = S && S.q;
    g.fillStyle = "#14302c"; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 4) { g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, y, W, 2); } // lignes de balayage, façon vieux tube
    g.textAlign = "center"; g.textBaseline = "middle";
    const big = (t, y, size, col) => { g.font = `${size}px Shrikhand, "Archivo Narrow", sans-serif`; g.fillStyle = col; g.fillText(t, W / 2, y, W * 0.92); }; // le titre ne déborde jamais de l’écran
    const txt = (t, x, y, size, col, align = "center") => { g.font = `bold ${size}px "Archivo Narrow", sans-serif`; g.fillStyle = col; g.textAlign = align; g.fillText(t, x, y); g.textAlign = "center"; };
    if (!S || S.phase === "lobby" || S.phase === "wait") {
      big("Les Paris Sont Ouverts", 200, 92, C.mustard); txt(S ? "Salle " + S.code + " · " + S.count + " candidats" : "", W / 2, 330, 40, C.cream);
    } else if (S.phase === "ann") {
      txt("Les Paris Sont Ouverts", W / 2, 140, 44, C.cream); big("Question " + S.round + (S.maxQ ? " / " + S.maxQ : ""), 280, 84, C.mustard);
    } else if (S.phase === "end") {
      const w = S.winners || [], tw = S.winTeam >= 0 && S.teams ? S.teams[S.winTeam] : null;
      txt(tw ? "Victoire de l’équipe" : w.length > 1 ? "Égalité !" : "Roi du gradin", W / 2, 140, 48, C.cream);
      big(tw ? tw.name : w.slice(0, 2).map(x => x.name).join(" & ") + (w.length > 2 ? "…" : ""), 270, 84, tw ? tw.col : C.mustard);
    } else if (q) {
      txt(q.cat.toUpperCase() + (q.kind === "tf" ? " · VRAI OU FAUX" : ""), W / 2, 40, 30, C.mustard);
      let top = 96, textW = W - 80;
      if (q.photo) { // photo : le même détail zoomé que sur la télé, l'image entière à la réponse
        if (scrImgSrc !== q.photo.src) { scrImgSrc = q.photo.src; scrImg = new Image(); scrImg.onload = () => { scrKey = ""; }; scrImg.src = q.photo.src; }
        if (scrImg && scrImg.complete && scrImg.naturalWidth) {
          const iw = scrImg.naturalWidth, ih = scrImg.naturalHeight, z = 1, sw = iw / z, sh = ih / z;
          const sx = Math.min(iw - sw, Math.max(0, iw * q.photo.focus[0] / 100 - sw / 2)), sy = Math.min(ih - sh, Math.max(0, ih * q.photo.focus[1] / 100 - sh / 2));
          const dh = 190, dw = Math.min(240, dh * sw / sh); g.drawImage(scrImg, sx, sy, sw, sh, 40, 70, dw, dh * (dw / (dh * sw / sh)));
        }
      } else if (q.img) { // drapeau : dessiné à gauche
        if (scrImgSrc !== q.img) { scrImgSrc = q.img; scrImg = new Image(); scrImg.onload = () => { scrKey = ""; }; scrImg.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(q.img); }
        if (scrImg && scrImg.complete && scrImg.naturalWidth) { const ih = 150, iw = ih * scrImg.naturalWidth / scrImg.naturalHeight; g.drawImage(scrImg, 50, 80, iw, ih); }
      }
      g.font = 'bold 40px "Archivo Narrow", sans-serif';
      const pic = q.img || q.photo;
      const lines = wrapText(g, q.text + (q.kind === "tf" ? " → " + q.prop : ""), pic ? textW - 260 : textW).slice(0, 3);
      lines.forEach((l, i) => txt(l, pic ? W / 2 + 120 : W / 2, top + i * 46, 40, C.cream));
      const rows = q.opts.length > 2 ? 2 : 1, y0 = 300, cw = (W - 90) / 2;
      q.opts.forEach((o, i) => {
        const x = 30 + (i % 2) * (cw + 30), y = y0 + Math.floor(i / 2) * 100 + (rows === 1 ? 40 : 0);
        const good = S.phase === "rev" && i === q.correct;
        g.fillStyle = good ? C.green : S.phase === "rev" ? "#3a2a20" : C.orange; g.fillRect(x, y, cw, 84);
        g.strokeStyle = C.brown; g.lineWidth = 6; g.strokeRect(x, y, cw, 84);
        g.font = 'bold 34px "Archivo Narrow", sans-serif'; let t = (q.kind === "tf" ? "" : "ABCD"[i] + "  ") + o;
        while (g.measureText(t).width > cw - 30 && t.length > 4) t = t.slice(0, -2) + "…";
        txt(t, x + cw / 2, y + 43, 34, C.cream);
      });
    }
    scrTex.needsUpdate = true;
  }

  // mur d'ampoules de chaque côté de l'écran : il clignote au rythme de la musique
  const WALL = [], wallG = new THREE.SphereGeometry(0.075, 8, 6);
  for (const side of [-1, 1]) for (let cx = 0; cx < 3; cx++) for (let ry = 0; ry < 7; ry++) WALL.push({ x: side * (SCR.w / 2 + 0.45 + cx * 0.36), y: SCR.y - 1.2 + ry * 0.4, z: 0.05, cx: side < 0 ? 2 - cx : cx, ry, side });
  for (const yy of [1, -1]) for (let i = 0; i < 18; i++) { const u = i / 17; WALL.push({ x: SCR.x - SCR.w / 2 + u * SCR.w, y: yy * (SCR.h / 2 + 0.32), z: 0.05, cx: i, ry: 9, side: 0, marquee: true }); } // guirlandes au-dessus et au-dessous
  const wall = new THREE.InstancedMesh(wallG, new THREE.MeshBasicMaterial({ fog: false }), WALL.length);
  { const m = new THREE.Matrix4(); WALL.forEach((b, i) => { m.makeTranslation(b.x, b.y, b.z); wall.setMatrixAt(i, m); wall.setColorAt(i, new THREE.Color("#5a3a1a")); }); }
  scrGroup.add(wall);
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(SCR.w + 2.6, SCR.h + 1.1, 0.15), toon("#2a170c")); backPanel.position.set(SCR.x, SCR.y, SCR.z - 0.25); scrGroup.add(backPanel);
  const WALLC = D.wall.map(c => new THREE.Color(c)), dimC = new THREE.Color(D.dim), tmpC = new THREE.Color();

  // projecteur sur le candidat le plus rapide (après la réponse)
  const fastSpot = new THREE.SpotLight("#cfeaff", 0, 34, 0.1, 0.45, 1); fastSpot.position.set(0, 15, 5); scene.add(fastSpot, fastSpot.target);
  const fastRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 30), new THREE.MeshBasicMaterial({ color: "#bfe8ff" })); fastRing.rotation.x = Math.PI / 2; fastRing.visible = false; scene.add(fastRing);
  let fastUntil = 0;

  // feux d'artifice pour le gagnant (particules additives qui retombent)
  const FW = 1400, fwG = new THREE.BufferGeometry(), fwP = new Float32Array(FW * 3), fwV = new Float32Array(FW * 3), fwC = new Float32Array(FW * 3), fwBase = new Float32Array(FW * 3), fwLife = new Float32Array(FW);
  fwP.fill(-999); fwG.setAttribute("position", new THREE.BufferAttribute(fwP, 3)); fwG.setAttribute("color", new THREE.BufferAttribute(fwC, 3));
  const fireworks = new THREE.Points(fwG, new THREE.PointsMaterial({ size: 0.24, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  fireworks.frustumCulled = false; scene.add(fireworks);
  let fwNext = 0, fwCursor = 0;
  const FWCOL = ["#ffd35a", "#ff6a3c", "#7fe0d0", "#f2e3c6", "#ff8fd0", "#9ad04a"].map(c => new THREE.Color(c));
  function burst() {
    const cx = (Math.random() - 0.5) * 16, cy = 4.5 + Math.random() * 3, cz = -5 - Math.random() * 6, col = FWCOL[Math.floor(Math.random() * FWCOL.length)], n = 140;
    for (let k = 0; k < n; k++) {
      const i = fwCursor; fwCursor = (fwCursor + 1) % FW;
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), sp = 3 + Math.random() * 1.2;
      fwP.set([cx, cy, cz], i * 3); fwV.set([r * Math.cos(a) * sp, u * sp, r * Math.sin(a) * sp], i * 3);
      const c = Math.random() < 0.15 ? FWCOL[3] : col; fwBase.set([c.r, c.g, c.b], i * 3); fwLife[i] = 1.3 + Math.random() * 0.7;
    }
    if (h.onBurst) h.onBurst();
  }

  // podium (fin d'émission) : 3 marches sur la scène
  const podium = new THREE.Group(); podium.visible = false; scene.add(podium);
  const PODIUM = [{ x: 0, hgt: 0.9, col: C.mustard }, { x: -1.3, hgt: 0.6, col: C.cream }, { x: 1.3, hgt: 0.4, col: C.orange }];
  PODIUM.forEach((p, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, p.hgt, 1.0), toon(p.col)); b.position.set(p.x, 0.35 + p.hgt / 2, STAGE_Z - 0.6); podium.add(b); });
  let podiumKey = "", podiumAvs = [];
  // confettis
  const CONF = 500, confG = new THREE.BufferGeometry(), confP = new Float32Array(CONF * 3), confV = new Float32Array(CONF * 3), confCol = new Float32Array(CONF * 3);
  const palette = [C.orange, C.mustard, C.teal, C.cream, C.red].map(c => new THREE.Color(c));
  for (let i = 0; i < CONF; i++) { const c = palette[i % palette.length]; confCol.set([c.r, c.g, c.b], i * 3); }
  confG.setAttribute("position", new THREE.BufferAttribute(confP, 3)); confG.setAttribute("color", new THREE.BufferAttribute(confCol, 3));
  const confetti = new THREE.Points(confG, new THREE.PointsMaterial({ size: 0.12, vertexColors: true })); confetti.visible = false; scene.add(confetti);
  function launchConfetti() {
    for (let i = 0; i < CONF; i++) { confP.set([(Math.random() - 0.5) * 10, 7 + Math.random() * 6, STAGE_Z - 3 + (Math.random() - 0.5) * 8], i * 3); confV.set([(Math.random() - 0.5) * 0.6, -1 - Math.random() * 1.5, (Math.random() - 0.5) * 0.6], i * 3); }
    confG.attributes.position.needsUpdate = true; confetti.visible = true;
  }

  // gradins + chaises
  const legM = toon("#3b2416"), seats = [], chairM = toon(D.seat), chairBackM = toon(D.seatBack), pickM = toon(C.mustard, { emissive: new THREE.Color(C.mustard), emissiveIntensity: 0.3 });
  const burntM = toon("#3a2a20"), burntBackM = toon("#2c1d14"), closedM = toon("#4a3526");
  const chairSeatG = new RoundedBoxGeometry(0.72, 0.12, 0.56, 3, 0.05), chairBackG = new RoundedBoxGeometry(0.72, 0.6, 0.1, 3, 0.045), legG = new THREE.CylinderGeometry(0.035, 0.035, 0.27, 8);
  // figurants : silhouettes simples et grisées, pour que la salle ne paraisse pas vide
  const extraM = toon("#6b5546"), extraBodyG = new THREE.CapsuleGeometry(0.26, 0.4, 3, 8), extraHeadG = new THREE.SphereGeometry(0.24, 10, 8), extraHandG = new THREE.SphereGeometry(0.08, 8, 6);
  const teamBackM = new Map(); const teamM = col => { if (!teamBackM.has(col)) teamBackM.set(col, toon(col)); return teamBackM.get(col); };
  let cheerAt = -9, cheerLen = 0; // figurants debout qui applaudissent aux moments forts
  const riserM = toon(D.riser);
  let k = 0;
  rows.forEach((n, ri) => {
    const R = R0 + ri * RGAP, y = ri * RISE + 0.05, step = SPACING / R, half = ((n - 1) / 2) * step;
    // quinconce : un rang sur deux décalé d un quart de place à gauche, l autre à droite (les têtes de derrière restent visibles)
    const shift = (ri % 2 ? 0.25 : -0.25) * step;
    // marche : dessus brun, côtés (contremarche) orange. Elle déborde de 15 cm devant la marche précédente :
    // les parois ne sont jamais au même endroit, donc plus de scintillement entre deux rangées.
    const tier = new THREE.Mesh(sector(R - 0.92, R + 0.78, half + step * 1.15, y), [toon(D.tiers[ri % 2]), riserM]); tier.receiveShadow = true; scene.add(tier);
    for (let c = 0; c < n; c++, k++) {
      const a = -half + c * step + shift, g = new THREE.Group();
      g.position.set(R * Math.sin(a), y, -R * Math.cos(a)); g.rotation.y = -a;
      const seatM = new THREE.Mesh(chairSeatG, chairM); seatM.position.set(0, 0.32, 0); g.add(seatM);
      const backM = new THREE.Mesh(chairBackG, chairBackM); backM.position.set(0, 0.62, -0.3); g.add(backM);
      seatM.castShadow = backM.castShadow = true; seatM.receiveShadow = backM.receiveShadow = true;
      for (const x of [-0.28, 0.28]) { const leg = new THREE.Mesh(legG, legM); leg.position.set(x, 0.14, 0.05); g.add(leg); }
      seatM.userData.seat = backM.userData.seat = k;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hearts(3), depthTest: false, transparent: true }));
      sprite.scale.set(0.98, 0.24, 1); sprite.visible = false; sprite.renderOrder = 5; g.add(sprite);
      const extra = new THREE.Group(); const eb = new THREE.Mesh(extraBodyG, extraM); eb.position.y = 0.72; const eh = new THREE.Mesh(extraHeadG, extraM); eh.position.y = 1.25; eb.castShadow = eh.castShadow = true; extra.add(eb, eh);
      const hands = [-1, 1].map(sd => { const hd = new THREE.Mesh(extraHandG, extraM); hd.position.set(sd * 0.24, 0.95, 0.2); extra.add(hd); return hd; });
      extra.userData.hands = hands; extra.visible = false; g.add(extra);
      scene.add(g);
      seats.push({ g, seatM, backM, sprite, extra, av: null, key: "", anim: { t0: 0, kind: "" }, phase0: Math.random() * 6 });
    }
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 30), new THREE.MeshBasicMaterial({ color: C.mustard })); ring.rotation.x = Math.PI / 2; ring.visible = false; scene.add(ring);

  // finale : les deux derniers descendent sur la scène, face à face
  const duel = new Map(); // id -> avatar sur scène
  const DUEL_POS = [{ x: -1.3, ry: 0.5 }, { x: 0.9, ry: -0.5 }];
  const duelStoolG = new THREE.CylinderGeometry(0.3, 0.36, 0.42, 20);

  // parieurs : sur un banc au fond, à côté des gradins, billets en main, ils s'agitent comme des fous
  let benchSign = null;
  const bench = new THREE.Group(); bench.position.set(-7.6, 0, -4.2); bench.rotation.y = 0.5; bench.visible = false; scene.add(bench); // au fond à gauche, à côté des gradins
  {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128; const g = c.getContext("2d");
    g.fillStyle = C.brown; g.beginPath(); g.roundRect(8, 8, 496, 112, 30); g.fill(); g.strokeStyle = C.mustard; g.lineWidth = 8; g.stroke();
    g.font = "64px Shrikhand, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = C.mustard; g.fillText("Les parieurs", 256, 68);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const sign = benchSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true })); sign.scale.set(1.9, 0.48, 1); sign.position.set(0, 2.05, -0.3); bench.add(sign);
  }
  const BENCH_N = 8, BENCH_UP = 0.5, BENCH_BACK = 0.85, benchRows = [], benchWood = toon("#6b3f22");
  const benchRow = r => { // un rang de banc : assise, dossier et pieds jusqu'au sol
    const g = new THREE.Group(), y = r * BENCH_UP; g.position.set(0, 0, -r * BENCH_BACK);
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.1, 0.62), benchWood); top.position.y = 0.33 + y; top.castShadow = top.receiveShadow = true; g.add(top);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.42, 0.08), benchWood); back.position.set(0, 0.7 + y, -0.3); back.castShadow = true; g.add(back);
    for (const x of [-2.25, 0, 2.25]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.33 + y, 0.5), benchWood); l.position.set(x, (0.33 + y) / 2, 0); g.add(l); }
    bench.add(g); return g;
  };
  benchRows.push(benchRow(0));
  const bettors = new Map(); // id -> avatar sur le banc
  const billG = new THREE.BoxGeometry(0.24, 0.13, 0.012), billM = toon("#6fae4a");

  // --- état venant du serveur ---
  let S = null, prev = null, raf = 0, endAt = 0, openAt = -1;
  const clock = new THREE.Clock();
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = new THREE.Vector2();

  function set(state) {
    prev = S; S = state;
    const now = clock.getElapsedTime();
    const hk = S.host.id + JSON.stringify(S.host.skin);
    if (hk !== hostKey) { if (hostAv) scene.remove(hostAv); hostAv = buildAvatar(S.host.skin, { mic: true }); hostAv.position.set(HOST.x, 0.72, HOST.z); hostAv.rotation.y = HOST.ry; hostAv.scale.setScalar(1.1); scene.add(hostAv); hostKey = hk; }
    if (prev && prev.phase === "lobby" && S.phase === "wait") { openAt = now; hostAnim = { kind: "wave", t0: now + 1 }; cheerAt = now + 1.5; cheerLen = 3.5; } // générique d'ouverture
    // Gégé réagit à la réponse : se tape le front si personne n'a trouvé, applaudit un sans-faute, montre le plus rapide
    if (prev && prev.phase === "q" && S.phase === "rev" && S.q) {
      const pl = S.seats.filter(s => s && (s.h > 0 || s.lost) && !s.skip), ok = pl.filter(s => s.pick === S.q.correct).length, out = S.seats.some(s => s && s.lost && s.h <= 0);
      hostAnim = { kind: !ok && pl.length ? "facepalm" : ok === pl.length ? "clap" : S.q.fastest ? "point" : "shrug", t0: now + 0.4 };
      if (out || (ok === pl.length && pl.length)) { cheerAt = now + 0.8; cheerLen = 3; }
      if (S.q.fastest && seats[S.q.fastest.seat]) fastUntil = now + 4.5;
    }
    if (prev && prev.phase !== "end" && S.phase === "end") { hostAnim = { kind: "point", t0: now + 0.3, long: true }; cheerAt = now + 0.3; cheerLen = 7; fwNext = now + 0.6; }
    const burnt = new Set(S.burnt || []), alive = S.seats.filter(s => s && s.h > 0), fill = S.phase !== "lobby" && S.count < 30;
    S.seats.forEach((s, i) => {
      const st = seats[i], key = s ? s.id + JSON.stringify(s.skin) + (s.sign || "") + (s.bot ? "b" : "") : "";
      if (key !== st.key) {
        if (st.av) { st.g.remove(st.av); st.av = null; }
        if (s) { st.av = buildAvatar(s.skin, { sign: s.sign, bot: s.bot }); st.av.position.set(0, 0.06, 0.05); st.g.add(st.av); st.av.userData.parts.body.traverse(o => { if (o.isMesh) o.userData.seat = i; }); st.anim = { t0: now, kind: "sit" }; }
        st.key = key;
      }
      const closed = i >= (S.openSeats || 80), pickable = !s && S.phase === "lobby" && !S.isHost && !closed;
      st.seatM.material = burnt.has(i) && !s ? burntM : closed ? closedM : pickable ? pickM : chairM;
      st.backM.material = burnt.has(i) && !s ? burntBackM : closed ? closedM : s && S.teams && s.team != null && S.teams[s.team] ? teamM(S.teams[s.team].col) : chairBackM;
      st.extra.visible = fill && !s && !burnt.has(i) && !closed && (i * 7) % 3 !== 0; // pas tous les sièges : un public clairsemé
      st.sprite.visible = !!s && S.phase !== "lobby" && st.av.visible;
      if (s) { st.sprite.map = null; const jk = !!(S.opts && S.opts.joker && !S.opts.marathon && !s.joker && S.phase !== "end");
        st.sprite.material.map = S.maxQ ? scoreTex(s.score || 0, jk) : hearts(Math.max(0, s.h), jk); st.sprite.position.y = st.av.userData.height * 0.88 + 0.35; if (st.av.userData.parts.sign) st.av.userData.parts.sign.visible = S.phase === "lobby" || S.phase === "wait" || S.phase === "end"; }
      if (s && S.phase === "rev" && prev && prev.phase === "q") st.anim = { t0: now, kind: s.lost ? (s.h <= 0 ? "eject" : "hit") : "good" };
      if (s && (S.phase === "ann" || S.phase === "q") && prev && prev.phase === "rev") { st.anim = { t0: now, kind: "" }; if (st.av) { st.av.visible = true; tint(st.av, "#000", 0); } }
    });
    // finale à deux
    // seulement s'il y a eu au moins une éjection (une émission à 2 joueurs n'est pas une « finale »)
    const ejected = burnt.size > 0 || S.seats.some(s => s && s.h <= 0);
    const finale = alive.length === 2 && ejected && ["ann", "q", "rev"].includes(S.phase) && !S.winners.length;
    const want = finale ? alive.map(s => s.id) : [];
    for (const [id, g] of duel) if (!want.includes(id)) {
      if (g.userData.out != null && S.phase !== "lobby") continue; // déjà en train d'être éjecté de la scène
      const s = S.seats.find(x => x && x.id === id);
      if (s && s.h <= 0 && S.phase === "rev") { g.userData.out = now; delete g.userData.walk; continue; } // éjecté en finale : il part depuis la scène, pas depuis son siège
      scene.remove(g); duel.delete(id);
    }
    want.forEach((id, j) => {
      if (duel.has(id)) return; const s = alive.find(x => x.id === id);
      // finaliste assis sur un tabouret haut, au centre de la scène
      const g = new THREE.Group(); g.position.set(DUEL_POS[j].x, 0.35, STAGE_Z - 0.4); g.rotation.y = DUEL_POS[j].ry; // face à la caméra, légèrement tournés l un vers l autre
      const stool = new THREE.Mesh(duelStoolG, toon(C.mustard)); stool.position.y = 0.21; stool.castShadow = stool.receiveShadow = true; g.add(stool);
      const av = buildAvatar(s.skin, { bot: s.bot }); av.position.y = 0.36; av.scale.setScalar(1.15); g.add(av);
      g.userData = { ...av.userData, height: av.userData.height * 1.15 + 0.36, id, av };
      // nom du finaliste, devant lui sur la scène
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex(s.name), depthTest: false, transparent: true, opacity: 0 }));
      tag.scale.set(1.5, 0.52, 1); tag.position.set(0, g.userData.height + 0.42, 0); tag.renderOrder = 6; g.add(tag); // au-dessus de la tête du finaliste
      // entrée en scène : le finaliste quitte son siège et descend jusqu'au tabouret (le tabouret et l'enseigne apparaissent à l'arrivée)
      const si = S.seats.findIndex(x => x && x.id === id), from = new THREE.Vector3(), to = g.position.clone();
      if (si >= 0 && seats[si] && seats[si].av) seats[si].av.getWorldPosition(from); else from.copy(to);
      stool.scale.setScalar(0.01);
      g.userData.walk = { from, to, ry: g.rotation.y, t0: performance.now() / 1000 + j * 0.35, dur: Math.min(3.2, 1.2 + from.distanceTo(to) * 0.18), stool, tag, av };
      g.position.copy(from);
      scene.add(g); duel.set(id, g);
    });
    // banc des parieurs
    const BT = S.bettors || [];
    bench.visible = BT.length > 0;
    const nRows = Math.max(1, Math.ceil(BT.length / BENCH_N));
    while (benchRows.length < nRows) benchRows.push(benchRow(benchRows.length));
    benchRows.forEach((g, r) => g.visible = r < nRows);
    benchSign.position.set(0, 2.05 + (nRows - 1) * BENCH_UP, -0.3 - (nRows - 1) * BENCH_BACK);
    for (const [id, av] of bettors) if (!BT.some(b => b.id === id)) { bench.remove(av); bettors.delete(id); }
    BT.forEach((b, i) => {
      let av = bettors.get(b.id);
      if (!av) {
        av = buildAvatar(b.skin); av.userData.ph = Math.random() * 6;
        for (const [k, rz] of [[0, 0], [1, 0.35], [2, -0.3]]) { const bill = new THREE.Mesh(billG, billM); bill.position.set(0.03 * k, -0.5, 0.06); bill.rotation.z = rz; av.userData.parts.armR.add(bill); } // une liasse de billets
        bench.add(av); bettors.set(b.id, av);
      }
      const r = Math.floor(i / BENCH_N), inRow = Math.min(BENCH_N, BT.length - r * BENCH_N), c = i % BENCH_N;
      av.position.set((c - (inRow - 1) / 2) * Math.min(0.85, 4.4 / inRow), 0.04 + r * BENCH_UP, 0.02 - r * BENCH_BACK); av.userData.bet = b.bet;
    });
    // au podium, le gagnant et les suivants ne sont plus aussi dans les gradins (pas de doublon)
    const onPodium = S.phase === "end" && S.ranking ? new Set(S.ranking.slice(0, 3).map(r => r.name)) : null;
    S.seats.forEach((s, i) => {
      const st = seats[i]; if (!st.av || !s) return;
      st.av.visible = !duel.has(s.id) && !(onPodium && onPodium.has(s.name)) && !(st.anim.kind === "eject" && now - st.anim.t0 > 3) && !(s.h <= 0 && !S.maxQ && S.phase !== "lobby" && S.phase !== "wait" && st.anim.kind !== "eject");
      if (!st.av.visible) st.sprite.visible = false;
    });
    // podium
    if (S.phase === "end" && S.ranking) {
      const pk = JSON.stringify(S.ranking.slice(0, 3).map(r => r.name));
      if (pk !== podiumKey) {
        podiumAvs.forEach(a => podium.remove(a)); podiumAvs = [];
        S.ranking.slice(0, 3).forEach((r, i) => { const av = buildAvatar(r.skin); const p = PODIUM[i]; av.position.set(p.x, 0.35 + p.hgt, STAGE_Z - 0.6 + 0.12); av.rotation.y = 0; podium.add(av); podiumAvs.push(av); });
        podiumKey = pk; launchConfetti(); endAt = now;
      }
      podium.visible = true;
    } else { podium.visible = false; podiumKey = ""; confetti.visible = false; }
    if (S.mine >= 0) { const g = seats[S.mine].g; ring.visible = true; ring.position.set(g.position.x, g.position.y + 0.02, g.position.z); } else ring.visible = false;
  }
  function emoteHost(kind) { hostAnim = { kind, t0: clock.getElapsedTime() }; }
  function emote(i, e) { const st = seats[i]; if (st && st.av) st.anim = { t0: clock.getElapsedTime(), kind: e }; }

  // --- caméra : cadrage selon le format de l'écran ; plans différents selon le moment de l'émission ---
  let inset = 0, ratio = 1;
  function resize() {
    const w = parent.clientWidth, hgt = parent.clientHeight;
    if (!w || !hgt) return; // fenêtre cachée ou en cours de redimensionnement : on attend une vraie taille
    renderer.setSize(w, hgt, false);
    // le cadre « virtuel » = la zone sous l'écran ; ce qui dépasse au-dessus est simplement dessiné derrière l'écran
    const extra = Math.min(inset, hgt * 0.55), fullH = hgt - extra;
    cam.aspect = w / fullH; ratio = fullH / hgt;
    if (extra) cam.setViewOffset(w, fullH, 0, -extra, w, hgt); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  const camPos = new THREE.Vector3(0, 7.2, 10.5), camAt = new THREE.Vector3(0, 2.2, -8);
  function shot(t) {
    // plafonné : sur un écran très allongé, mieux vaut rogner les bords des gradins que reculer dans le brouillard
    const a = cam.aspect, d = a < 1.3 ? Math.min(2.1, (1.3 / a) * 0.95) : Math.max(0.74, ratio);
    scene.fog.near = 26 * Math.max(1, d); scene.fog.far = 48 * Math.max(1, d);
    const wide = { key: "wide", pos: new THREE.Vector3(0, 7.2 * d, 10.5 * d), at: new THREE.Vector3(0, 2.2, -8) };
    if (!S) return wide;
    if (openAt >= 0 && t - openAt < 5) { // générique : survol de la salle de gauche à droite
      const u = (t - openAt) / 5; return { key: "open", follow: true, pos: new THREE.Vector3(-9 + u * 18, 4 + u * 2, 6 - Math.sin(u * Math.PI) * 3), at: new THREE.Vector3(0, 2.5, -9) };
    }
    if (S.phase === "ann") return { key: "ann", pos: new THREE.Vector3(HOST.x - 3.2, 2.4, HOST.z - 3.8), at: new THREE.Vector3(HOST.x, 1.7, HOST.z) }; // gros plan sur l'animateur
    if (S.phase === "end") return { key: "end", pos: new THREE.Vector3(0, 3.2 * Math.max(1, d * 0.9), 8.5 * Math.max(1, d * 0.9)), at: new THREE.Vector3(0, 1.6, STAGE_Z - 1) };
    if (duel.size) return { key: "duel", pos: new THREE.Vector3(0, 4.5 * d, 9.5 * d), at: new THREE.Vector3(0, 1.2, -2) };
    return wide;
  }
  const ro = new ResizeObserver(resize); ro.observe(parent); resize();

  function seatAt(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, cam);
    const objs = []; seats.forEach(s => { objs.push(s.seatM, s.backM); if (s.av && s.av.visible) s.av.traverse(o => o.isMesh && objs.push(o)); });
    const hit = ray.intersectObjects(objs, false)[0];
    return hit ? hit.object.userData.seat : -1;
  }
  const tmp = new THREE.Vector3();
  function headScreen(i) {
    const st = seats[i], s = S && S.seats[i]; if (!st || !st.av) return null;
    const av = s && duel.get(s.id) || st.av; if (!av.visible && !duel.get(s && s.id)) return null;
    av.updateWorldMatrix(true, false);
    tmp.set(0, av.userData.height + 0.55, 0); av.localToWorld(tmp); tmp.project(cam);
    if (tmp.z > 1) return null;
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height };
  }
  const el = renderer.domElement;
  el.addEventListener("webglcontextlost", ev => { ev.preventDefault(); cancelAnimationFrame(raf); raf = -1; if (h.onLost) setTimeout(h.onLost, 0); });
  el.addEventListener("pointermove", ev => {
    look.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1);
    if (ev.pointerType !== "mouse") return;
    const i = seatAt(ev);
    const free = i >= 0 && S && !S.seats[i] && S.phase === "lobby" && i < (S.openSeats || 80);
    el.style.cursor = i >= 0 && S && ((free && !S.isHost) || (i === S.mine && S.phase === "lobby") || (S.isHost && S.seats[i] && S.phase === "lobby")) ? "pointer" : i >= 0 && S && S.seats[i] ? "help" : "default";
    h.onHover(i >= 0 && S && S.seats[i] ? i : -1);
  });
  el.addEventListener("pointerleave", () => h.onHover(-1));
  el.addEventListener("click", ev => { const i = seatAt(ev); if (i >= 0) h.onSeat(i, ev.pointerType !== "mouse"); else h.onHover(-1); });

  let last = 0, lastShot = "";
  function animate() {
    if (raf === -1) return; // contexte perdu : la salle va être reconstruite
    raf = requestAnimationFrame(animate);
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - last); last = t;
    // caméra : coupe franche quand on change de plan (comme en régie), puis léger mouvement à l'intérieur du plan
    const b = shot(t), cut = b.key !== lastShot || b.follow; lastShot = b.key;
    const lerp = cut ? 1 : 1 - Math.pow(0.02, dt);
    const target = b.pos.clone(); target.x += look.x * 0.6; target.y -= look.y * 0.3;
    if (S && S.phase === "q") target.z -= Math.min(1.5, (Date.now() - (S.q.deadline - S.think)) / 10000);
    // sécurité : si un calcul a produit « pas un nombre », on repart du plan voulu au lieu de rester bloqué
    if (!Number.isFinite(camPos.x + camPos.y + camPos.z + camAt.x + camAt.y + camAt.z)) { camPos.copy(b.pos); camAt.copy(b.at); }
    if (Number.isFinite(target.x + target.y + target.z)) { camPos.lerp(target, lerp); camAt.lerp(b.at, lerp); }
    cam.position.copy(camPos); cam.lookAt(camAt);
    // lumières : rouge sur les 5 dernières secondes, noir complet à zéro
    let rem = 99; if (S && S.phase === "q") rem = (S.q.deadline - Date.now()) / 1000;
    const red = rem <= 5 ? Math.min(1, (5 - rem) / 5) : 0, black = S && S.phase === "q" && rem <= 0 ? 1 : 0;
    hemi.color.copy(warm).lerp(redC, red * 0.8); hemi.intensity = black ? 0.25 : 1.6 - red * 0.5; key.color.copy(keyWarm).lerp(redC, red); key.intensity = black ? 0.1 : 1.6;
    bulbs.forEach((bl, i) => bl.material.color.set(red ? (((i + Math.floor(t * 10)) % 2) ? "#ff4a2a" : "#3a0d06") : ((i + Math.floor(t * 4)) % 3 === 0) ? "#fff3c4" : "#8a5a2b"));
    spot.intensity = S && S.phase === "q" ? 260 : S && S.phase === "end" ? 140 : 0; // assez pour éclairer le podium sans délaver les personnages
    if (S && S.phase === "end") spot.target.position.set(0, 1, STAGE_Z - 0.6); else spot.target.position.set(Math.sin(t * 0.9) * 7, 2, -6 - Math.cos(t * 0.6) * 4);
    ring.material.color.setHSL(0.11, 0.8, 0.45 + Math.sin(t * 4) * 0.15);
    if (hostAv) { // Gégé : micro levé pendant les questions, gestes selon ce qui se passe
      const p = hostAv.userData.parts, e = t - hostAnim.t0, on = e >= 0 && e < (hostAnim.long ? 8 : 2.4);
      p.armR.rotation.set(0, 0, 0.12 + (S && (S.phase === "q" || S.phase === "ann") ? 1.2 + Math.sin(t * 3) * 0.2 : 0));
      p.armL.rotation.set(0, 0, -0.12); p.head.rotation.set(0, 0, 0); p.body.position.y = Math.sin(t * 2) * 0.02; p.body.rotation.set(0, 0, 0);
      let m = "base";
      if (on) switch (hostAnim.kind) {
        case "wave": p.armL.rotation.z = -2.4 - Math.sin(e * 12) * 0.4; break;
        case "facepalm": p.armL.rotation.set(-2.3, 0, 0.35); p.head.rotation.x = 0.35; m = "sad"; break;
        case "clap": { const c = Math.abs(Math.sin(e * 10)); p.armL.rotation.set(-1.2, 0, -0.5 * c); p.armR.rotation.set(-1.2, 0, 0.5 * c); m = "panic"; break; }
        case "point": p.armL.rotation.set(-1.45, 0, -0.25 + Math.sin(e * 3) * 0.05); p.head.rotation.y = 0.25; if (hostAnim.long) p.body.position.y = Math.abs(Math.sin(e * 5)) * 0.18; break;
        case "shrug": { const u = Math.min(1, e * 4); p.armL.rotation.z = -0.12 - u * 0.9; p.head.rotation.z = 0.2 * u; break; }
      }
      mood(hostAv, m);
    }
    // écran géant : redessiné quand son contenu change
    const sk = S ? [S.phase, S.round, S.count, S.q && S.q.correct, S.q && S.q.text, S.ann && S.ann.cat, (S.winners || []).length].join("|") : "";
    if (sk !== scrKey) { scrKey = sk; drawScreen(); }
    // mur d'ampoules : motif qui change toutes les 4 mesures, calé sur les temps de la musique ; rouge pendant les 5 dernières secondes
    const bt = h.beat ? h.beat() : null, beatN = bt ? bt.n : Math.floor(t * 1.8), beatF = bt ? bt.f : (t * 1.8) % 1, pat = Math.floor(beatN / 16) % 4;
    WALL.forEach((b, i) => {
      let k;
      if (red) k = ((i + Math.floor(t * 10)) % 2) ? 1 : 0;
      else if (b.marquee) k = (b.cx + beatN) % 3 === 0 ? 1 : 0.15;
      else if (pat === 0) k = (b.cx + b.ry + beatN) % 4 === 0 ? 1 : 0.12;                 // vague en diagonale
      else if (pat === 1) k = (b.cx + b.ry + beatN) % 2 ? 1 : 0.1;                         // damier
      else if (pat === 2) k = b.ry <= (beatN % 8) ? 1 - beatF * 0.5 : 0.1;                 // colonnes qui montent
      else k = beatN % 2 === 0 ? 1 - beatF * 0.8 : 0.15;                                   // flash sur le temps
      tmpC.copy(dimC).lerp(red ? redC : WALLC[(b.ry + (b.side > 0 ? 1 : 0) + Math.floor(beatN / 4)) % WALLC.length], k);
      wall.setColorAt(i, tmpC);
    });
    wall.instanceColor.needsUpdate = true;
    if (sun) sun.rotation.z = -t * 0.03;
    if (decorSet) decorSet.update(t);
    BEAMS.forEach(({ b, i, x }) => {
      b.rotation.z = Math.sin(t * 0.5 + i * 1.7) * 0.45 + (x < 0 ? -0.2 : 0.2); b.rotation.x = 0.3 + Math.sin(t * 0.37 + i) * 0.2;
      b.material.opacity = black ? 0 : red ? 0.05 + 0.1 * ((Math.floor(t * 10) + i) % 2) : 0.06 + (1 - beatF) * (beatN % 2 === i % 2 ? 0.1 : 0.03);
    });
    archBulbPos.forEach((ab, i) => { const on = red ? (Math.floor(t * 10) + ab.k) % 2 : (ab.k + beatN * (ab.side > 0 ? 1 : -1) + 220) % 4 === 0 || (pat === 3 && beatN % 2 === 0); tmpC.copy(dimC).lerp(red ? redC : WALLC[(ab.k + Math.floor(beatN / 4)) % WALLC.length], on ? 1 - beatF * 0.3 : 0.12); archBulbs.setColorAt(i, tmpC); });
    archBulbs.instanceColor.needsUpdate = true;
    // projecteur sur le plus rapide
    const fs = S && S.phase === "rev" && S.q && S.q.fastest && seats[S.q.fastest.seat];
    if (fs && t < fastUntil) {
      const g = fs.g; fastSpot.intensity = 320; fastSpot.target.position.set(g.position.x, g.position.y + 1, g.position.z);
      fastRing.visible = true; fastRing.position.set(g.position.x, g.position.y + 0.04, g.position.z); fastRing.scale.setScalar(1 + Math.sin(t * 8) * 0.08);
    } else { fastSpot.intensity = 0; fastRing.visible = false; }
    // feux d'artifice pendant le générique de fin
    if (S && S.phase === "end" && t - endAt < 14 && t > fwNext) { burst(); fwNext = t + 0.35 + Math.random() * 0.6; }
    let alive = 0;
    for (let i = 0; i < FW; i++) {
      if (fwLife[i] <= 0) continue; alive++;
      fwLife[i] -= dt; fwV[i * 3 + 1] -= 2.4 * dt; const dmp = 1 - 1.2 * dt;
      fwV[i * 3] *= dmp; fwV[i * 3 + 1] *= dmp; fwV[i * 3 + 2] *= dmp;
      fwP[i * 3] += fwV[i * 3] * dt; fwP[i * 3 + 1] += fwV[i * 3 + 1] * dt; fwP[i * 3 + 2] += fwV[i * 3 + 2] * dt;
      const k = Math.max(0, Math.min(1, fwLife[i] / 1.2)) * (0.75 + Math.random() * 0.25); // scintille en s'éteignant
      fwC[i * 3] = fwBase[i * 3] * k; fwC[i * 3 + 1] = fwBase[i * 3 + 1] * k; fwC[i * 3 + 2] = fwBase[i * 3 + 2] * k;
      if (fwLife[i] <= 0) fwP[i * 3 + 1] = -999;
    }
    if (alive || fireworks.userData.alive) { fwG.attributes.position.needsUpdate = true; fwG.attributes.color.needsUpdate = true; }
    fireworks.userData.alive = alive;
    // confettis
    if (confetti.visible) { for (let i = 0; i < CONF; i++) { confP[i * 3] += confV[i * 3] * dt; confP[i * 3 + 1] += confV[i * 3 + 1] * dt; confP[i * 3 + 2] += confV[i * 3 + 2] * dt; if (confP[i * 3 + 1] < 0.4) confP[i * 3 + 1] = 0.4; } confG.attributes.position.needsUpdate = true; }
    podiumAvs.forEach((av, i) => { const p = av.userData.parts; p.body.position.y = i === 0 ? Math.abs(Math.sin(t * 5)) * 0.25 : 0; p.armL.rotation.z = -2.5; p.armR.rotation.z = 2.5 + Math.sin(t * 6 + i) * 0.2; });
    for (const [, g] of duel) { // marche des finalistes vers la scène
      const w = g.userData.walk; if (!w) continue;
      const k = Math.min(1, Math.max(0, (performance.now() / 1000 - w.t0) / w.dur)), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      g.position.lerpVectors(w.from, w.to, e); g.position.y += Math.sin(Math.PI * e) * 0.9 + (k < 1 ? Math.abs(Math.sin(k * 26)) * 0.12 : 0); // petits sauts de marche
      const dir = Math.atan2(w.to.x - w.from.x, w.to.z - w.from.z);
      g.rotation.y = k < 0.85 ? dir : dir + (w.ry - dir) * ((k - 0.85) / 0.15);
      w.av.position.y = k < 1 ? 0 : 0.36;
      const arrive = Math.max(0, Math.min(1, (performance.now() / 1000 - w.t0 - w.dur) / 0.5));
      w.stool.scale.setScalar(Math.max(0.01, arrive)); w.tag.material.opacity = arrive;
      if (arrive >= 1) { g.position.copy(w.to); g.rotation.y = w.ry; delete g.userData.walk; }
    }
    for (const [, av] of bettors) { // parieurs survoltés : ils sautillent, agitent leurs billets, secouent la tête (encore plus quand ils ont misé)
      const p = av.userData.parts, ph = av.userData.ph, k = av.userData.bet ? 1 : 0.55;
      p.body.position.set(0, Math.abs(Math.sin(t * 9 + ph)) * 0.13 * k, 0); p.body.rotation.set(0, 0, Math.sin(t * 5 + ph) * 0.12 * k);
      p.armR.rotation.set(-0.3, 0, 2.4 + Math.sin(t * 15 + ph) * 0.45);
      p.armL.rotation.set(-0.4, 0, -1.3 - Math.sin(t * 11 + ph) * 0.9 * k);
      p.head.rotation.set(Math.sin(t * 7 + ph) * 0.12, Math.sin(t * 13 + ph) * 0.4 * k, 0);
      mood(av, S && S.phase === "q" && av.userData.bet ? "panic" : "base");
    }
    for (const [id, g] of duel) { // finaliste éjecté : il tremble, rougit, puis s'envole depuis la scène
      const o = g.userData.out; if (o == null) continue;
      const e = t - o, p = g.userData.parts, base = g.userData.base || (g.userData.base = g.position.clone());
      if (e < 1.2) { p.head.rotation.y = Math.sin(e * 22) * 0.4; tint(g.userData.av, C.red, 0.7); mood(g.userData.av, "panic"); }
      else if (e < 3) { const u = e - 1.2; g.position.set(base.x, base.y + u * 6 - u * u * 2, base.z - u * 5); g.rotation.set(u * 6, g.rotation.y + dt * 3, 0); }
      else { scene.remove(g); duel.delete(id); }
    }
    for (const [id, av] of duel) { if (av.userData.out != null) continue; const p = av.userData.parts, s = S && S.seats.find(x => x && x.id === id); p.body.position.y = Math.sin(t * 3) * 0.03; if (s && s.answered) p.armR.rotation.z = 2.5; else p.armR.rotation.z = 0.12; mood(av, rem <= 3 && s && !s.answered ? "panic" : "base"); }
    seats.forEach((st, i) => {
      if (st.extra.visible) { // figurants : se lèvent et applaudissent aux moments forts
        const ce = t - cheerAt, cheer = ce >= 0 && ce < cheerLen && (i % 4 !== 1), hd = st.extra.userData.hands;
        st.extra.position.y = cheer ? 0.28 + Math.abs(Math.sin(t * 7 + st.phase0)) * 0.1 : Math.abs(Math.sin(t * 2 + st.phase0)) * 0.02;
        const c = cheer ? Math.abs(Math.sin(t * 14 + st.phase0)) : 1;
        hd[0].position.set(-(0.05 + c * 0.19), cheer ? 1.45 : 0.95, cheer ? 0.12 : 0.2); hd[1].position.set(0.05 + c * 0.19, cheer ? 1.45 : 0.95, cheer ? 0.12 : 0.2);
      }
      if (!st.av) return;
      const p = st.av.userData.parts, s = S && S.seats[i], a = st.anim, e = t - a.t0;
      p.body.position.set(0, Math.sin(t * 2 + st.phase0) * 0.015, 0); p.body.rotation.set(0, 0, 0); p.head.rotation.set(0, Math.sin(t * 0.7 + st.phase0) * 0.15, 0);
      p.armL.rotation.set(0, 0, -0.12); p.armR.rotation.set(0, 0, 0.12);
      st.av.position.set(0, 0.06, 0.05); st.av.rotation.set(0, 0, 0);
      // expression : panique sur les 3 dernières secondes si pas de réponse, déçu après une erreur
      mood(st.av, s && S.phase === "q" && rem <= 3 && !s.answered ? "panic" : s && S.phase === "rev" && s.lost ? "sad" : "base");
      if (s && s.answered) { p.armR.rotation.z = 2.5 + Math.sin(t * 6 + i) * 0.1; }
      const won = S && (S.phase === "end" || S.phase === "rev") && S.winners.some(w => s && w.id === s.id);
      if (won) { p.body.position.y = Math.abs(Math.sin(t * 6)) * 0.35; p.armL.rotation.z = -2.6; p.armR.rotation.z = 2.6; }
      switch (a.kind) {
        case "sit": if (e < 0.5) { st.av.position.y = 0.06 + (1 - e / 0.5) * 0.8; } break;
        case "good": if (e < 1.2) { p.body.position.y = Math.abs(Math.sin(e * 8)) * 0.2 * (1 - e / 1.2); tint(st.av, C.green, 0.5 * (1 - e / 1.2)); } else if (e < 1.3) tint(st.av, "#000", 0); break;
        case "hit": if (e < 1.6) { p.head.rotation.y = Math.sin(e * 22) * 0.4; tint(st.av, C.red, 0.6 * (1 - e / 1.6)); } else if (e < 1.7) tint(st.av, "#000", 0); break;
        case "eject":
          if (e < 1.2) { p.head.rotation.y = Math.sin(e * 22) * 0.4; tint(st.av, C.red, 0.7); }
          else if (e < 3) { const u = e - 1.2; st.av.position.set(0, 0.06 + u * 6 - u * u * 2, -u * 5); st.av.rotation.set(u * 6, u * 3, 0); }
          else { st.av.visible = false; st.sprite.visible = false; }
          break;
        case "wave": if (e < 2) p.armR.rotation.z = 2.4 + Math.sin(e * 12) * 0.4; break;
        case "clap": case "bravo": if (e < 2) { const c = Math.abs(Math.sin(e * 10)); p.armL.rotation.set(-1.2, 0, -0.5 * c); p.armR.rotation.set(-1.2, 0, 0.5 * c); } break;
        case "dance": if (e < 2.4) { p.body.rotation.z = Math.sin(e * 8) * 0.25; p.armL.rotation.z = -1.5 - Math.sin(e * 8) * 0.6; p.armR.rotation.z = 1.5 - Math.sin(e * 8) * 0.6; p.body.position.y = Math.abs(Math.sin(e * 8)) * 0.12; } break;
        case "lol": if (e < 2) { p.body.rotation.x = -0.25 + Math.sin(e * 20) * 0.05; p.armL.rotation.set(-0.6, 0, -0.3); p.armR.rotation.set(-0.6, 0, 0.3); } break;
        case "ohno": if (e < 2) { p.armL.rotation.z = -2.9; p.armR.rotation.z = 2.9; p.head.rotation.y = Math.sin(e * 6) * 0.3; mood(st.av, "panic"); } break;
        case "think": if (e < 2.4) { p.armR.rotation.set(-1.9, 0, -0.5); p.head.rotation.set(0.15, 0, 0.2 + Math.sin(e * 2) * 0.05); } break;
        case "facepalm": if (e < 2) { p.armR.rotation.set(-2.3, 0, -0.35); p.head.rotation.x = 0.35; mood(st.av, "sad"); } break;
        case "cry": if (e < 2.4) { p.armL.rotation.set(-2, 0, 0.3); p.armR.rotation.set(-2, 0, -0.3); p.head.rotation.x = 0.3; p.body.position.y = Math.abs(Math.sin(e * 14)) * 0.03; mood(st.av, "sad"); } break;
        case "love": if (e < 2) { p.armL.rotation.set(-1.4, 0, 0.6); p.armR.rotation.set(-1.4, 0, -0.6); p.body.rotation.z = Math.sin(e * 5) * 0.12; } break;
        case "flex": if (e < 2) { const f = 0.2 + Math.abs(Math.sin(e * 6)) * 0.3; p.armL.rotation.set(0, 0, -1.6 - f); p.armR.rotation.set(0, 0, 1.6 + f); p.body.position.y = 0.05; } break;
        case "yodel": if (e < 2.6) { p.armL.rotation.set(-2.1, 0, 0.5); p.armR.rotation.set(-2.1, 0, -0.5); p.head.rotation.x = -0.35 + Math.sin(e * 9) * 0.08; mood(st.av, "panic"); } break; // mains en porte-voix
        case "salute": if (e < 2) { p.armR.rotation.set(0, 0, 2.3); p.armR.rotation.x = -0.6; p.body.position.y = 0.04; } break;
        case "shrug": if (e < 1.8) { const u = Math.min(1, e * 4); p.armL.rotation.z = -0.12 - u * 0.9; p.armR.rotation.z = 0.12 + u * 0.9; p.head.rotation.z = 0.2 * u; } break;
      }
    });
    renderer.render(scene, cam);
    if (h.onFrame) h.onFrame();
  }
  animate();
  return {
    set, emote, emoteHost, headScreen,
    hostScreen() { // position à l'écran au-dessus de la tête du présentateur (pour sa bulle)
      if (!hostAv) return null; hostAv.updateWorldMatrix(true, false);
      tmp.set(0, hostAv.userData.height + 0.5, 0); hostAv.localToWorld(tmp); tmp.project(cam); if (tmp.z > 1) return null;
      const r = renderer.domElement.getBoundingClientRect();
      return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height };
    },
    setInset(px) { px = Math.round(px); if (Math.abs(px - inset) > 4) { inset = px; resize(); } },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.remove(); },
  };
}

// Petit aperçu qui tourne, pour l'écran de création de personnage. canvas conservé pour la photo souvenir.
export function createPreview(parent) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; parent.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  cam.position.set(0, 1.45, 5); cam.lookAt(0, 1.0, 0);
  scene.add(new THREE.HemisphereLight("#ffe7c2", "#2a160b", 1.8));
  const key = new THREE.DirectionalLight("#fff1d6", 1.8); key.position.set(2, 4, 5); scene.add(key);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 24), toon(C.mustard)); stool.position.y = 0.17; scene.add(stool);
  let av = null, raf = 0, drag = null, rotY = 0.4;
  function resize() { const w = parent.clientWidth, hh = parent.clientHeight; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(parent); resize();
  const el = renderer.domElement;
  el.addEventListener("pointerdown", e => { drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", e => { if (drag !== null) { rotY += (e.clientX - drag) * 0.01; drag = e.clientX; } });
  el.addEventListener("pointerup", () => { drag = null; });
  const clock = new THREE.Clock();
  (function loop() {
    raf = requestAnimationFrame(loop); const t = clock.getElapsedTime();
    if (av) { if (drag === null) rotY += 0.006; av.rotation.y = rotY; av.userData.parts.body.position.y = Math.sin(t * 2) * 0.02; av.userData.parts.armR.rotation.z = 0.12 + Math.max(0, Math.sin(t * 1.3)) * 0.3; }
    renderer.render(scene, cam);
  })();
  return {
    setSkin(s, sign) { if (av) scene.remove(av); av = buildAvatar(s, { sign }); av.position.y = 0.2; scene.add(av); },
    photo() { renderer.render(scene, cam); return el.toDataURL("image/png"); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.remove(); },
  };
}
