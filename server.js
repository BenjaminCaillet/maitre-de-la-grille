require("dotenv").config();
const http = require("http"), crypto = require("crypto"), path = require("path");
const express = require("express"), { WebSocketServer } = require("ws");
const QS = require("./questions");

const PORT = process.env.PORT || 3000, MIN = +process.env.MIN_PLAYERS || 5;
// Render fournit RENDER_EXTERNAL_URL automatiquement ; ailleurs, renseigner BASE_URL (URL publique en https)
const BASE_URL = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:" + PORT).replace(/\/+$/, "");
const SECRET = process.env.SESSION_SECRET;
if (!SECRET) { console.error("SESSION_SECRET manquant : voir .env.example"); process.exit(1); }
const ORIGIN = new URL(BASE_URL).origin;

// ---- jeton signé (pas de mot de passe : un pseudo + un personnage) ----
const b64 = s => Buffer.from(s).toString("base64url");
const mac = s => crypto.createHmac("sha256", SECRET).update(s).digest("base64url");
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const sign = o => { const p = b64(JSON.stringify(o)); return p + "." + mac(p); };
function verify(t) {
  if (typeof t !== "string") return null;
  const [p, m] = t.split(".");
  if (!p || !m || !same(m, mac(p))) return null;
  try { const o = JSON.parse(Buffer.from(p, "base64url")); return o.exp > Date.now() ? o : null; } catch { return null; }
}

// ---- personnage : chaque trait est un index dans une liste définie côté client (public/avatar.js) ----
const SKIN = { body: 4, tone: 8, hair: 8, hairCol: 8, top: 8, pattern: 4, hat: 6, face: 5, glasses: 4 };
function cleanSkin(s) {
  const o = {};
  for (const k in SKIN) { const v = s && Number.isInteger(s[k]) ? s[k] : 0; o[k] = Math.min(Math.max(v, 0), SKIN[k] - 1); }
  return o;
}
// Pseudo : 2 à 16 caractères, lettres (accents compris), chiffres, espace, - _ .
const NAME_RE = /^[\p{L}\p{N} _.\-]{2,16}$/u;
const BANNED = ["connard", "connasse", "salope", "pute", "encul", "nique", "negre", "nègre", "pd", "fdp", "batard", "bâtard", "hitler", "nazi", "bougnoul", "youpin", "pédé", "pede"];
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
function badName(n) { const x = norm(n); return BANNED.some(w => x.includes(norm(w))); }

const app = express();
app.use(express.json({ limit: "2kb" }));
app.disable("x-powered-by");
app.get("/healthz", (req, res) => res.type("text").send("ok")); // utilisé par l'hébergeur pour savoir si le serveur répond
app.use(express.static(path.join(__dirname, "public"), { maxAge: "5m" }));
app.use("/vendor/three", express.static(path.join(__dirname, "node_modules/three/build"), { maxAge: "7d", immutable: true }));
const tokenOf = req => req.headers["x-token"] || new URL(req.url, "http://x").searchParams.get("t");

app.post("/api/login", (req, res) => {
  const name = String((req.body && req.body.name) || "").trim().replace(/\s+/g, " ");
  if (!NAME_RE.test(name)) return res.status(400).json({ err: "Pseudo de 2 à 16 caractères (lettres, chiffres, espace, - _ .)." });
  if (badName(name)) return res.status(400).json({ err: "Ce pseudo n’est pas autorisé." });
  const prev = verify(tokenOf(req)); // on garde le même identifiant si le joueur change juste de pseudo ou de tenue
  const u = { id: prev ? prev.id : crypto.randomBytes(9).toString("base64url"), name, skin: cleanSkin(req.body.skin), exp: Date.now() + 90 * 864e5 };
  res.json({ token: sign(u), me: { id: u.id, name: u.name, skin: u.skin } });
});
app.get("/api/me", (req, res) => {
  const s = verify(tokenOf(req));
  if (!s) return res.status(401).json({});
  res.json({ id: s.id, name: s.name, skin: cleanSkin(s.skin) });
});

