// Personnages 3D construits par code (aucun modèle téléchargé).
// Un "skin" = un index par trait. Les tailles de listes doivent rester alignées avec SKIN dans server.js.
import * as THREE from "three";

export const TRAITS = {
  body:    { label: "Silhouette", names: ["Classique", "Costaud", "Grand", "Petit"] },
  tone:    { label: "Peau", colors: ["#f6d7bf", "#ecc09a", "#d9a173", "#bf8656", "#9c6640", "#7a4a2a", "#5b3720", "#3f2616"] },
  hair:    { label: "Coiffure", names: ["Chauve", "Courte", "Afro", "Longue", "Crête", "Chignon", "Banane", "Couettes", "Mulet"] },
  hairCol: { label: "Couleur cheveux", colors: ["#1f1510", "#4a2c17", "#8a5a2b", "#d9a441", "#e8d9a8", "#b8471d", "#9aa0a6", "#2f7d74"] },
  top:     { label: "Haut", colors: ["#e2611f", "#e7a72a", "#2f7d74", "#8c3b2a", "#6b8f3a", "#5a3d7a", "#2c4a7a", "#f2e3c6"] },
  pattern: { label: "Tenue", names: ["Uni", "Rayures", "Grand col", "Col roulé", "Costume", "Robe disco", "Survêtement", "Chemise hawaïenne"] },
  pants:   { label: "Pattes d’eph", colors: ["#3b2416", "#2c4a7a", "#8a5a2b", "#e7a72a", "#f2e3c6", "#8c3b2a"] },
  hat:     { label: "Chapeau", names: ["Aucun", "Casquette", "Haut-de-forme", "Bonnet", "Cowboy", "Bandeau", "Couronne"] },
  face:    { label: "Visage", names: ["Sourire", "Rieur", "Surpris", "Sérieux", "Moustache"] },
  beard:   { label: "Barbe", names: ["Aucune", "Barbe", "Bouc", "Favoris"] },
  glasses: { label: "Lunettes", names: ["Aucune", "Rondes", "Grandes", "Soleil"] },
  extra:   { label: "Accessoire", names: ["Aucun", "Nœud pap", "Boucles d’oreilles", "Collier"] },
  held:    { label: "Dans la main", names: ["Rien", "Pom-pom", "Ballon", "Drapeau suisse", "Drapeau valaisan", "Drapeau fribourgeois", "Drapeau tessinois", "Drapeau zurichois", "Drapeau zougois", "Fanion", "Trophée", "Baguette étoile", "Mégaphone"] },
};
export const ORDER = ["body", "tone", "hair", "hairCol", "top", "pattern", "pants", "hat", "face", "beard", "glasses", "extra", "held"];
export const CROWN = 6;
// objets réservés à certains badges : [trait, valeur, badge] (même liste que LOCKS dans server.js)
export const LOCKS = [["hat", CROWN, "premier"], ["held", 10, "roi5"], ["held", 11, "sansfaute"], ["held", 12, "habitue"]];
// palettes vintage : appliquent d'un coup les couleurs (haut, bas, cheveux) sans toucher aux formes
export const PALETTES = {
  "Disco":            { top: 5, pants: 4, hairCol: 3, pattern: 2 },
  "Velours côtelé":   { top: 3, pants: 2, hairCol: 1, pattern: 3 },
  "Néon":             { top: 2, pants: 3, hairCol: 7, pattern: 1 },
  "Sépia":            { top: 7, pants: 0, hairCol: 2, pattern: 0 },
};
export const count = k => (TRAITS[k].names || TRAITS[k].colors).length;
export function randomSkin(wins) { const s = {}; for (const k of ORDER) s[k] = Math.floor(Math.random() * count(k)); if (s.hat === CROWN && !wins) s.hat = 0; return s; }
export function defaultSkin() { return { body: 0, tone: 2, hair: 1, hairCol: 1, top: 0, pattern: 2, pants: 0, hat: 0, face: 0, beard: 0, glasses: 0, extra: 0, held: 0 }; }
// même silhouette, couleurs tirées au hasard (« me faire un jumeau »)
export function recolor(s) { const o = { ...s }; for (const k of ["tone", "hairCol", "top", "pants"]) o[k] = Math.floor(Math.random() * count(k)); return o; }

// ---------------------------------------------------------------------------------------------
// Rendu « figurine » : formes arrondies, grosse tête, vrais yeux, contour foncé façon dessin animé.
// ---------------------------------------------------------------------------------------------

