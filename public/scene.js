// Amphithéâtre 3D : gradins en arc face à la scène, un personnage par siège occupé.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildAvatar, toon, tint, mood } from "./avatar.js";

const C = { cream: "#f2e3c6", brown: "#3b2416", dark: "#1a0f08", orange: "#e2611f", mustard: "#e7a72a", teal: "#2f7d74", red: "#c8372d", green: "#7fae3c" };
const R0 = 6, RGAP = 1.55, RISE = 0.62, SPACING = 1.15, STAGE_Z = 1.2;

export function webglOK() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; }
}

function sunburst() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d");
  g.fillStyle = C.brown; g.fillRect(0, 0, 1024, 512);
  const cols = [C.orange, C.mustard, "#8c3b2a", C.cream], cx = 512, cy = 560;
  for (let i = 0; i < 28; i++) {
    const a0 = Math.PI + (i / 28) * Math.PI, a1 = a0 + Math.PI / 28;
    g.fillStyle = cols[i % 4]; g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * 1400, cy + Math.sin(a0) * 1400); g.lineTo(cx + Math.cos(a1) * 1400, cy + Math.sin(a1) * 1400); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  const v = g.createRadialGradient(cx, cy, 150, cx, cy, 760); v.addColorStop(0, "rgba(26,15,8,0)"); v.addColorStop(1, "rgba(26,15,8,.85)");
  g.fillStyle = v; g.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const heartTex = [];
function hearts(n) {
  if (heartTex[n]) return heartTex[n];
  const c = document.createElement("canvas"); c.width = 128; c.height = 40; const g = c.getContext("2d");
  for (let i = 0; i < 3; i++) {
    const x = 22 + i * 42, y = 20;
    g.fillStyle = i < n ? C.red : "rgba(26,15,8,.55)"; g.strokeStyle = C.cream; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y + 12); g.bezierCurveTo(x - 20, y - 2, x - 10, y - 16, x, y - 6); g.bezierCurveTo(x + 10, y - 16, x + 20, y - 2, x, y + 12); g.fill(); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (heartTex[n] = t);
}
function sector(rIn, rOut, a, depth) {
  const s = new THREE.Shape(), N = 40;
  for (let k = 0; k <= N; k++) { const t = -a + (2 * a * k) / N; s[k ? "lineTo" : "moveTo"](rOut * Math.sin(t), rOut * Math.cos(t)); }
  for (let k = N; k >= 0; k--) { const t = -a + (2 * a * k) / N; s.lineTo(rIn * Math.sin(t), rIn * Math.cos(t)); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); return g;
}