// ---- parties en mémoire (le serveur fait foi : réponses, cœurs, éliminations) ----
// thèmes disponibles, dans l'ordre du fichier, avec leur nombre de questions
const CATS = []; { const n = {}; QS.forEach(q => { if (!(q[0] in n)) { n[q[0]] = 0; CATS.push(q[0]); } n[q[0]]++; }); CATS.forEach((c, i) => CATS[i] = { name: c, n: n[c] }); }
const CAT_NAMES = new Set(CATS.map(c => c.name));
const rooms = new Map(), ROWS = [12, 11, 12, 11, 12, 11, 12], SEATS = ROWS.reduce((a, b) => a + b, 0), THINK = 15000;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function newRoom(host) {
  let code;
  do { code = Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[crypto.randomInt(24)]).join(""); } while (rooms.has(code));
  const r = { code, host: { id: host.id, name: host.name, skin: host.skin }, seats: Array(SEATS).fill(null), out: new Set(), phase: "lobby", round: 0, deck: [], cur: null, opts: [], correct: -1, deadline: 0, timer: null, over: false, winners: [], clients: new Set(), last: Date.now(), cats: CATS.map(c => c.name) };
  rooms.set(code, r); return r;
}
const seated = r => r.seats.filter(Boolean);
function view(r, id) {
  const mine = r.seats.findIndex(s => s && s.id === id), me = r.seats[mine], showQ = r.phase === "q" || r.phase === "rev";
  return {
    code: r.code, host: r.host, isHost: id === r.host.id, phase: r.phase, round: r.round, min: MIN, rows: ROWS, think: THINK, now: Date.now(),
    q: showQ ? { cat: r.cur[0], text: r.cur[1], opts: r.opts, deadline: r.deadline, correct: r.phase === "rev" ? r.correct : null } : null,
    // choice des autres joueurs révélé seulement après la question (pour les stats), jamais pendant
    seats: r.seats.map(s => s && { id: s.id, name: s.name, skin: s.skin, h: s.h, answered: r.phase === "q" && s.choice >= 0, lost: r.phase === "rev" && s.lost, pick: r.phase === "rev" ? s.choice : -1 }),
    mine, myChoice: me ? me.choice : -1, count: seated(r).length, winners: r.winners, out: r.out.has(id),
    cats: r.cats, catCount: CATS.length, allCats: r.phase === "lobby" && id === r.host.id ? CATS : undefined
  };
}
function broadcast(r) { r.last = Date.now(); for (const c of r.clients) if (c.readyState === 1) c.send(JSON.stringify({ state: view(r, c.user.id) })); }
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
function leave(ws) { if (ws.room) { ws.room.clients.delete(ws); ws.room = null; } }
function attach(ws, r) { leave(ws); ws.room = r; r.clients.add(ws); }