// matériaux « toon » partagés : 4 paliers de lumière, plus doux qu'avant
let gradient = null;
function gradientMap() {
  if (gradient) return gradient;
  const d = new Uint8Array([70, 140, 205, 255]);
  gradient = new THREE.DataTexture(d, 4, 1, THREE.RedFormat);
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
const basic = new Map();
const flat = (color, opts) => { const k = color + JSON.stringify(opts || {}); if (!basic.has(k)) basic.set(k, new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {}))); return basic.get(k); };
const INK = "#24140b"; // couleur du contour
const outlineMat = () => flat(INK, { side: THREE.BackSide });

let stripeTex = new Map();
function stripes(color) {
  if (stripeTex.has(color)) return stripeTex.get(color);
  const c = document.createElement("canvas"); c.width = 8; c.height = 64;
  const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 8, 64);
  g.fillStyle = "#f2e3c6"; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 8, 6);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 3); t.colorSpace = THREE.SRGBColorSpace;
  stripeTex.set(color, t); return t;
}

// paillettes (robe disco) et fleurs (chemise hawaïenne) : petites textures dessinées une fois par couleur
const texCache = new Map();
function canvasTex(key, w, h, draw, repeat) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  texCache.set(key, t); return t;
}
const sequins = col => canvasTex("seq" + col, 64, 64, (g, w, h) => {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 3 ? "rgba(255,255,255,.45)" : "rgba(255,240,180,.9)"; g.beginPath(); g.arc(x * 8 + (y % 2) * 4 + 2, y * 8 + 4, 2.4, 0, 7); g.fill(); }
}, [4, 4]);
const flowers = col => canvasTex("flo" + col, 128, 128, (g, w, h) => {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  const F = [[24, 26, "#f2e3c6"], [86, 20, "#f08a7a"], [56, 70, "#f2e3c6"], [110, 92, "#f08a7a"], [18, 104, "#f2e3c6"]];
  for (const [x, y, c] of F) {
    g.fillStyle = "#3f7a3a"; g.beginPath(); g.ellipse(x + 12, y + 8, 12, 5, 0.6, 0, 7); g.fill();
    g.fillStyle = c; for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.beginPath(); g.arc(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 0, 7); g.fill(); }
    g.fillStyle = "#e7a72a"; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
  }
}, [2, 2]);
// drapeaux tenus à la main (suisse et quelques cantons au dessin simple)
function starPath(g, cx, cy, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); }
const FLAGS = {
  3: g => { g.fillStyle = "#da291c"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#fff"; g.fillRect(26, 12, 12, 40); g.fillRect(12, 26, 40, 12); },
  4: g => { // Valais : blanc à la hampe, rouge au battant, 13 étoiles en 3 colonnes (4-5-4) de la couleur opposée au fond
    g.fillStyle = "#fff"; g.fillRect(0, 0, 32, 64); g.fillStyle = "#e8423f"; g.fillRect(32, 0, 32, 64);
    const Y4 = [14.3, 26.3, 38.2, 50.2], Y5 = [9.1, 21.1, 33.1, 45, 57];
    g.fillStyle = "#e8423f"; Y4.forEach(y => starPath(g, 14.6, y, 6.6));
    g.fillStyle = "#fff"; Y4.forEach(y => starPath(g, 49.5, y, 6.6));
    for (const [x0, col] of [[0, "#e8423f"], [32, "#fff"]]) { // étoiles du milieu, coupées en deux par la ligne de partage
      g.save(); g.beginPath(); g.rect(x0, 0, 32, 64); g.clip(); g.fillStyle = col; Y5.forEach(y => starPath(g, 32, y, 6.6)); g.restore();
    } },
  5: g => { g.fillStyle = "#111"; g.fillRect(0, 0, 64, 32); g.fillStyle = "#fff"; g.fillRect(0, 32, 64, 32); },
  6: g => { g.fillStyle = "#d52b1e"; g.fillRect(0, 0, 64, 32); g.fillStyle = "#0a3a8c"; g.fillRect(0, 32, 64, 32); },
  7: g => { g.fillStyle = "#0a5bb5"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 64); g.closePath(); g.fill(); },
  8: g => { g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#0a5bb5"; g.fillRect(0, 22, 64, 20); },
};

const G = {}; // géométries partagées entre tous les personnages
function geo(name, make) { return G[name] || (G[name] = make()); }

function signTexture(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 96; const g = c.getContext("2d");
  g.fillStyle = "#f2e3c6"; g.fillRect(0, 0, 256, 96); g.strokeStyle = "#3b2416"; g.lineWidth = 8; g.strokeRect(4, 4, 248, 88);
  g.fillStyle = "#c8372d"; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 44; g.font = `bold ${size}px "Archivo Narrow", "Arial Narrow", sans-serif`;
  while (g.measureText(text).width > 230 && size > 18) { size -= 2; g.font = `bold ${size}px "Archivo Narrow", "Arial Narrow", sans-serif`; }
  g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// contour « dessin animé » : une copie légèrement agrandie, noire, vue de l'intérieur (technique de la coque inversée)
function ink(mesh, k = 1.06) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat()); o.scale.setScalar(k); o.userData.outline = true; o.castShadow = false;
  mesh.add(o); return mesh;
}
// torse en forme de poire, tourné autour d'un axe (plus doux qu'un cylindre)
function torsoGeo(w, h) {
  const P = [[0, 0], [0.25, 0.02], [0.32, 0.15], [0.34, 0.4], [0.33, 0.64], [0.29, 0.82], [0.2, 0.94], [0.1, 0.99], [0, 1]]; // du bassin aux épaules
  return new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x * w, y * h)), 28);
}