export function createStage(parent, rows, h, quality = {}) {
  const low = !!quality.low;
  const renderer = new THREE.WebGLRenderer({ antialias: !low, powerPreference: low ? "low-power" : "high-performance" });
  renderer.setPixelRatio(low ? 1 : Math.min(Math.max(devicePixelRatio, 1.5), 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  parent.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.dark); scene.fog = new THREE.Fog(C.dark, 26, 48);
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
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), toon("#24160e")); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ map: sunburst(), fog: false })); back.position.set(0, 9, -24); scene.add(back);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.35, 40), toon(C.teal)); stage.position.set(0, 0.17, STAGE_Z); stage.receiveShadow = true; scene.add(stage);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.06, 6, 60), toon(C.mustard)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.36, STAGE_Z); scene.add(rim);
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
  let hostAv = null, hostKey = "";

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
  const legM = toon("#3b2416"), seats = [], chairM = toon(C.mustard), chairBackM = toon(C.orange), pickM = toon(C.mustard, { emissive: new THREE.Color(C.mustard), emissiveIntensity: 0.3 });
  const burntM = toon("#3a2a20"), burntBackM = toon("#2c1d14"), closedM = toon("#4a3526");
  const chairSeatG = new RoundedBoxGeometry(0.72, 0.12, 0.56, 3, 0.05), chairBackG = new RoundedBoxGeometry(0.72, 0.6, 0.1, 3, 0.045), legG = new THREE.CylinderGeometry(0.035, 0.035, 0.27, 8);
  // figurants : silhouettes simples et grisées, pour que la salle ne paraisse pas vide
  const extraM = toon("#6b5546"), extraBodyG = new THREE.CapsuleGeometry(0.26, 0.4, 3, 8), extraHeadG = new THREE.SphereGeometry(0.24, 10, 8);
  const riserM = toon("#c4541c");
  let k = 0;
  rows.forEach((n, ri) => {
    const R = R0 + ri * RGAP, y = ri * RISE + 0.05, step = SPACING / R, half = ((n - 1) / 2) * step;
    // quinconce : un rang sur deux décalé d un quart de place à gauche, l autre à droite (les têtes de derrière restent visibles)
    const shift = (ri % 2 ? 0.25 : -0.25) * step;
    // marche : dessus brun, côtés (contremarche) orange. Elle déborde de 15 cm devant la marche précédente :
    // les parois ne sont jamais au même endroit, donc plus de scintillement entre deux rangées.
    const tier = new THREE.Mesh(sector(R - 0.92, R + 0.78, half + step * 1.15, y), [toon(ri % 2 ? "#5a3520" : "#6b3f24"), riserM]); tier.receiveShadow = true; scene.add(tier);
    for (let c = 0; c < n; c++, k++) {
      const a = -half + c * step + shift, g = new THREE.Group();
      g.position.set(R * Math.sin(a), y, -R * Math.cos(a)); g.rotation.y = -a;
      const seatM = new THREE.Mesh(chairSeatG, chairM); seatM.position.set(0, 0.32, 0); g.add(seatM);
      const backM = new THREE.Mesh(chairBackG, chairBackM); backM.position.set(0, 0.62, -0.3); g.add(backM);
      seatM.castShadow = backM.castShadow = true; seatM.receiveShadow = backM.receiveShadow = true;
      for (const x of [-0.28, 0.28]) { const leg = new THREE.Mesh(legG, legM); leg.position.set(x, 0.14, 0.05); g.add(leg); }
      seatM.userData.seat = backM.userData.seat = k;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hearts(3), depthTest: false, transparent: true }));
      sprite.scale.set(0.75, 0.24, 1); sprite.visible = false; sprite.renderOrder = 5; g.add(sprite);
      const extra = new THREE.Group(); const eb = new THREE.Mesh(extraBodyG, extraM); eb.position.y = 0.72; const eh = new THREE.Mesh(extraHeadG, extraM); eh.position.y = 1.25; eb.castShadow = eh.castShadow = true; extra.add(eb, eh); extra.visible = false; g.add(extra);
      scene.add(g);
      seats.push({ g, seatM, backM, sprite, extra, av: null, key: "", anim: { t0: 0, kind: "" }, phase0: Math.random() * 6 });
    }
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 30), new THREE.MeshBasicMaterial({ color: C.mustard })); ring.rotation.x = Math.PI / 2; ring.visible = false; scene.add(ring);

  // finale : les deux derniers descendent sur la scène, face à face
  const duel = new Map(); // id -> avatar sur scène
  const DUEL_POS = [{ x: -1.3, ry: 0.5 }, { x: 0.9, ry: -0.5 }];
  const duelStoolG = new THREE.CylinderGeometry(0.3, 0.36, 0.42, 20);

  // --- état venant du serveur ---
  let S = null, prev = null, raf = 0, endAt = 0, openAt = -1;
  const clock = new THREE.Clock();
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = new THREE.Vector2();

  function set(state) {
    prev = S; S = state;
    const now = clock.getElapsedTime();
    const hk = S.host.id + JSON.stringify(S.host.skin);
    if (hk !== hostKey) { if (hostAv) scene.remove(hostAv); hostAv = buildAvatar(S.host.skin, { mic: true }); hostAv.position.set(HOST.x, 0.72, HOST.z); hostAv.rotation.y = HOST.ry; hostAv.scale.setScalar(1.1); scene.add(hostAv); hostKey = hk; }
    if (prev && prev.phase === "lobby" && S.phase === "wait") openAt = now; // générique d'ouverture
    const burnt = new Set(S.burnt || []), alive = S.seats.filter(s => s && s.h > 0), fill = S.phase !== "lobby" && S.count < 30;
    S.seats.forEach((s, i) => {
      const st = seats[i], key = s ? s.id + JSON.stringify(s.skin) + (s.sign || "") : "";
      if (key !== st.key) {
        if (st.av) { st.g.remove(st.av); st.av = null; }
        if (s) { st.av = buildAvatar(s.skin, { sign: s.sign }); st.av.position.set(0, 0.06, 0.05); st.g.add(st.av); st.av.userData.parts.body.traverse(o => { if (o.isMesh) o.userData.seat = i; }); st.anim = { t0: now, kind: "sit" }; }
        st.key = key;
      }
      const closed = i >= (S.openSeats || 80), pickable = !s && S.phase === "lobby" && !S.isHost && !closed;
      st.seatM.material = burnt.has(i) && !s ? burntM : closed ? closedM : pickable ? pickM : chairM;
      st.backM.material = burnt.has(i) && !s ? burntBackM : closed ? closedM : chairBackM;
      st.extra.visible = fill && !s && !burnt.has(i) && !closed && (i * 7) % 3 !== 0; // pas tous les sièges : un public clairsemé
      st.sprite.visible = !!s && S.phase !== "lobby" && st.av.visible;
      if (s) { st.sprite.map = null; st.sprite.material.map = hearts(Math.max(0, s.h)); st.sprite.position.y = st.av.userData.height * 0.88 + 0.35; if (st.av.userData.parts.sign) st.av.userData.parts.sign.visible = S.phase === "lobby" || S.phase === "wait" || S.phase === "end"; }
      if (s && S.phase === "rev" && prev && prev.phase === "q") st.anim = { t0: now, kind: s.lost ? (s.h <= 0 ? "eject" : "hit") : "good" };
      if (s && (S.phase === "ann" || S.phase === "q") && prev && prev.phase === "rev") { st.anim = { t0: now, kind: "" }; if (st.av) { st.av.visible = true; tint(st.av, "#000", 0); } }
    });
    // finale à deux
    // seulement s'il y a eu au moins une éjection (une émission à 2 joueurs n'est pas une « finale »)
    const ejected = burnt.size > 0 || S.seats.some(s => s && s.h <= 0);
    const finale = alive.length === 2 && ejected && ["ann", "q", "rev"].includes(S.phase) && !S.winners.length;
    const want = finale ? alive.map(s => s.id) : [];
    for (const [id, av] of duel) if (!want.includes(id)) { scene.remove(av); duel.delete(id); }
    want.forEach((id, j) => {
      if (duel.has(id)) return; const s = alive.find(x => x.id === id);
      // finaliste assis sur un tabouret haut, au centre de la scène
      const g = new THREE.Group(); g.position.set(DUEL_POS[j].x, 0.35, STAGE_Z - 0.4); g.rotation.y = DUEL_POS[j].ry; // face à la caméra, légèrement tournés l un vers l autre
      const stool = new THREE.Mesh(duelStoolG, toon(C.mustard)); stool.position.y = 0.21; stool.castShadow = stool.receiveShadow = true; g.add(stool);
      const av = buildAvatar(s.skin); av.position.y = 0.36; av.scale.setScalar(1.15); g.add(av);
      g.userData = { ...av.userData, height: av.userData.height * 1.15 + 0.36, id }; scene.add(g); duel.set(id, g);
    });
    // au podium, le gagnant et les suivants ne sont plus aussi dans les gradins (pas de doublon)
    const onPodium = S.phase === "end" && S.ranking ? new Set(S.ranking.slice(0, 3).map(r => r.name)) : null;
    S.seats.forEach((s, i) => {
      const st = seats[i]; if (!st.av || !s) return;
      st.av.visible = !duel.has(s.id) && !(onPodium && onPodium.has(s.name)) && !(st.anim.kind === "eject" && now - st.anim.t0 > 3);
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
    if (hostAv) { const p = hostAv.userData.parts; p.armR.rotation.z = 0.12 + (S && (S.phase === "q" || S.phase === "ann") ? 1.2 + Math.sin(t * 3) * 0.2 : 0); p.body.position.y = Math.sin(t * 2) * 0.02; }
    // confettis
    if (confetti.visible) { for (let i = 0; i < CONF; i++) { confP[i * 3] += confV[i * 3] * dt; confP[i * 3 + 1] += confV[i * 3 + 1] * dt; confP[i * 3 + 2] += confV[i * 3 + 2] * dt; if (confP[i * 3 + 1] < 0.4) confP[i * 3 + 1] = 0.4; } confG.attributes.position.needsUpdate = true; }
    podiumAvs.forEach((av, i) => { const p = av.userData.parts; p.body.position.y = i === 0 ? Math.abs(Math.sin(t * 5)) * 0.25 : 0; p.armL.rotation.z = -2.5; p.armR.rotation.z = 2.5 + Math.sin(t * 6 + i) * 0.2; });
    for (const [id, av] of duel) { const p = av.userData.parts, s = S && S.seats.find(x => x && x.id === id); p.body.position.y = Math.sin(t * 3) * 0.03; if (s && s.answered) p.armR.rotation.z = 2.5; else p.armR.rotation.z = 0.12; mood(av, rem <= 3 && s && !s.answered ? "panic" : "base"); }
    seats.forEach((st, i) => {
      if (st.extra.visible) st.extra.position.y = Math.abs(Math.sin(t * 2 + st.phase0)) * (S && S.phase === "rev" ? 0.12 : 0.02);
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
    set, emote, headScreen,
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