function reveal(r) {
  if (r.phase !== "q") return;
  clearTimeout(r.timer); r.phase = "rev";
  const before = seated(r).filter(s => s.h > 0);
  before.forEach(s => { s.lost = s.choice !== r.correct; if (s.lost) s.h--; });
  const alive = before.filter(s => s.h > 0);
  if (alive.length <= 1) {
    r.over = true; r.winners = (alive.length ? alive : before).map(s => ({ id: s.id, name: s.name, skin: s.skin }));
    r.timer = setTimeout(() => { r.phase = "end"; broadcast(r); }, 5000);
  }
}
function hostAction(r, t, m) {
  if (t === "cats" && r.phase === "lobby" && Array.isArray(m.cats)) {
    const c = [...new Set(m.cats.filter(x => CAT_NAMES.has(x)))];
    if (c.length) r.cats = c;
  } else if (t === "start" && r.phase === "lobby" && seated(r).length >= MIN) {
    seated(r).forEach(s => { s.h = 3; s.choice = -1; s.lost = false; });
    const keep = new Set(r.cats), pool = QS.map((_, i) => i).filter(i => keep.has(QS[i][0]));
    r.deck = shuffle(pool.length ? pool : QS.map((_, i) => i)); r.round = 0; r.out.clear(); r.winners = []; r.over = false; r.phase = "wait";
  } else if (t === "challenge" && (r.phase === "wait" || r.phase === "rev") && !r.over) {
    r.seats.forEach((s, i) => { if (s && s.h <= 0) { r.out.add(s.id); r.seats[i] = null; } }); // éjectés du plateau
    r.round++; r.cur = QS[r.deck[(r.round - 1) % r.deck.length]];
    r.opts = shuffle([r.cur[2], ...r.cur[3]]); r.correct = r.opts.indexOf(r.cur[2]);
    seated(r).forEach(s => { s.choice = -1; s.lost = false; });
    r.phase = "q"; r.deadline = Date.now() + THINK;
    r.timer = setTimeout(() => { reveal(r); broadcast(r); }, THINK + 300);
  } else if (t === "again" && r.phase === "end") {
    clearTimeout(r.timer); seated(r).forEach(s => { s.h = 3; s.choice = -1; s.lost = false; });
    r.out.clear(); r.over = false; r.winners = []; r.round = 0; r.phase = "lobby";
  }
}

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on("upgrade", (req, sock, head) => {
  const s = req.url.split("?")[0] === "/ws" && req.headers.origin === ORIGIN && verify(tokenOf(req));
  if (!s) { sock.write("HTTP/1.1 401 Unauthorized\r\n\r\n"); return sock.destroy(); }
  wss.handleUpgrade(req, sock, head, ws => { ws.user = { id: s.id, name: s.name, skin: cleanSkin(s.skin) }; wss.emit("connection", ws); });
});
// Ping régulier : coupe les connexions mortes et évite que les hébergeurs (Render, Railway…) ferment les sockets inactives.
setInterval(() => { for (const ws of wss.clients) { if (ws.dead) { ws.terminate(); continue; } ws.dead = true; ws.ping(); } }, 25000);
wss.on("connection", ws => {
  ws.on("pong", () => { ws.dead = false; });
  ws.on("message", raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const u = ws.user;
    if (m.t === "list") return send(ws, { rooms: [...rooms.values()].map(r => ({ code: r.code, host: r.host.name, count: seated(r).length, phase: r.phase })) });
    if (m.t === "create") { const r = newRoom(u); attach(ws, r); return broadcast(r); }
    if (m.t === "join") {
      const r = rooms.get(String(m.code || "").toUpperCase());
      if (!r) return send(ws, { err: "Salle introuvable.", noroom: true });
      attach(ws, r); return broadcast(r);
    }
    const r = ws.room; if (!r) return;
    const host = r.host.id === u.id;
    if (host) { hostAction(r, m.t, m); return broadcast(r); }
    if (m.t === "sit" && r.phase === "lobby" && !r.out.has(u.id)) {
      const i = +m.seat;
      if (Number.isInteger(i) && i >= 0 && i < SEATS && !r.seats[i]) {
        const taken = norm(u.name), clash = seated(r).some(s => s.id !== u.id && norm(s.name) === taken) || (norm(r.host.name) === taken);
        if (clash) return send(ws, { err: "Ce pseudo est déjà pris dans cette salle. Change-le depuis l’accueil." });
        const j = r.seats.findIndex(s => s && s.id === u.id);
        const s = j >= 0 ? r.seats[j] : { id: u.id, name: u.name, skin: u.skin, h: 3, choice: -1, lost: false };
        if (j >= 0) r.seats[j] = null;
        r.seats[i] = s;
      }
      return broadcast(r);
    }
    if (m.t === "stand" && r.phase === "lobby") { const j = r.seats.findIndex(s => s && s.id === u.id); if (j >= 0) r.seats[j] = null; return broadcast(r); }
    if (m.t === "answer" && r.phase === "q" && Date.now() <= r.deadline) {
      const s = r.seats.find(x => x && x.id === u.id), i = +m.i;
      if (s && s.h > 0 && Number.isInteger(i) && i >= 0 && i < 4) { s.choice = i; broadcast(r); }
    }
    if (m.t === "emote" && typeof m.e === "string" && ["wave", "clap", "dance"].includes(m.e)) {
      const now = Date.now(); if (ws.lastEmote && now - ws.lastEmote < 1500) return; ws.lastEmote = now;
      const i = r.seats.findIndex(s => s && s.id === u.id);
      if (i >= 0) for (const c of r.clients) send(c, { emote: { seat: i, e: m.e } });
    }
  });
  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});
setInterval(() => { for (const [c, r] of rooms) if (!r.clients.size && Date.now() - r.last > 36e5) { clearTimeout(r.timer); rooms.delete(c); } }, 6e5);
if (require.main === module) {
  server.listen(PORT, () => console.log("Le Dernier Debout sur " + BASE_URL + " (port " + PORT + ")"));
  // arrêt propre lors d'un redéploiement : on prévient les clients, qui se reconnecteront tout seuls
  process.on("SIGTERM", () => { for (const ws of wss.clients) ws.close(1012, "redémarrage"); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000); });
}
module.exports = { server, rooms };