// Construit un personnage assis. Retourne un Group avec userData.parts pour animer.
// opts.sign : texte de pancarte ; opts.mic : micro dans la main (présentateur)
export function buildAvatar(skin, opts = {}) {
  const s = Object.assign(defaultSkin(), skin || {});
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const toneCol = TRAITS.tone.colors[s.tone], tone = toon(toneCol), hairM = toon(TRAITS.hairCol.colors[s.hairCol]);
  const topCol = TRAITS.top.colors[s.top];
  const topM = s.pattern === 1 ? toon("#ffffff", { map: stripes(topCol) })
    : s.pattern === 5 ? toon("#ffffff", { map: sequins(topCol), emissive: new THREE.Color(topCol), emissiveIntensity: 0.18 })
    : s.pattern === 7 ? toon("#ffffff", { map: flowers(topCol) }) : toon(topCol);
  const dark = flat("#1d120b"), pantsM = toon(TRAITS.pants.colors[s.pants]);
  // silhouette : [largeur, hauteur du torse, échelle générale]
  const [w, th, sc] = [[1, 1, 1], [1.22, 0.95, 1.02], [0.9, 1.2, 1.04], [0.95, 0.85, 0.9]][s.body];
  const seatY = 0.3, torsoH = 0.5 * th, neckY = seatY + torsoH;

  // torse
  const torso = ink(new THREE.Mesh(geo("torso" + s.body, () => torsoGeo(w, torsoH)), topM), 1.05);
  torso.position.y = seatY; torso.scale.z = 0.85; body.add(torso);
  if (s.pattern === 2) { // grand col pointu, très seventies
    // deux pointes de col plates, posées à plat sur la poitrine (et non plus des cônes qui flottent)
    const colG = geo("collar", () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.17, 0.02); sh.lineTo(0.05, -0.2); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }); });
    for (const side of [-1, 1]) {
      const c = ink(new THREE.Mesh(colG, toon("#f2e3c6")), 1.04);
      c.scale.x = side; c.position.set(side * 0.02, neckY - 0.03, 0.12 * w); c.rotation.x = -0.55; body.add(c);
    }
  } else if (s.pattern === 3) {
    { const tn = new THREE.Mesh(geo("turtle", () => new THREE.CylinderGeometry(0.15, 0.18, 0.13, 20)), topM); tn.position.set(0, neckY - 0.02, 0); body.add(tn); }
  } else if (s.pattern === 4) { // costume : plastron blanc, cravate, revers plus foncés
    const shirt = new THREE.Mesh(geo("shirtV", () => { const sh = new THREE.Shape(); sh.moveTo(-0.1, 0); sh.lineTo(0.1, 0); sh.lineTo(0, -0.3); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); }), toon("#f2e3c6"));
    shirt.position.set(0, neckY - 0.01, 0.15 * w); shirt.rotation.x = -0.42; body.add(shirt);
    const tie = new THREE.Mesh(geo("tie", () => new THREE.CapsuleGeometry(0.025, 0.17, 3, 8)), toon("#8c1d18")); tie.position.set(0, neckY - 0.14, 0.215 * w); tie.rotation.x = -0.42; body.add(tie);
    const lapM = toon(new THREE.Color(topCol).multiplyScalar(0.7).getStyle());
    const lapG = geo("lapel", () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.11, 0.01); sh.lineTo(0.02, -0.32); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); });
    for (const side of [-1, 1]) { const l = new THREE.Mesh(lapG, lapM); l.scale.x = side; l.position.set(side * 0.09, neckY - 0.01, 0.15 * w); l.rotation.x = -0.42; body.add(l); }
  } else if (s.pattern === 5) { // robe disco : jupe évasée à paillettes
    const skirt = new THREE.Mesh(geo("skirt", () => new THREE.CylinderGeometry(0.3, 0.46, 0.26, 28, 1, true)), topM.clone()); skirt.material.side = THREE.DoubleSide;
    skirt.scale.set(w, 1, 1); skirt.position.set(0, seatY - 0.02, 0.1); body.add(skirt);
  } else if (s.pattern === 7) { // chemise hawaïenne : col ouvert
    const colG = geo("collar", () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.17, 0.02); sh.lineTo(0.05, -0.2); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }); });
    for (const side of [-1, 1]) { const c = ink(new THREE.Mesh(colG, topM), 1.04); c.scale.x = side; c.position.set(side * 0.02, neckY - 0.03, 0.12 * w); c.rotation.x = -0.55; body.add(c); }
  }
  // jambes assises : cuisses vers l'avant, tibias évasés (pattes d'éléphant), chaussures arrondies
  const thighG = geo("thigh", () => new THREE.CapsuleGeometry(0.105, 0.3, 4, 12)), flareG = geo("flare", () => new THREE.CylinderGeometry(0.1, 0.17, 0.4, 16));
  const shoeG = geo("shoe", () => new THREE.SphereGeometry(0.11, 16, 10));
  for (const side of [-1, 1]) {
    const x = side * 0.14 * w;
    const thigh = new THREE.Mesh(thighG, pantsM); thigh.rotation.x = Math.PI / 2; thigh.position.set(x, seatY + 0.04, 0.2); body.add(thigh);
    const knee = new THREE.Mesh(geo("knee", () => new THREE.SphereGeometry(0.108, 14, 10)), pantsM); knee.position.set(x, seatY + 0.03, 0.4); body.add(knee); // genou arrondi
    const shin = new THREE.Mesh(flareG, pantsM); shin.position.set(x, seatY - 0.17, 0.42); body.add(shin);
    const shoe = new THREE.Mesh(shoeG, dark); shoe.scale.set(0.9, 0.55, 1.4); shoe.position.set(x, seatY - 0.44, 0.5); body.add(shoe);
  }
  // bras (pivot à l'épaule pour les animations), mains en moufle
  const armG = geo("arm", () => new THREE.CapsuleGeometry(0.07, 0.3, 4, 12)), handG = geo("hand", () => new THREE.SphereGeometry(0.085, 16, 12));
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * (0.28 * w + 0.03), neckY - 0.09, 0);
    const a = new THREE.Mesh(armG, topM); a.position.y = -0.2; pivot.add(a);
    const h = new THREE.Mesh(handG, tone); h.position.y = -0.42; h.scale.set(1, 1.05, 0.9); pivot.add(h);
    if (s.pattern === 6) { const st = new THREE.Mesh(geo("tstripe", () => new THREE.CapsuleGeometry(0.018, 0.3, 3, 6)), toon("#f2e3c6")); st.position.set(side * 0.06, -0.2, 0); pivot.add(st); } // survêtement : bandes blanches
    pivot.rotation.z = side * 0.12; body.add(pivot); arms.push(pivot);
  }
  if (s.pattern === 6) { const zip = new THREE.Mesh(geo("zip", () => new THREE.BoxGeometry(0.02, 0.34, 0.02)), toon("#f2e3c6")); zip.position.set(0, seatY + torsoH * 0.55, 0.28 * w); zip.rotation.x = -0.12; body.add(zip); }
  // objet tenu dans la main gauche
  if (s.held) arms[0].add(heldObject(s.held, topCol));
  // tête : grosse et ronde, style figurine
  // cou : relie la tête au torse (plus aucun vide entre les deux)
  const neck = new THREE.Mesh(geo("neck", () => new THREE.CylinderGeometry(0.1, 0.12, 0.18, 16)), tone); neck.position.y = neckY - 0.01; body.add(neck);
  const head = new THREE.Group(); head.position.y = neckY + 0.31; body.add(head);
  const skull = ink(new THREE.Mesh(geo("head", () => new THREE.SphereGeometry(0.36, 36, 28)), tone), 1.045);
  skull.scale.set(1, 0.96, 0.95); head.add(skull);
  for (const side of [-1, 1]) { const ear = new THREE.Mesh(geo("ear", () => new THREE.SphereGeometry(0.075, 14, 10)), tone); ear.position.set(side * 0.35, -0.02, 0); head.add(ear); }
  const add = (g, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (sx) o.scale.set(sx, sy, sz); head.add(o); return o; };
  // yeux : blanc, pupille, petit reflet (c'est ce qui donne vie au personnage)
  const eyeW = geo("eyeW", () => new THREE.SphereGeometry(0.085, 20, 14)), pup = geo("pup", () => new THREE.SphereGeometry(0.052, 16, 12)), glint = geo("glint", () => new THREE.SphereGeometry(0.018, 8, 6));
  const eyes = [];
  for (const side of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(side * 0.13, 0.04, 0.3); head.add(e);
    const wht = new THREE.Mesh(eyeW, flat("#fbf6ea")); wht.scale.set(1, 1.15, 0.55); e.add(wht);
    const p = new THREE.Mesh(pup, dark); p.position.set(0, -0.005, 0.035); p.scale.set(1, 1.1, 0.6); e.add(p);
    const gl = new THREE.Mesh(glint, flat("#ffffff")); gl.position.set(0.02, 0.025, 0.07); e.add(gl);
    eyes.push(e);
  }
  // sourcils (bougent avec les émotions), nez, joues roses
  const browG = geo("brow", () => new THREE.CapsuleGeometry(0.018, 0.08, 3, 8)), brows = [];
  for (const side of [-1, 1]) { const b = add(browG, hairM, side * 0.13, 0.155, 0.32); b.rotation.z = Math.PI / 2 + side * 0.08; brows.push(b); }
  add(geo("nose", () => new THREE.SphereGeometry(0.05, 14, 10)), toon(new THREE.Color(toneCol).multiplyScalar(0.88).getStyle()), 0, -0.04, 0.35, 1, 0.85, 0.8);
  for (const side of [-1, 1]) add(geo("blush", () => new THREE.SphereGeometry(0.06, 12, 8)), flat("#f08a7a", { transparent: true, opacity: 0.45 }), side * 0.21, -0.07, 0.28, 1, 0.6, 0.3);
  // bouche : expression de base + deux expressions d'émotion (déçu, panique) que la scène active pendant le jeu
  const mouth = new THREE.Group(); head.add(mouth);
  let base;
  if (s.face === 0 || s.face === 1) {
    base = new THREE.Mesh(geo("smile" + s.face, () => new THREE.TorusGeometry(s.face ? 0.1 : 0.075, s.face ? 0.028 : 0.017, 8, 16, Math.PI)), dark);
    base.rotation.z = Math.PI; base.position.set(0, -0.12, 0.33);
  } else if (s.face === 2) {
    base = new THREE.Mesh(geo("oh", () => new THREE.TorusGeometry(0.04, 0.017, 8, 16)), dark); base.position.set(0, -0.14, 0.335);
  } else {
    base = new THREE.Mesh(geo("line", () => new THREE.CapsuleGeometry(0.013, 0.1, 3, 6)), dark); base.rotation.z = Math.PI / 2; base.position.set(0, -0.14, 0.335);
  }
  if (s.face === 4) { const mo = add(geo("stache", () => new THREE.CapsuleGeometry(0.035, 0.15, 4, 10)), hairM, 0, -0.085, 0.34); mo.rotation.z = Math.PI / 2; }
  const sad = new THREE.Mesh(geo("sad", () => new THREE.TorusGeometry(0.07, 0.018, 8, 16, Math.PI)), dark); sad.position.set(0, -0.18, 0.325);
  const panic = new THREE.Mesh(geo("panic", () => new THREE.SphereGeometry(0.06, 14, 10)), toon("#5a1a12")); panic.scale.set(1, 1.3, 0.4); panic.position.set(0, -0.15, 0.325);
  sad.visible = panic.visible = false; mouth.add(base, sad, panic);
  // barbe
  if (s.beard === 1) { const b = add(geo("beard", () => new THREE.SphereGeometry(0.34, 24, 14, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42)), hairM, 0, -0.01, 0.03, 1.03, 1.05, 1.06); ink(b, 1.03); mouth.position.z += 0.04; }
  if (s.beard === 2) { const b = add(geo("goatee", () => new THREE.ConeGeometry(0.06, 0.15, 12)), hairM, 0, -0.29, 0.25); b.rotation.x = Math.PI; }
  if (s.beard === 3) for (const side of [-1, 1]) add(geo("burn", () => new THREE.CapsuleGeometry(0.035, 0.14, 3, 8)), hairM, side * 0.335, -0.06, 0.07);
  // coiffure (contour foncé sur les grandes masses)
  const cap = geo("hairCap", () => new THREE.SphereGeometry(0.375, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const ball = geo("ball", () => new THREE.SphereGeometry(0.2, 20, 14));
  const hairCap = (sy = 0.85) => { const h = ink(add(cap, hairM, 0, 0.05, -0.03, 1, sy, 1), 1.035); h.rotation.x = -0.28; return h; };
  switch (s.hair) {
    case 1: hairCap(); break;
    case 2: ink(add(ball, hairM, 0, 0.17, -0.06, 2.45, 2.1, 2.2), 1.04); break;
    case 3: hairCap(); ink(add(geo("long", () => new THREE.CapsuleGeometry(0.3, 0.32, 6, 18)), hairM, 0, -0.16, -0.12, 1.22, 1, 0.75), 1.03); break; // volume de cheveux qui tombe dans le dos
    case 4: for (let i = 0; i < 4; i++) add(geo("spike", () => new THREE.ConeGeometry(0.07, 0.24, 8)), hairM, 0, 0.38 - i * 0.03, 0.15 - i * 0.12).rotation.x = -0.3 - i * 0.25; break;
    case 5: hairCap(0.8); ink(add(ball, hairM, 0, 0.38, -0.12, 0.7, 0.7, 0.7), 1.05); break;
    case 6: hairCap(); ink(add(ball, hairM, 0, 0.28, 0.14, 1.45, 0.8, 1.25), 1.04); break;
    case 7: hairCap(); ink(add(ball, hairM, -0.37, 0.02, -0.05, 0.6, 0.9, 0.6), 1.05); ink(add(ball, hairM, 0.37, 0.02, -0.05, 0.6, 0.9, 0.6), 1.05); break;
    case 8: hairCap(0.75); ink(add(geo("mullet", () => new THREE.CapsuleGeometry(0.2, 0.25, 4, 12)), hairM, 0, -0.24, -0.26, 1.2, 1, 0.6), 1.04); break; // court devant, long derrière
  }
  // chapeau
  const hatM = toon(s.hat === 3 ? topCol : s.hat === 4 ? "#8a5a2b" : "#24160e");
  switch (s.hat) {
    case 1: ink(add(cap, toon(topCol), 0, 0.05, 0, 1.03, 0.75, 1.03), 1.03); add(geo("visor", () => new THREE.CylinderGeometry(0.21, 0.21, 0.03, 24, 1, false, -Math.PI / 2, Math.PI)), toon(topCol), 0, 0.13, 0.24); break;
    case 2: add(geo("brim", () => new THREE.CylinderGeometry(0.44, 0.44, 0.03, 28)), hatM, 0, 0.28, 0); ink(add(geo("crown", () => new THREE.CylinderGeometry(0.25, 0.27, 0.44, 24)), hatM, 0, 0.5, 0), 1.04); break;
    case 3: ink(add(cap, hatM, 0, 0.06, 0, 1.06, 1.05, 1.06), 1.03); add(geo("pom", () => new THREE.SphereGeometry(0.08, 12, 10)), toon("#f2e3c6"), 0, 0.45, 0); break;
    case 4: add(geo("cbrim", () => new THREE.CylinderGeometry(0.58, 0.58, 0.03, 28)), hatM, 0, 0.26, 0).scale.set(1, 1, 0.8); ink(add(geo("ccrown", () => new THREE.CylinderGeometry(0.23, 0.28, 0.3, 20)), hatM, 0, 0.4, 0), 1.04); break;
    case 5: add(geo("band", () => new THREE.TorusGeometry(0.34, 0.04, 8, 28)), toon("#e7a72a"), 0, 0.13, 0).rotation.x = Math.PI / 2 - 0.15; break;
    case 6: { // couronne (débloquée par une victoire)
      const gold = toon("#f2c14e", { emissive: new THREE.Color("#7a5200"), emissiveIntensity: 0.35 });
      add(geo("crownBand", () => new THREE.CylinderGeometry(0.27, 0.27, 0.14, 24, 1, true)), gold, 0, 0.34, 0);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(geo("crownTip", () => new THREE.ConeGeometry(0.05, 0.14, 8)), gold, Math.sin(a) * 0.25, 0.47, Math.cos(a) * 0.25); }
      add(geo("gem", () => new THREE.SphereGeometry(0.04, 10, 8)), toon("#c8372d"), 0, 0.34, 0.27);
      break;
    }
  }
  // accessoire
  const goldM = toon("#f2c14e");
  if (s.extra === 1) for (const side of [-1, 1]) { const b = new THREE.Mesh(geo("bow", () => new THREE.ConeGeometry(0.07, 0.14, 4)), toon("#c8372d")); b.rotation.z = side * Math.PI / 2; b.position.set(side * 0.07, neckY - 0.06, 0.2 * w); body.add(b); }
  if (s.extra === 2) for (const side of [-1, 1]) add(geo("earring", () => new THREE.SphereGeometry(0.035, 10, 8)), goldM, side * 0.36, -0.1, 0.02);
  if (s.extra === 3) { const n = new THREE.Mesh(geo("neck", () => new THREE.TorusGeometry(0.19, 0.022, 8, 24)), goldM); n.rotation.x = Math.PI / 2 - 0.35; n.position.set(0, neckY - 0.05, 0.03); body.add(n); }
  // lunettes
  if (s.glasses) {
    const lensM = s.glasses === 3 ? toon("#1d120b") : flat("#d9e6e2", { transparent: true, opacity: 0.35 });
    for (const side of [-1, 1]) {
      if (s.glasses === 1) add(geo("ring", () => new THREE.TorusGeometry(0.085, 0.014, 8, 20)), dark, side * 0.13, 0.04, 0.345);
      else { add(geo("lens", () => new THREE.BoxGeometry(0.19, 0.14, 0.02)), lensM, side * 0.13, 0.03, 0.35); add(geo("frame", () => new THREE.BoxGeometry(0.21, 0.03, 0.025)), dark, side * 0.13, 0.11, 0.355); }
    }
    add(geo("bridge", () => new THREE.BoxGeometry(0.07, 0.015, 0.015)), dark, 0, 0.06, 0.35);
  }
  // bot : antenne de robot sur la tête (pour les distinguer d'un coup d'œil des vrais joueurs)
  if (opts.bot) {
    const stick = new THREE.Mesh(geo("antenna", () => new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6)), toon("#9aa0a6")); stick.position.set(0, 0.52, 0); head.add(stick);
    const tip = ink(new THREE.Mesh(geo("antTip", () => new THREE.SphereGeometry(0.06, 12, 10)), toon("#c8372d", { emissive: new THREE.Color("#ff3a2a"), emissiveIntensity: 0.6 })), 1.08); tip.position.set(0, 0.71, 0); head.add(tip);
  }
  root.scale.setScalar(sc);
  // pancarte brandie au-dessus de la tête
  let signG = null;
  if (opts.sign) {
    signG = new THREE.Group(); signG.position.set(0.38, neckY + 0.95, 0.1); signG.rotation.z = -0.12;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: signTexture(opts.sign), side: THREE.DoubleSide }));
    const stick = new THREE.Mesh(geo("stick", () => new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6)), toon("#8a5a2b")); stick.position.y = -0.5;
    signG.add(board, stick); body.add(signG);
  }
  if (opts.mic) { const mic = new THREE.Group(); mic.add(new THREE.Mesh(geo("micH", () => new THREE.CylinderGeometry(0.025, 0.02, 0.22, 10)), dark)); const b2 = new THREE.Mesh(geo("micB", () => new THREE.SphereGeometry(0.055, 12, 10)), toon("#9aa0a6")); b2.position.y = 0.13; mic.add(b2); mic.position.set(0, -0.48, 0.06); arms[1].add(mic); }
  // ombres : chaque morceau projette son ombre (le contour non)
  root.traverse(o => { if (o.isMesh && !o.userData.outline) o.castShadow = true; });
  root.userData.parts = { body, head, armL: arms[0], armR: arms[1], torso, mouth: { base, sad, panic }, sign: signG, brows, eyes };
  root.userData.height = (neckY + 0.7) * sc;
  return root;
}

