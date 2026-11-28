// Personnages 3D construits par code (aucun modèle téléchargé).
// Un "skin" = un index par trait. Les tailles de listes doivent rester alignées avec SKIN dans server.js.
import * as THREE from "three";

export const TRAITS = {
  body:    { label: "Silhouette", names: ["Classique", "Costaud", "Grand", "Petit"] },
  tone:    { label: "Peau", colors: ["#f6d7bf", "#ecc09a", "#d9a173", "#bf8656", "#9c6640", "#7a4a2a", "#5b3720", "#3f2616"] },
  hair:    { label: "Coiffure", names: ["Chauve", "Courte", "Afro", "Longue", "Crête", "Chignon", "Banane", "Couettes", "Mulet"] },
  hairCol: { label: "Couleur cheveux", colors: ["#1f1510", "#4a2c17", "#8a5a2b", "#d9a441", "#e8d9a8", "#b8471d", "#9aa0a6", "#2f7d74"] },
  top:     { label: "Haut", colors: ["#e2611f", "#e7a72a", "#2f7d74", "#8c3b2a", "#6b8f3a", "#5a3d7a", "#2c4a7a", "#f2e3c6"] },
  pattern: { label: "Motif", names: ["Uni", "Rayures", "Grand col", "Col roulé"] },
  pants:   { label: "Pattes d’eph", colors: ["#3b2416", "#2c4a7a", "#8a5a2b", "#e7a72a", "#f2e3c6", "#8c3b2a"] },
  hat:     { label: "Chapeau", names: ["Aucun", "Casquette", "Haut-de-forme", "Bonnet", "Cowboy", "Bandeau", "Couronne"] },
  face:    { label: "Visage", names: ["Sourire", "Rieur", "Surpris", "Sérieux", "Moustache"] },
  beard:   { label: "Barbe", names: ["Aucune", "Barbe", "Bouc", "Favoris"] },
  glasses: { label: "Lunettes", names: ["Aucune", "Rondes", "Grandes", "Soleil"] },
  extra:   { label: "Accessoire", names: ["Aucun", "Nœud pap", "Boucles d’oreilles", "Collier"] },
};
export const ORDER = ["body", "tone", "hair", "hairCol", "top", "pattern", "pants", "hat", "face", "beard", "glasses", "extra"];
export const CROWN = 6;
// palettes vintage : appliquent d'un coup les couleurs (haut, bas, cheveux) sans toucher aux formes
export const PALETTES = {
  "Disco":            { top: 5, pants: 4, hairCol: 3, pattern: 2 },
  "Velours côtelé":   { top: 3, pants: 2, hairCol: 1, pattern: 3 },
  "Néon":             { top: 2, pants: 3, hairCol: 7, pattern: 1 },
  "Sépia":            { top: 7, pants: 0, hairCol: 2, pattern: 0 },
};
export const count = k => (TRAITS[k].names || TRAITS[k].colors).length;
export function randomSkin(wins) { const s = {}; for (const k of ORDER) s[k] = Math.floor(Math.random() * count(k)); if (s.hat === CROWN && !wins) s.hat = 0; return s; }
export function defaultSkin() { return { body: 0, tone: 2, hair: 1, hairCol: 1, top: 0, pattern: 2, pants: 0, hat: 0, face: 0, beard: 0, glasses: 0, extra: 0 }; }
// même silhouette, couleurs tirées au hasard (« me faire un jumeau »)
export function recolor(s) { const o = { ...s }; for (const k of ["tone", "hairCol", "top", "pants"]) o[k] = Math.floor(Math.random() * count(k)); return o; }

