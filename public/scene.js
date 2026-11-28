// Amphithéâtre 3D : gradins en arc face à la scène, un personnage par siège occupé.
import * as THREE from "three";
import { buildAvatar, toon, tint } from "./avatar.js";

const C = { cream: "#f2e3c6", brown: "#3b2416", dark: "#1a0f08", orange: "#e2611f", mustard: "#e7a72a", teal: "#2f7d74", red: "#c8372d", green: "#7fae3c" };
const R0 = 6, RGAP = 1.55, RISE = 0.62, SPACING = 1.15;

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

export function createStage(parent, rows, h) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  parent.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.dark); scene.fog = new THREE.Fog(C.dark, 26, 48);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight("#ffe7c2", "#2a160b", 1.6));
  const key = new THREE.DirectionalLight("#fff1d6", 1.6); key.position.set(3, 10, 12); scene.add(key);
  const spot = new THREE.SpotLight("#ffd27a", 0, 40, 0.18, 0.6, 1); spot.position.set(0, 12, 4); scene.add(spot, spot.target);

  // sol, fond en rayons de soleil, scène ronde avec ampoules
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), toon("#24160e")); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ map: sunburst(), fog: false })); back.position.set(0, 9, -24); scene.add(back);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.35, 40), toon(C.teal)); stage.position.set(0, 0.17, 1.2); scene.add(stage);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.06, 6, 60), toon(C.mustard)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.36, 1.2); scene.add(rim);
  const bulbs = [], bulbG = new THREE.SphereGeometry(0.07, 8, 6);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, b = new THREE.Mesh(bulbG, new THREE.MeshBasicMaterial({ color: "#ffe9a8" }));
    b.position.set(Math.sin(a) * 3.48, 0.2, 1.2 + Math.cos(a) * 3.48); scene.add(b); bulbs.push(b);
  }
  // pupitre de l'animateur
  // l'animateur est de trois quarts, côté droit de la scène, tourné vers le public ; le pupitre est devant lui
  const HOST = { x: 2.6, z: 0.2, ry: -2.3 }, hdx = Math.sin(HOST.ry) * 0.85, hdz = Math.cos(HOST.ry) * 0.85;
  const desk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.9, 6), toon(C.orange)); desk.position.set(HOST.x + hdx, 0.8, HOST.z + hdz); scene.add(desk);
  const deskTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 6), toon(C.cream)); deskTop.position.set(HOST.x + hdx, 1.28, HOST.z + hdz); scene.add(deskTop);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.5, 16), toon(C.mustard)); stool.position.set(HOST.x, 0.6, HOST.z); scene.add(stool);
  let hostAv = null, hostKey = "";

  // gradins + chaises
  const seats = [], chairM = toon(C.mustard), chairBackM = toon(C.orange), pickM = toon(C.mustard, { emissive: new THREE.Color(C.mustard), emissiveIntensity: 0.3 });
  const chairSeatG = new THREE.BoxGeometry(0.72, 0.1, 0.55), chairBackG = new THREE.BoxGeometry(0.72, 0.6, 0.08);
  let k = 0;
  rows.forEach((n, ri) => {
    const R = R0 + ri * RGAP, y = ri * RISE + 0.05, step = SPACING / R, half = ((n - 1) / 2) * step;
    const tier = new THREE.Mesh(sector(R - 0.78, R + 0.78, half + step * 0.9, y), toon(ri % 2 ? "#5a3520" : "#6b3f24")); scene.add(tier);
    const lip = new THREE.Mesh(sector(R - 0.8, R - 0.72, half + step * 0.9, y + 0.02), toon(C.orange)); scene.add(lip);
    for (let c = 0; c < n; c++, k++) {
      const a = -half + c * step, g = new THREE.Group();
      g.position.set(R * Math.sin(a), y, -R * Math.cos(a)); g.rotation.y = -a;
      const seatM = new THREE.Mesh(chairSeatG, chairM); seatM.position.set(0, 0.32, 0); g.add(seatM);
      const backM = new THREE.Mesh(chairBackG, chairBackM); backM.position.set(0, 0.62, -0.3); g.add(backM);
      seatM.userData.seat = backM.userData.seat = k;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hearts(3), depthTest: false, transparent: true }));
      sprite.scale.set(0.75, 0.24, 1); sprite.visible = false; sprite.renderOrder = 5; g.add(sprite);
      scene.add(g);
      seats.push({ g, seatM, backM, sprite, av: null, key: "", anim: { t0: 0, kind: "" }, phase0: Math.random() * 6 });
    }
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 30), new THREE.MeshBasicMaterial({ color: C.mustard })); ring.rotation.x = Math.PI / 2; ring.visible = false; scene.add(ring);

  // --- état venant du serveur ---
  let S = null, prev = null, clock = new THREE.Clock(), raf = 0, hover = -1;
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = new THREE.Vector2();

  function set(state) {
    prev = S; S = state;
    // présentateur sur la scène
    const hk = S.host.id + JSON.stringify(S.host.skin);
    if (hk !== hostKey) { if (hostAv) scene.remove(hostAv); hostAv = buildAvatar(S.host.skin); hostAv.position.set(HOST.x, 0.72, HOST.z); hostAv.rotation.y = HOST.ry; hostAv.scale.setScalar(1.1); scene.add(hostAv); hostKey = hk; }
    const now = clock.getElapsedTime();
    S.seats.forEach((s, i) => {
      const st = seats[i], key = s ? s.id + JSON.stringify(s.skin) : "";
      if (key !== st.key) {
        if (st.av) { st.g.remove(st.av); st.av = null; }
        if (s) { st.av = buildAvatar(s.skin); st.av.position.set(0, 0.06, 0.05); st.av.scale.setScalar(1); st.g.add(st.av); st.av.userData.parts.body.traverse(o => { if (o.isMesh) o.userData.seat = i; }); st.anim = { t0: now, kind: "sit" }; if (h.onSit && prev) h.onSit(i); }
        st.key = key;
      }
      const pickable = !s && S.phase === "lobby" && !S.isHost;
      st.seatM.material = pickable ? pickM : chairM;
      st.sprite.visible = !!s && S.phase !== "lobby" && st.av.visible;
      if (s) { st.sprite.material.map = hearts(Math.max(0, s.h)); st.sprite.position.y = st.av.userData.height * 0.88 + 0.35; }
      // déclencheurs d'animation à la révélation
      if (s && S.phase === "rev" && prev && prev.phase === "q") {
        st.anim = { t0: now, kind: s.lost ? (s.h <= 0 ? "eject" : "hit") : "good" };
      }
      if (s && S.phase === "q" && prev && prev.phase !== "q") { st.anim = { t0: now, kind: "" }; if (st.av) { st.av.visible = true; tint(st.av, "#000", 0); } }
    });
    if (S.mine >= 0) { const g = seats[S.mine].g; ring.visible = true; ring.position.set(g.position.x, g.position.y + 0.02, g.position.z); } else ring.visible = false;
  }
  function emote(i, e) { const st = seats[i]; if (st && st.av) st.anim = { t0: clock.getElapsedTime(), kind: e }; }

  // --- caméra : cadrage selon le format de l'écran, léger mouvement suivant la souris ---
  // inset = hauteur (px) cachée en haut par l'écran de la question : on recentre la salle dans la zone visible en dessous
  let inset = 0, ratio = 1;
  function resize() {
    const w = parent.clientWidth, hgt = parent.clientHeight; renderer.setSize(w, hgt, false);
    // le cadre « virtuel » = la zone sous l'écran ; ce qui dépasse au-dessus est simplement dessiné derrière l'écran
    const extra = Math.min(inset, hgt * 0.55), fullH = hgt - extra;
    cam.aspect = w / fullH; ratio = fullH / hgt;
    if (extra) cam.setViewOffset(w, fullH, 0, -extra, w, hgt); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  function camBase() {
    // cadrage : on recule la caméra pour les écrans étroits (portrait) et quand l'écran de question prend de la place
    // écran étroit : on recule pour garder toute la largeur des gradins ; écran large : on se rapproche quand la zone visible rétrécit
    const a = cam.aspect, d = a < 1.3 ? (1.3 / a) * 0.95 : Math.max(0.74, ratio);
    return { pos: new THREE.Vector3(0, 7.2 * d, 10.5 * d), at: new THREE.Vector3(0, 2.2, -8) };
  }
  const ro = new ResizeObserver(resize); ro.observe(parent); resize();

  function seatAt(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, cam);
    const objs = []; seats.forEach(s => { objs.push(s.seatM, s.backM); if (s.av) s.av.traverse(o => o.isMesh && objs.push(o)); });
    const hit = ray.intersectObjects(objs, false)[0];
    return hit ? hit.object.userData.seat : -1;
  }
  function headScreen(i) {
    const st = seats[i]; if (!st.av) return null;
    const v = new THREE.Vector3(0, st.av.userData.height * 0.88 + 0.6, 0); st.g.localToWorld(v); v.project(cam);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }
  const el = renderer.domElement;
  el.addEventListener("pointermove", ev => {
    look.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1);
    if (ev.pointerType !== "mouse") return;
    const i = seatAt(ev); hover = i;
    el.style.cursor = i >= 0 && S && ((!S.seats[i] && S.phase === "lobby" && !S.isHost) || (i === S.mine && S.phase === "lobby")) ? "pointer" : i >= 0 && S && S.seats[i] ? "help" : "default";
    h.onHover(i >= 0 && S && S.seats[i] ? i : -1);
  });
  el.addEventListener("pointerleave", () => { hover = -1; h.onHover(-1); });
  el.addEventListener("click", ev => { const i = seatAt(ev); if (i >= 0) h.onSeat(i, ev.pointerType !== "mouse"); else h.onHover(-1); });

  function animate() {
    raf = requestAnimationFrame(animate);
    const t = clock.getElapsedTime(), dt = Math.min(clock.getDelta ? 0.016 : 0.016, 0.05);
    const b = camBase();
    cam.position.set(b.pos.x + look.x * 0.8 + Math.sin(t * 0.13) * 0.3, b.pos.y - look.y * 0.4, b.pos.z);
    if (S && S.phase === "q") cam.position.z -= Math.min(1.5, (Date.now() - (S.q.deadline - S.think)) / 10000);
    cam.lookAt(b.at);
    bulbs.forEach((bl, i) => bl.material.color.set(((i + Math.floor(t * 4)) % 3 === 0) ? "#fff3c4" : "#8a5a2b"));
    // projecteur qui balaie la salle pendant la réflexion
    spot.intensity = S && S.phase === "q" ? 260 : 0;
    spot.target.position.set(Math.sin(t * 0.9) * 7, 2, -6 - Math.cos(t * 0.6) * 4);
    ring.material.color.setHSL(0.11, 0.8, 0.45 + Math.sin(t * 4) * 0.15);
    if (hostAv) { hostAv.userData.parts.armR.rotation.z = 0.12 + (S && S.phase === "q" ? Math.max(0, Math.sin(t * 2)) * 0.6 : 0); hostAv.userData.parts.body.position.y = Math.sin(t * 2) * 0.02; }
    seats.forEach((st, i) => {
      if (!st.av) return;
      const p = st.av.userData.parts, s = S && S.seats[i], a = st.anim, e = t - a.t0;
      p.body.position.set(0, Math.sin(t * 2 + st.phase0) * 0.015, 0); p.body.rotation.set(0, 0, 0); p.head.rotation.set(0, Math.sin(t * 0.7 + st.phase0) * 0.15, 0);
      p.armL.rotation.set(0, 0, -0.12); p.armR.rotation.set(0, 0, 0.12);
      st.av.position.set(0, 0.06, 0.05); st.av.rotation.set(0, 0, 0);
      if (s && s.answered) { p.armR.rotation.z = 2.5 + Math.sin(t * 6 + i) * 0.1; }
      const won = S && S.phase === "end" && S.winners.some(w => s && w.id === s.id);
      if (won || (S && S.phase === "rev" && S.winners.length && S.winners.some(w => s && w.id === s.id))) { p.body.position.y = Math.abs(Math.sin(t * 6)) * 0.35; p.armL.rotation.z = -2.6; p.armR.rotation.z = 2.6; }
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
        case "clap": if (e < 2) { const c = Math.abs(Math.sin(e * 10)); p.armL.rotation.set(-1.2, 0, -0.5 * c); p.armR.rotation.set(-1.2, 0, 0.5 * c); } break;
        case "dance": if (e < 2.4) { p.body.rotation.z = Math.sin(e * 8) * 0.25; p.armL.rotation.z = -1.5 - Math.sin(e * 8) * 0.6; p.armR.rotation.z = 1.5 - Math.sin(e * 8) * 0.6; p.body.position.y = Math.abs(Math.sin(e * 8)) * 0.12; } break;
      }
    });
    renderer.render(scene, cam);
    if (h.onFrame) h.onFrame();
  }
  animate();
  return {
    set, emote, headScreen,
    setInset(px) { px = Math.round(px); if (Math.abs(px - inset) > 4) { inset = px; resize(); } },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.remove(); },
  };
}

// Petit aperçu qui tourne, pour l'écran de création de personnage.
export function createPreview(parent) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; parent.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  cam.position.set(0, 1.25, 4.4); cam.lookAt(0, 0.85, 0);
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
    setSkin(s) { if (av) scene.remove(av); av = buildAvatar(s); av.position.y = 0.2; scene.add(av); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.remove(); },
  };
}