function heldObject(k, topCol) {
  const g = new THREE.Group(); g.position.set(0, -0.44, 0.06);
  const stick = (len, col = "#8a5a2b") => { const m = new THREE.Mesh(geo("hstick" + len, () => new THREE.CylinderGeometry(0.016, 0.016, len, 6)), toon(col)); m.position.y = len / 2 - 0.05; return m; };
  if (k === 1) { // pom-pom
    for (const [c, r] of [["#e7a72a", 0], ["#c8372d", 0.7]]) { const p = new THREE.Mesh(geo("pompom", () => new THREE.IcosahedronGeometry(0.15, 1)), toon(c, { flatShading: true })); p.rotation.set(r, r, 0); p.position.y = 0.05; g.add(p); }
  } else if (k === 2) { // ballon au bout d'une ficelle
    const str = new THREE.Mesh(geo("string", () => new THREE.CylinderGeometry(0.005, 0.005, 1.05, 4)), toon("#f2e3c6")); str.position.set(-0.05, 0.5, 0.12); str.rotation.x = 0.12; g.add(str);
    const b = ink(new THREE.Mesh(geo("balloon", () => new THREE.SphereGeometry(0.17, 20, 14)), toon("#c8372d")), 1.04); b.scale.set(1, 1.2, 1); b.position.set(-0.05, 1.12, 0.19); g.add(b);
  } else if (k >= 3 && k <= 9) { // drapeaux (carrés) et fanion (triangle)
    g.rotation.set(0.25, 0, 0.3); g.add(stick(0.95)); // brandi au-dessus de l'épaule, un peu vers l'extérieur
    if (k === 9) {
      const p = new THREE.Mesh(geo("pennant", () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.4, -0.09); sh.lineTo(0, -0.18); sh.closePath(); return new THREE.ShapeGeometry(sh); }), toon(topCol === "#e2611f" ? "#2f7d74" : "#e2611f", { side: THREE.DoubleSide }));
      p.position.set(0.015, 0.86, 0); g.add(p);
    } else {
      const tex = canvasTex("flag" + k, 64, 64, FLAGS[k]);
      const f = new THREE.Mesh(geo("flagPlane", () => new THREE.PlaneGeometry(0.36, 0.36)), new THREE.MeshToonMaterial({ map: tex, gradientMap: gradientMap(), side: THREE.DoubleSide }));
      f.position.set(-0.195, 0.72, 0); g.add(f); // le drapeau flotte côté extérieur
    }
  } else if (k === 10) { // trophée
    const gold = toon("#f2c14e", { emissive: new THREE.Color("#7a5200"), emissiveIntensity: 0.35 });
    const cup = new THREE.Mesh(geo("cup", () => new THREE.LatheGeometry([[0.02, 0], [0.04, 0.02], [0.03, 0.08], [0.05, 0.1], [0.13, 0.2], [0.14, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)), 20)), gold);
    cup.position.y = 0.02; g.add(cup);
    for (const side of [-1, 1]) { const h = new THREE.Mesh(geo("cupH", () => new THREE.TorusGeometry(0.05, 0.012, 6, 12)), gold); h.position.set(side * 0.14, 0.26, 0); g.add(h); }
  } else if (k === 11) { // baguette étoile
    g.rotation.x = 0.3; g.add(stick(0.5, "#f2e3c6"));
    const st = new THREE.Mesh(geo("starW", () => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.05 : 0.12; sh[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); }),
      toon("#f2c14e", { emissive: new THREE.Color("#ffcc33"), emissiveIntensity: 0.6 }));
    st.position.set(0, 0.5, -0.015); g.add(st);
  } else if (k === 12) { // mégaphone
    const m = new THREE.Mesh(geo("megaphone", () => new THREE.CylinderGeometry(0.04, 0.13, 0.32, 18, 1, true)), toon("#f2e3c6", { side: THREE.DoubleSide }));
    m.rotation.x = Math.PI / 2; m.position.set(0, 0.04, 0.16); g.add(m);
    const ring = new THREE.Mesh(geo("megaRing", () => new THREE.TorusGeometry(0.13, 0.012, 6, 20)), toon("#c8372d")); ring.position.set(0, 0.04, 0.32); g.add(ring);
  }
  g.traverse(o => { if (o.isMesh && !o.userData.outline) o.castShadow = true; });
  return g;
}

// Expression du visage : "base", "sad" (déçu) ou "panic" (bouche grande ouverte, sourcils relevés)
export function mood(avatar, m) {
  const P = avatar.userData.parts, M = P.mouth; if (!M || avatar.userData.mood === m) return;
  M.base.visible = m === "base"; M.sad.visible = m === "sad"; M.panic.visible = m === "panic"; avatar.userData.mood = m;
  if (P.brows) P.brows.forEach((b, i) => { const side = i ? 1 : -1; b.position.y = m === "panic" ? 0.2 : 0.155; b.rotation.z = Math.PI / 2 + side * (m === "sad" ? -0.3 : m === "panic" ? 0.25 : 0.08); });
  if (P.eyes) P.eyes.forEach(e => e.scale.setScalar(m === "panic" ? 1.18 : 1));
}

// Change temporairement la teinte d'un personnage (flash rouge/vert) en clonant ses matériaux une fois.
export function tint(avatar, color, k) {
  avatar.traverse(o => {
    if (!o.isMesh || o.userData.outline || !o.material.isMeshToonMaterial) return;
    if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; }
    o.material.emissive.set(color); o.material.emissiveIntensity = k;
  });
}