// --- matériaux "toon" partagés : rendu dessin animé, pas de plastique brillant ---
let gradient = null;
function gradientMap() {
  if (gradient) return gradient;
  const d = new Uint8Array([90, 170, 255]);
  gradient = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.needsUpdate = true;
  return gradient;
}
const matCache = new Map();
export function toon(color, opts) {
  const key = color + (opts ? JSON.stringify(opts) : "");
  if (!opts && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: gradientMap() }, opts || {}));
  if (!opts) matCache.set(key, m);
  return m;
}
let stripeTex = new Map();
function stripes(color) {
  if (stripeTex.has(color)) return stripeTex.get(color);
  const c = document.createElement("canvas"); c.width = 8; c.height = 64;
  const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 8, 64);
  g.fillStyle = "#f2e3c6"; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 8, 6);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); t.colorSpace = THREE.SRGBColorSpace;
  stripeTex.set(color, t); return t;
}

const G = {}; // géométries partagées
function geo(name, make) { return G[name] || (G[name] = make()); }

// Construit un personnage assis (≈ 1,25 unité de haut). Retourne un Group avec userData.parts pour animer.
function signTexture(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 96; const g = c.getContext("2d");
  g.fillStyle = "#f2e3c6"; g.fillRect(0, 0, 256, 96); g.strokeStyle = "#3b2416"; g.lineWidth = 8; g.strokeRect(4, 4, 248, 88);
  g.fillStyle = "#c8372d"; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 44; g.font = `bold ${size}px "Archivo Narrow", "Arial Narrow", sans-serif`;
  while (g.measureText(text).width > 230 && size > 18) { size -= 2; g.font = `bold ${size}px "Archivo Narrow", "Arial Narrow", sans-serif`; }
  g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// opts.sign : texte de pancarte ; opts.mic : micro dans la main (présentateur)
export function buildAvatar(skin, opts = {}) {
  const s = Object.assign(defaultSkin(), skin || {});
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const tone = toon(TRAITS.tone.colors[s.tone]), hairM = toon(TRAITS.hairCol.colors[s.hairCol]);
  const topCol = TRAITS.top.colors[s.top];
  const topM = s.pattern === 1 ? toon("#ffffff", { map: stripes(topCol) }) : toon(topCol);
  const dark = toon("#1d120b");
  const dims = [[0.3, 0.42, 1, 1], [0.38, 0.38, 1.12, 0.95], [0.26, 0.55, 0.95, 1.08], [0.3, 0.28, 1, 0.85]][s.body];
  const [r, len, wide, scaleY] = dims;

  // torse
  const torso = new THREE.Mesh(geo("torso" + s.body, () => new THREE.CapsuleGeometry(r, len, 4, 12)), topM);
  torso.scale.set(wide, 1, 0.85); torso.position.y = 0.35 + len / 2; body.add(torso);
  const neckY = 0.35 + len + r * 0.9;
  if (s.pattern === 2) { // grand col pointu, très seventies
    const colG = geo("collar", () => new THREE.ConeGeometry(0.12, 0.32, 3));
    for (const side of [-1, 1]) { const c = new THREE.Mesh(colG, toon("#f2e3c6")); c.position.set(side * 0.12, neckY - 0.1, r * 0.75); c.rotation.set(-1.2, 0, side * 0.9); body.add(c); }
  } else if (s.pattern === 3) {
    const tn = new THREE.Mesh(geo("turtle", () => new THREE.CylinderGeometry(0.17, 0.2, 0.14, 14)), topM); tn.position.y = neckY - 0.02; body.add(tn);
  }
  // jambes assises (vers l'avant)
  const legG = geo("leg", () => new THREE.CapsuleGeometry(0.1, 0.32, 3, 8)), flareG = geo("flare", () => new THREE.CylinderGeometry(0.1, 0.17, 0.42, 10));
  const pantsM = toon(TRAITS.pants.colors[s.pants]), shoeG = geo("shoe", () => new THREE.BoxGeometry(0.16, 0.08, 0.24));
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(legG, pantsM); thigh.rotation.x = Math.PI / 2; thigh.position.set(side * 0.14 * wide, 0.32, 0.2); body.add(thigh);
    const shin = new THREE.Mesh(flareG, pantsM); shin.position.set(side * 0.14 * wide, 0.08, 0.42); body.add(shin); // pattes d'éléphant
    const shoe = new THREE.Mesh(shoeG, dark); shoe.position.set(side * 0.14 * wide, -0.15, 0.48); body.add(shoe);
  }
  // bras (pivot à l'épaule pour les animations)
  const armG = geo("arm", () => new THREE.CapsuleGeometry(0.075, 0.34, 3, 8)), handG = geo("hand", () => new THREE.SphereGeometry(0.085, 10, 8));
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * (r * wide + 0.06), 0.35 + len + 0.05, 0);
    const a = new THREE.Mesh(armG, topM); a.position.y = -0.22; pivot.add(a);
    const h = new THREE.Mesh(handG, tone); h.position.y = -0.45; pivot.add(h);
    pivot.rotation.z = side * 0.12; body.add(pivot); arms.push(pivot);
  }
  // tête
  const head = new THREE.Group(); head.position.y = neckY + 0.3; body.add(head);
  head.add(new THREE.Mesh(geo("head", () => new THREE.SphereGeometry(0.32, 18, 14)), tone));
  const eyeG = geo("eye", () => new THREE.SphereGeometry(0.045, 8, 6));
  for (const side of [-1, 1]) { const e = new THREE.Mesh(eyeG, dark); e.position.set(side * 0.11, 0.05, 0.29); e.scale.z = 0.5; head.add(e); }
  // visage : bouche de base + deux bouches d'émotion (triste, panique) cachées, que la scène active pendant le jeu
  const mouth = new THREE.Group(); head.add(mouth);
  let base;
  if (s.face === 0 || s.face === 1) {
    base = new THREE.Mesh(geo("smile" + s.face, () => new THREE.TorusGeometry(s.face ? 0.11 : 0.08, s.face ? 0.03 : 0.018, 6, 12, Math.PI)), dark);
    base.rotation.z = Math.PI; base.position.set(0, -0.07, 0.29);
  } else if (s.face === 2) {
    base = new THREE.Mesh(geo("oh", () => new THREE.TorusGeometry(0.045, 0.018, 6, 12)), dark); base.position.set(0, -0.1, 0.3);
  } else {
    base = new THREE.Mesh(geo("line", () => new THREE.BoxGeometry(0.14, 0.025, 0.02)), dark); base.position.set(0, -0.1, 0.305);
  }
  if (s.face === 4) { const mo = new THREE.Mesh(geo("stache", () => new THREE.CapsuleGeometry(0.035, 0.16, 3, 6)), hairM); mo.rotation.z = Math.PI / 2; mo.position.set(0, -0.04, 0.3); head.add(mo); }
  const sad = new THREE.Mesh(geo("sad", () => new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI)), dark); sad.position.set(0, -0.16, 0.29);
  const panic = new THREE.Mesh(geo("panic", () => new THREE.SphereGeometry(0.07, 10, 8)), toon("#5a1a12")); panic.scale.set(1, 1.3, 0.4); panic.position.set(0, -0.12, 0.29);
  sad.visible = panic.visible = false; mouth.add(base, sad, panic);
  // barbe
  if (s.beard === 1) { const b = new THREE.Mesh(geo("beard", () => new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45)), hairM); b.position.set(0, -0.02, 0.03); b.scale.set(1.02, 1.05, 1.05); head.add(b); base.position.z += 0.04; sad.position.z += 0.04; panic.position.z += 0.04; }
  if (s.beard === 2) { const b = new THREE.Mesh(geo("goatee", () => new THREE.ConeGeometry(0.07, 0.16, 8)), hairM); b.rotation.x = Math.PI; b.position.set(0, -0.26, 0.24); head.add(b); }
  if (s.beard === 3) for (const side of [-1, 1]) { const b = new THREE.Mesh(geo("burn", () => new THREE.BoxGeometry(0.05, 0.2, 0.12)), hairM); b.position.set(side * 0.3, -0.04, 0.08); head.add(b); }
  // coiffure
  const add = (g, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (sx) o.scale.set(sx, sy, sz); head.add(o); return o; };
  const cap = geo("hairCap", () => new THREE.SphereGeometry(0.335, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2));
  const ball = geo("ball", () => new THREE.SphereGeometry(0.2, 12, 10));
  switch (s.hair) {
    case 1: add(cap, hairM, 0, 0.02, -0.01, 1, 0.8, 1); break;
    case 2: add(ball, hairM, 0, 0.18, -0.06, 2.3, 2, 2.1); break;
    case 3: add(cap, hairM, 0, 0.02, -0.01); add(geo("long", () => new THREE.CylinderGeometry(0.3, 0.34, 0.55, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8)), hairM, 0, -0.18, -0.02).rotation.y = Math.PI; break;
    case 4: for (let i = 0; i < 4; i++) add(geo("spike", () => new THREE.ConeGeometry(0.07, 0.22, 4)), hairM, 0, 0.36 - i * 0.03, 0.15 - i * 0.12).rotation.x = -0.3 - i * 0.25; break;
    case 5: add(cap, hairM, 0, 0.02, -0.01, 1, 0.75, 1); add(ball, hairM, 0, 0.36, -0.12, 0.7, 0.7, 0.7); break;
    case 6: add(cap, hairM, 0, 0.02, -0.01, 1, 0.8, 1); add(ball, hairM, 0, 0.27, 0.13, 1.4, 0.8, 1.2); break;
    case 7: add(cap, hairM, 0, 0.02, -0.01, 1, 0.8, 1); add(ball, hairM, -0.34, 0.02, -0.05, 0.6, 0.9, 0.6); add(ball, hairM, 0.34, 0.02, -0.05, 0.6, 0.9, 0.6); break;
    case 8: add(cap, hairM, 0, 0.02, -0.01, 1, 0.7, 1); add(geo("mullet", () => new THREE.BoxGeometry(0.46, 0.5, 0.16)), hairM, 0, -0.22, -0.24); break; // court devant, long derrière
  }
  // chapeau
  const hatM = toon(s.hat === 3 ? topCol : s.hat === 4 ? "#8a5a2b" : "#24160e");
  switch (s.hat) {
    case 1: add(cap, toon(topCol), 0, 0.04, 0, 1.03, 0.75, 1.03); add(geo("visor", () => new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16, 1, false, -Math.PI / 2, Math.PI)), toon(topCol), 0, 0.12, 0.22); break;
    case 2: add(geo("brim", () => new THREE.CylinderGeometry(0.42, 0.42, 0.03, 20)), hatM, 0, 0.26, 0); add(geo("crown", () => new THREE.CylinderGeometry(0.24, 0.26, 0.42, 18)), hatM, 0, 0.48, 0); break;
    case 3: add(cap, hatM, 0, 0.05, 0, 1.06, 1.05, 1.06); add(geo("pom", () => new THREE.SphereGeometry(0.08, 8, 6)), toon("#f2e3c6"), 0, 0.42, 0); break;
    case 4: add(geo("cbrim", () => new THREE.CylinderGeometry(0.55, 0.55, 0.03, 20)), hatM, 0, 0.24, 0).scale.set(1, 1, 0.8); add(geo("ccrown", () => new THREE.CylinderGeometry(0.22, 0.27, 0.28, 14)), hatM, 0, 0.38, 0); break;
    case 5: add(geo("band", () => new THREE.TorusGeometry(0.32, 0.04, 6, 20)), toon("#e7a72a"), 0, 0.12, 0).rotation.x = Math.PI / 2 - 0.15; break;
    case 6: { // couronne (débloquée par une victoire)
      const gold = toon("#f2c14e", { emissive: new THREE.Color("#7a5200"), emissiveIntensity: 0.35 });
      add(geo("crownBand", () => new THREE.CylinderGeometry(0.26, 0.26, 0.14, 16, 1, true)), gold, 0, 0.32, 0);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(geo("crownTip", () => new THREE.ConeGeometry(0.05, 0.14, 6)), gold, Math.sin(a) * 0.24, 0.45, Math.cos(a) * 0.24); }
      add(geo("gem", () => new THREE.SphereGeometry(0.04, 8, 6)), toon("#c8372d"), 0, 0.32, 0.26);
      break;
    }
  }
  // accessoire
  const gold = toon("#f2c14e");
  if (s.extra === 1) for (const side of [-1, 1]) { const b = new THREE.Mesh(geo("bow", () => new THREE.ConeGeometry(0.07, 0.14, 4)), toon("#c8372d")); b.rotation.z = side * Math.PI / 2; b.position.set(side * 0.07, neckY - 0.06, r * 0.82); body.add(b); }
  if (s.extra === 2) for (const side of [-1, 1]) add(geo("ear", () => new THREE.SphereGeometry(0.035, 8, 6)), gold, side * 0.32, -0.08, 0);
  if (s.extra === 3) { const n = new THREE.Mesh(geo("neck", () => new THREE.TorusGeometry(0.2, 0.025, 6, 20)), gold); n.rotation.x = Math.PI / 2 - 0.35; n.position.set(0, neckY - 0.05, 0.03); body.add(n); }
  // lunettes
  if (s.glasses) {
    const lensM = s.glasses === 3 ? toon("#1d120b") : toon("#d9e6e2", { transparent: true, opacity: 0.45 });
    for (const side of [-1, 1]) {
      if (s.glasses === 1) add(geo("ring", () => new THREE.TorusGeometry(0.075, 0.015, 6, 14)), dark, side * 0.11, 0.05, 0.31);
      else { add(geo("lens", () => new THREE.BoxGeometry(0.17, 0.13, 0.02)), lensM, side * 0.11, 0.04, 0.315); add(geo("frame", () => new THREE.BoxGeometry(0.19, 0.03, 0.025)), dark, side * 0.11, 0.11, 0.32); }
    }
  }
  body.scale.y = scaleY;
  // pancarte brandie au-dessus de la tête
  let signG = null;
  if (opts.sign) {
    signG = new THREE.Group(); signG.position.set(0.35, neckY + 0.9, 0.1); signG.rotation.z = -0.12;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: signTexture(opts.sign), side: THREE.DoubleSide }));
    const stick = new THREE.Mesh(geo("stick", () => new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6)), toon("#8a5a2b")); stick.position.y = -0.5;
    signG.add(board, stick); body.add(signG);
  }
  if (opts.mic) { const mic = new THREE.Group(); mic.add(new THREE.Mesh(geo("micH", () => new THREE.CylinderGeometry(0.025, 0.02, 0.22, 8)), dark)); const ball2 = new THREE.Mesh(geo("micB", () => new THREE.SphereGeometry(0.055, 10, 8)), toon("#9aa0a6")); ball2.position.y = 0.13; mic.add(ball2); mic.position.set(0, -0.5, 0.06); arms[1].add(mic); }
  root.userData.parts = { body, head, armL: arms[0], armR: arms[1], torso, mouth: { base, sad, panic }, sign: signG };
  root.userData.height = (neckY + 0.65) * scaleY;
  // tous les matériaux sont partagés : pour faire "flasher" un personnage, on clone à la demande
  return root;
}

// Expression du visage : "base", "sad" (déçu) ou "panic" (bouche grande ouverte)
export function mood(avatar, m) {
  const M = avatar.userData.parts.mouth; if (!M || avatar.userData.mood === m) return;
  M.base.visible = m === "base"; M.sad.visible = m === "sad"; M.panic.visible = m === "panic"; avatar.userData.mood = m;
}

// Change temporairement la teinte d'un personnage (flash rouge/vert) en clonant ses matériaux une fois.
export function tint(avatar, color, k) {
  avatar.traverse(o => {
    if (!o.isMesh) return;
    if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; }
    o.material.emissive = o.material.emissive || new THREE.Color();
    o.material.emissive.set(color); o.material.emissiveIntensity = k;
  });
}
