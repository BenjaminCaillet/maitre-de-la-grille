require("dotenv").config();
const http = require("http"), crypto = require("crypto"), path = require("path");
const express = require("express"), { WebSocketServer } = require("ws");
const QS = require("./questions");
const { revealText, LINES, announceLines } = require("./voice-lines");
// voix de Gégé : fichiers générés par scripts/voice-gen.js (absents tant que la génération n a pas été faite)
const VOICE = (() => { try { const m = JSON.parse(require("fs").readFileSync(path.join(__dirname, "public", "voice", "manifest.json"), "utf8")); return { name: m.voice, has: new Set(m.q) }; } catch { return null; } })();
const vid = t => crypto.createHash("sha1").update(VOICE.name + "|" + t).digest("hex").slice(0, 12);
const VQ = QS.map(q => { if (!VOICE) return {}; const a = vid(q[1]), b = vid(revealText(q[2])); return { q: VOICE.has.has(a) ? a : null, r: VOICE.has.has(b) ? b : null }; });

const GAME = "Le Roi du Gradin";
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
const SKIN = { body: 4, tone: 8, hair: 9, hairCol: 8, top: 8, pattern: 4, pants: 6, hat: 7, face: 5, beard: 4, glasses: 4, extra: 4 };
const CROWN = 6; // chapeau « couronne » : réservé à qui a déjà gagné une émission
function cleanSkin(s, wins) {
  const o = {};
  for (const k in SKIN) { const v = s && Number.isInteger(s[k]) ? s[k] : 0; o[k] = Math.min(Math.max(v, 0), SKIN[k] - 1); }
  if (o.hat === CROWN && !(wins > 0)) o.hat = 0;
  return o;
}
// Pseudo : 2 à 16 caractères, lettres (accents compris), chiffres, espace, - _ .
const NAME_RE = /^[\p{L}\p{N} _.\-]{2,16}$/u, SIGN_RE = /^[\p{L}\p{N} _.\-!?'’,:♥]{0,14}$/u;
const BANNED = ["connard", "connasse", "salope", "pute", "encul", "nique", "negre", "pd", "fdp", "batard", "hitler", "nazi", "bougnoul", "youpin", "pede", "merde", "bite", "couille", "chatte", "tapette"];
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
function bad(n) { const x = norm(n); return BANNED.some(w => x.includes(w)); }

const app = express();
app.use(express.json({ limit: "2kb" }));
app.disable("x-powered-by");
app.get("/healthz", (req, res) => res.type("text").send("ok")); // utilisé par l'hébergeur pour savoir si le serveur répond
app.get("/s/:code", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html"))); // lien d'invitation
app.use(express.static(path.join(__dirname, "public"), { maxAge: 0 })); // revalidé à chaque chargement (ETag) : une mise à jour arrive tout de suite
app.use("/vendor/three", express.static(path.join(__dirname, "node_modules/three/build"), { maxAge: "7d", immutable: true }));
app.use("/vendor/three-addons", express.static(path.join(__dirname, "node_modules/three/examples/jsm"), { maxAge: "7d", immutable: true }));
app.use("/vendor/qr", express.static(path.join(__dirname, "node_modules/qrcode-generator/dist"), { maxAge: "7d", immutable: true }));
const tokenOf = req => req.headers["x-token"] || new URL(req.url, "http://x").searchParams.get("t");

app.post("/api/login", (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim().replace(/\s+/g, " "), signTxt = String(b.sign || "").trim().replace(/\s+/g, " ");
  if (!NAME_RE.test(name)) return res.status(400).json({ err: "Pseudo de 2 à 16 caractères (lettres, chiffres, espace, - _ .)." });
  if (bad(name)) return res.status(400).json({ err: "Ce pseudo n’est pas autorisé." });
  if (!SIGN_RE.test(signTxt) || bad(signTxt)) return res.status(400).json({ err: "Pancarte : 14 caractères maximum, sans grossièreté." });
  const prev = verify(tokenOf(req)); // on garde le même identifiant (et les victoires) si le joueur change juste de pseudo ou de tenue
  const wins = prev ? prev.wins || 0 : 0;
  const u = { id: prev ? prev.id : crypto.randomBytes(9).toString("base64url"), name, sign: signTxt, wins, skin: cleanSkin(b.skin, wins), exp: Date.now() + 90 * 864e5 };
  res.json({ token: sign(u), me: pub(u) });
});
const pub = u => ({ id: u.id, name: u.name, sign: u.sign || "", wins: u.wins || 0, skin: cleanSkin(u.skin, u.wins) });
app.get("/api/me", (req, res) => { const s = verify(tokenOf(req)); if (!s) return res.status(401).json({}); res.json(pub(s)); });

// ---- statistiques anonymes : taux de réussite par question (en mémoire, remis à zéro au redémarrage) ----
const STAT = QS.map(() => ({ asked: 0, ok: 0 }));
// répliques de Gégé (bulles du présentateur automatique) : un seul texte, partagé avec le script d'enregistrement
app.get("/api/lines", (req, res) => res.json({ ...LINES, ...announceLines([...new Set(QS.map(q => q[0]))]) }));
app.get("/api/stats", (req, res) => {
  const rows = QS.map((q, i) => ({ cat: q[0], q: q[1], ...STAT[i], rate: STAT[i].asked ? Math.round(STAT[i].ok * 100 / STAT[i].asked) : null })).filter(r => r.asked);
  rows.sort((a, b) => a.rate - b.rate);
  res.json({ questionsPosees: rows.length, plusRatees: rows.slice(0, 15), plusReussies: rows.slice(-15).reverse() });
});

// ---- parties en mémoire (le serveur fait foi : réponses, cœurs, éliminations) ----
const CATS = []; { const n = {}; QS.forEach(q => { if (!(q[0] in n)) { n[q[0]] = 0; CATS.push(q[0]); } n[q[0]]++; }); CATS.forEach((c, i) => CATS[i] = { name: c, n: n[c] }); }
const CAT_NAMES = new Set(CATS.map(c => c.name));
// difficulté de chaque question (1 facile, 2 normal, 3 difficile), rangée par empreinte du texte ; non notée = normal
const DIFF = (() => { try { return JSON.parse(require("fs").readFileSync(path.join(__dirname, "difficultes.json"), "utf8")); } catch { return {}; } })();
const QLVL = QS.map(q => DIFF[crypto.createHash("sha1").update(q[1]).digest("hex").slice(0, 10)] || 2);
const rooms = new Map(), ROWS = [10, 10, 10, 10, 10, 10, 10, 10], SEATS = ROWS.reduce((a, b) => a + b, 0);
// TEST_FAST : tous les délais divisés par 50, pour les tests automatiques (test/game.test.js)
const MS = process.env.TEST_FAST ? 0.02 : 1;
const ANNOUNCE = 2500 * MS, AUTO_NEXT = 8000 * MS, HOST_GRACE = 60000 * MS, END_DELAY = 5000 * MS;
const DEFAULT_OPTS = { think: 15, auto: false, tiebreak: false, pickCat: false, priv: false, rows: 8, joker: true, bonusHeart: false };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const openSeats = r => ROWS.slice(0, r.opts.rows).reduce((a, b) => a + b, 0);

// présentateur automatique : un personnage virtuel anime l'émission, celui qui crée la salle joue et règle les thèmes
const BOT = { id: "@bot", name: "Gégé", skin: { body: 1, tone: 3, hair: 6, hairCol: 0, top: 3, pattern: 2, pants: 0, hat: 0, face: 4, beard: 0, glasses: 2, extra: 1 } };
const AUTO_START = 20000 * MS, AUTO_AGAIN = 25000 * MS;
function newRoom(host, autoHost) {
  let code;
  do { code = Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[crypto.randomInt(24)]).join(""); } while (rooms.has(code));
  const r = {
    autoHost: !!autoHost, owner: host.id, startAt: 0, startTimer: null,
    code, host: autoHost ? { ...BOT } : { id: host.id, name: host.name, skin: host.skin }, seats: Array(SEATS).fill(null), out: new Set(), kicked: new Set(),
    phase: "lobby", round: 0, qi: -1, cur: null, opts4: [], correct: -1, deadline: 0, annUntil: 0, timer: null, over: false, winners: [],
    clients: new Set(), last: Date.now(), cats: CATS.map(c => c.name), levels: [1, 2, 3], opts: { ...DEFAULT_OPTS },
    seen: new Set(), elim: [], cast: [], burnt: new Set(), tally: new Map(), catChoices: null, tie: false, hostAway: false, hostTimer: null,
  };
  if (autoHost) r.opts.auto = true;
  rooms.set(code, r); return r;
}
const seated = r => r.seats.filter(Boolean);
// partie automatique : compte à rebours dès que le minimum de joueurs est atteint, annulé s'il retombe en dessous
function autoStartCheck(r) {
  if (!r.autoHost || r.phase !== "lobby") return;
  // on ne compte que les joueurs assis ET connectés : une salle désertée ne relance pas d émission toute seule
  const online = new Set([...r.clients].map(c => c.user.id));
  // les bots comptent comme présents, mais il faut au moins un humain connecté pour relancer une émission
  const enough = r.clients.size > 0 && seated(r).length >= MIN && seated(r).filter(x => x.bot || online.has(x.id)).length >= MIN;
  if (enough && !r.startAt) { r.startAt = Date.now() + AUTO_START; r.startTimer = setTimeout(() => { r.startAt = 0; hostAction(r, "start", {}); broadcast(r); }, AUTO_START); }
  if (!enough && r.startAt) { clearTimeout(r.startTimer); r.startAt = 0; }
}
const auto = r => r.opts.auto || r.hostAway;
function ranking(r) { // gagnants d'abord, puis du dernier éliminé au premier
  return [...r.winners.map(w => ({ ...w, round: null })), ...r.elim.slice().reverse()];
}
function view(r, id) {
  const mine = r.seats.findIndex(s => s && s.id === id), me = r.seats[mine], showQ = r.phase === "q" || r.phase === "rev";
  const isHost = id === r.host.id, canSet = isHost || (r.autoHost && id === r.owner); // qui peut régler thèmes et options
  return {
    autoHost: r.autoHost, isOwner: r.autoHost && id === r.owner, startAt: r.startAt, canSet,
    code: r.code, host: r.host, isHost, phase: r.phase, round: r.round, min: MIN, rows: ROWS, think: r.opts.think * 1000, now: Date.now(),
    q: showQ ? { cat: r.cur[0], lvl: QLVL[r.qi], text: r.cur[1], opts: r.opts4, deadline: r.deadline, correct: r.phase === "rev" ? r.correct : null, fact: r.phase === "rev" ? r.cur[4] || null : null, vq: VQ[r.qi].q, vr: r.phase === "rev" ? VQ[r.qi].r : null } : null,
    ann: r.phase === "ann" ? { cat: r.cur[0], until: r.annUntil } : null,
    // le choix des autres n'est révélé qu'après la question (statistiques), jamais pendant
    seats: r.seats.map(s => s && { id: s.id, name: s.name, skin: s.skin, sign: s.sign, bot: s.bot || undefined, h: s.h, answered: r.phase === "q" && s.choice >= 0, lost: r.phase === "rev" && s.lost, skip: showQ && !!s.skip, bonus: r.phase === "rev" && !!s.bonus, joker: !!s.jokerUsed, pick: r.phase === "rev" ? s.choice : -1 }),
    mine, myChoice: me ? me.choice : -1, myJoker: !!(me && r.opts.joker && !me.jokerUsed), count: seated(r).length, winners: r.winners, out: r.out.has(id), tie: r.tie,
    cats: r.cats, catCount: CATS.length, allCats: r.phase === "lobby" && canSet ? CATS : undefined,
    levels: r.levels, poolSize: r.phase === "lobby" && canSet ? poolFor(r).length : undefined,
    opts: r.opts, openSeats: openSeats(r), burnt: [...r.burnt], hostAway: r.hostAway,
    catChoices: isHost && r.catChoices ? r.catChoices : null,
    ranking: r.phase === "end" ? ranking(r).map(x => ({ name: x.name, skin: x.skin, round: x.round })) : null,
    tally: r.tally.size ? [...r.tally.values()].sort((a, b) => b.pts - a.pts || b.wins - a.wins).slice(0, 10) : null,
  };
}
function broadcast(r) { if (r.clients.size) r.last = Date.now(); for (const c of r.clients) if (c.readyState === 1) c.send(JSON.stringify({ state: view(r, c.user.id) })); }
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
function leave(ws) {
  const r = ws.room; if (!r) return; r.clients.delete(ws); ws.room = null;
  autoStartCheck(r); // un joueur parti peut faire repasser sous le minimum
  // présentateur parti : après 60 s, l'émission passe en pilote automatique (il reprend la main à son retour)
  if (ws.user.id === r.host.id && ![...r.clients].some(c => c.user.id === r.host.id)) {
    clearTimeout(r.hostTimer);
    r.hostTimer = setTimeout(() => { if (!r.clients.size) return; /* salle vide : on n anime pas pour personne */ r.hostAway = true; if (r.phase === "rev" && !r.over) schedule(r, AUTO_NEXT, () => challenge(r)); else if (r.phase === "wait") schedule(r, 3000 * MS, () => challenge(r)); broadcast(r); }, HOST_GRACE);
  }
}
function attach(ws, r) {
  leave(ws); ws.room = r; r.clients.add(ws);
  autoStartCheck(r); // un joueur assis qui revient compte de nouveau
  if (ws.user.id === r.host.id) { clearTimeout(r.hostTimer); if (r.hostAway) { r.hostAway = false; } }
}
function schedule(r, ms, fn) { clearTimeout(r.timer); r.timer = setTimeout(() => { fn(); broadcast(r); }, ms); }

function pickCategories(r) { // 3 thèmes au choix pour la prochaine question (option « thème imposé »)
  const avail = r.cats.filter(c => QS.some((q, i) => q[0] === c));
  return shuffle(avail).slice(0, 3);
}
// questions disponibles avec les thèmes et niveaux choisis (si le mélange est vide, on relâche d'abord le niveau, puis le thème)
function poolFor(r, cat) {
  const keep = new Set(cat && r.cats.includes(cat) ? [cat] : r.cats), lv = new Set(r.levels);
  let pool = QS.map((_, i) => i).filter(i => keep.has(QS[i][0]) && lv.has(QLVL[i]));
  if (!pool.length) pool = QS.map((_, i) => i).filter(i => keep.has(QS[i][0]));
  if (!pool.length) pool = QS.map((_, i) => i);
  return pool;
}
function nextQuestion(r, cat) {
  const pool = poolFor(r, cat);
  let fresh = pool.filter(i => !r.seen.has(i));
  if (!fresh.length) { pool.forEach(i => r.seen.delete(i)); fresh = pool; } // tout a été vu : on recommence ce thème
  const i = fresh[crypto.randomInt(fresh.length)]; r.seen.add(i); return i;
}
function challenge(r, cat) {
  if (!(r.phase === "wait" || r.phase === "rev") || r.over) return;
  r.seats.forEach((s, i) => { if (s && s.h <= 0) { r.out.add(s.id); r.burnt.add(i); r.seats[i] = null; } }); // éjectés du plateau
  if (!cat && r.opts.pickCat && auto(r) && r.catChoices) cat = r.catChoices[crypto.randomInt(r.catChoices.length)];
  r.catChoices = null; r.tie = false;
  r.round++; r.qi = nextQuestion(r, cat); r.cur = QS[r.qi];
  r.opts4 = shuffle([r.cur[2], ...r.cur[3]]); r.correct = r.opts4.indexOf(r.cur[2]);
  seated(r).forEach(s => { s.choice = -1; s.lost = false; s.skip = false; s.bonus = false; });
  // annonce du thème (2,5 s) puis la question : les 15 s de réflexion commencent à l'affichage de la question
  r.phase = "ann"; r.annUntil = Date.now() + ANNOUNCE;
  schedule(r, ANNOUNCE, () => { r.phase = "q"; r.deadline = Date.now() + r.opts.think * 1000 * MS; schedule(r, (r.opts.think * 1000 + 300) * MS, () => reveal(r)); botsAnswer(r); });
}
// ---- bots (pour tester une salle pleine) : ils s'installent, répondent avec un niveau variable, réagissent parfois ----
const BOT_NAMES = ["Fondue", "Raclette", "Rösti", "Edelweiss", "Toblerone", "Cervin", "Léman", "Gruyère", "Vacherin", "Chamois", "Marmotte", "Bouquetin",
  "Coucou", "Yodel", "Alpage", "Sapin", "Glacier", "Moutarde", "Disco", "Velours", "Pattes", "Mulet", "Moustache", "Paillettes", "Boule", "Néon",
  "Tourne", "Platine", "Cassette", "Jukebox", "Flipper", "Polaroid", "Bigoudi", "Brushing", "Choucroute", "Tartine", "Croissant", "Meringue",
  "Caramel", "Praliné", "Bretzel", "Muesli", "Sirop", "Grenadine", "Limonade", "Ovo", "Cenovis", "Biscôme", "Läckerli", "Zwieback"];
const SKIN_N = SKIN; // nombre d'options par trait (même liste que la loge)
function botSkin() { const s = {}; for (const k in SKIN_N) s[k] = crypto.randomInt(SKIN_N[k]); if (s.hat === CROWN) s.hat = 0; return s; }
function addBots(r, n) {
  const free = []; for (let i = 0; i < openSeats(r); i++) if (!r.seats[i]) free.push(i);
  const used = new Set(seated(r).map(s => norm(s.name)));
  for (const i of shuffle(free).slice(0, n)) {
    let name; do { name = "Bot " + BOT_NAMES[crypto.randomInt(BOT_NAMES.length)] + (crypto.randomInt(3) ? "" : " " + (crypto.randomInt(90) + 10)); } while (used.has(norm(name)));
    used.add(norm(name));
    // niveau : chance de trouver la bonne réponse, entre 35 % et 85 %
    r.seats[i] = { id: "bot-" + crypto.randomBytes(5).toString("hex"), name, skin: botSkin(), sign: "", bot: true, skill: 0.35 + Math.random() * 0.5, h: 3, choice: -1, lost: false };
  }
}
function botsAnswer(r) {
  const round = r.round, think = r.opts.think * 1000 * MS;
  for (const s of seated(r)) {
    if (!s.bot || s.h <= 0 || Math.random() < 0.06) continue; // de temps en temps, un bot oublie de répondre
    const right = Math.random() < s.skill, wrong = [0, 1, 2, 3].filter(i => i !== r.correct);
    setTimeout(() => {
      if (r.phase !== "q" || r.round !== round || s.h <= 0) return;
      s.choice = right ? r.correct : wrong[crypto.randomInt(3)]; broadcast(r);
    }, (800 + Math.random() * 0.8 * think / MS) * MS);
  }
}
function botsReact(r) {
  const EM = { good: ["bravo", "clap", "dance", "flex"], bad: ["ohno", "cry", "facepalm", "shrug"] };
  for (const s of seated(r)) {
    if (!s.bot || Math.random() > 0.18) continue;
    const i = r.seats.indexOf(s), e = EM[s.lost ? "bad" : "good"][crypto.randomInt(4)];
    setTimeout(() => { if (r.seats[i] === s) for (const c of r.clients) send(c, { emote: { seat: i, e } }); }, (600 + Math.random() * 2500) * MS);
  }
}

function reveal(r) {
  if (r.phase !== "q") return;
  clearTimeout(r.timer); r.phase = "rev";
  const before = seated(r).filter(s => s.h > 0);
  before.forEach(s => {
    if (s.skip) { s.lost = false; return; } // joker : question passée, aucun cœur perdu
    s.lost = s.choice !== r.correct;
    if (s.lost) { s.h--; s.streak = 0; } else s.streak = (s.streak || 0) + 1;
    // cœur bonus (option) : 3 bonnes réponses d'affilée rendent un cœur, sans dépasser 3
    if (r.opts.bonusHeart && s.streak >= 3 && s.h < 3) { s.h++; s.streak = 0; s.bonus = true; }
  });
  const humans = before.filter(s => !s.bot); // les bots ne faussent pas les statistiques des questions
  humans.splice(0, humans.length, ...humans.filter(s => !s.skip));
  STAT[r.qi].asked += humans.length; STAT[r.qi].ok += humans.filter(s => !s.lost).length;
  botsReact(r);
  let alive = before.filter(s => s.h > 0);
  if (!alive.length && before.length > 1 && r.opts.tiebreak) { // départage (option) : tout le monde tombe en même temps → on repart à 1 cœur
    before.forEach(s => { s.h = 1; }); alive = before; r.tie = true;
  }
  before.filter(s => s.h <= 0).forEach(s => r.elim.push({ id: s.id, name: s.name, skin: s.skin, round: r.round }));
  if (alive.length <= 1) {
    r.over = true; r.winners = (alive.length ? alive : before).map(s => ({ id: s.id, name: s.name, skin: s.skin }));
    r.elim = r.elim.filter(e => !r.winners.some(w => w.id === e.id));
    schedule(r, END_DELAY, () => finish(r));
  } else {
    if (r.opts.pickCat) r.catChoices = pickCategories(r);
    // pilote automatique : seulement si quelqu un regarde encore (sinon une salle vide tournerait à l infini)
    if (auto(r)) schedule(r, AUTO_NEXT, () => { if (r.clients.size) challenge(r); });
  }
}
function finish(r) {
  r.phase = "end";
  // classement de la soirée : 3 points au gagnant, 2 au deuxième, 1 au troisième, et une participation pour tous
  const rank = ranking(r);
  r.cast.forEach(p => { if (!r.tally.has(p.id)) r.tally.set(p.id, { name: p.name, pts: 0, wins: 0, played: 0 }); r.tally.get(p.id).played++; });
  // en cas d'égalité, tous les gagnants prennent 3 points ; les suivants 2 puis 1
  const nw = r.winners.length;
  rank.forEach((p, i) => { const t = r.tally.get(p.id); if (!t) return; if (i < nw) t.pts += 3; else if (i - nw < 2) t.pts += 2 - (i - nw); });
  r.winners.forEach(w => { const t = r.tally.get(w.id); if (t) t.wins++; });
  // récompense : la couronne se débloque, via un nouveau jeton signé envoyé au gagnant
  if (r.winners.length === 1) for (const c of r.clients) if (c.user.id === r.winners[0].id) {
    c.user.wins = (c.user.wins || 0) + 1;
    send(c, { reward: sign({ id: c.user.id, name: c.user.name, sign: c.user.sign, wins: c.user.wins, skin: c.user.skin, exp: Date.now() + 90 * 864e5 }) });
  }
  const tot = r.elim.length + r.winners.length;
  console.log(JSON.stringify({ evt: "fin", salle: r.code, joueurs: tot, manches: r.round, themes: r.cats.length, auto: r.autoHost }));
  if (r.autoHost) schedule(r, AUTO_AGAIN, () => hostAction(r, "again", {})); // après le générique, nouveau plateau
}
function hostAction(r, t, m) {
  if (t === "levels" && r.phase === "lobby" && Array.isArray(m.levels)) {
    const l = [...new Set(m.levels.filter(x => [1, 2, 3].includes(x)))].sort();
    if (l.length) r.levels = l;
  } else if (t === "cats" && r.phase === "lobby" && Array.isArray(m.cats)) {
    const c = [...new Set(m.cats.filter(x => CAT_NAMES.has(x)))];
    if (c.length) r.cats = c;
  } else if (t === "opts" && r.phase === "lobby" && m.opts && typeof m.opts === "object") {
    const o = m.opts, R = r.opts;
    if ([10, 15, 20].includes(o.think)) R.think = o.think;
    if ([3, 5, 8].includes(o.rows)) { R.rows = o.rows; r.seats.forEach((s, i) => { if (s && i >= openSeats(r)) r.seats[i] = null; }); }
    for (const k of ["auto", "tiebreak", "pickCat", "priv", "joker", "bonusHeart"]) if (typeof o[k] === "boolean") R[k] = o[k];
    if (r.autoHost) { R.auto = true; R.pickCat = false; } // sans humain, l'émission s'enchaîne forcément toute seule
  } else if (t === "start" && r.phase === "lobby" && r.autoHost && seated(r).length < MIN) {
    return;
  } else if (t === "bots" && r.phase === "lobby") {
    if (m.n === "clear") r.seats.forEach((s, i) => { if (s && s.bot) r.seats[i] = null; });
    else addBots(r, m.n === "fill" ? SEATS : Math.max(0, Math.min(SEATS, +m.n || 0)));
  } else if (t === "kick" && r.phase === "lobby" && Number.isInteger(m.seat) && r.seats[m.seat]) {
    r.kicked.add(r.seats[m.seat].id); r.seats[m.seat] = null;
  } else if (t === "start" && r.phase === "lobby" && seated(r).length >= MIN) {
    clearTimeout(r.startTimer); r.startAt = 0;
    seated(r).forEach(s => { s.h = 3; s.choice = -1; s.lost = false; s.jokerUsed = false; s.streak = 0; });
    r.cast = seated(r).map(s => ({ id: s.id, name: s.name }));
    r.round = 0; r.out.clear(); r.winners = []; r.elim = []; r.burnt.clear(); r.over = false; r.tie = false; r.phase = "wait";
    r.catChoices = r.opts.pickCat ? pickCategories(r) : null;
    if (auto(r)) schedule(r, 6000 * MS, () => challenge(r)); // laisse passer le générique d'ouverture
  } else if (t === "challenge") {
    const cat = typeof m.cat === "string" && r.catChoices && r.catChoices.includes(m.cat) ? m.cat : r.catChoices ? r.catChoices[0] : null;
    challenge(r, cat);
  } else if (t === "again" && r.phase === "end") {
    clearTimeout(r.timer); seated(r).forEach(s => { s.h = 3; s.choice = -1; s.lost = false; s.jokerUsed = false; s.streak = 0; });
    r.out.clear(); r.over = false; r.winners = []; r.elim = []; r.burnt.clear(); r.round = 0; r.catChoices = null; r.phase = "lobby";
    autoStartCheck(r);
  } else if (t === "ad" && (r.phase === "wait" || (r.phase === "rev" && !auto(r)))) {
    const n = crypto.randomInt(1000); for (const c of r.clients) send(c, { ad: n });
  }
}

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on("upgrade", (req, sock, head) => {
  const s = req.url.split("?")[0] === "/ws" && req.headers.origin === ORIGIN && verify(tokenOf(req));
  if (!s) { sock.write("HTTP/1.1 401 Unauthorized\r\n\r\n"); return sock.destroy(); }
  wss.handleUpgrade(req, sock, head, ws => { ws.user = { id: s.id, name: s.name, sign: s.sign || "", wins: s.wins || 0, skin: cleanSkin(s.skin, s.wins) }; wss.emit("connection", ws); });
});
// Ping régulier : coupe les connexions mortes et évite que les hébergeurs (Render, Railway…) ferment les sockets inactives.
setInterval(() => { for (const ws of wss.clients) { if (ws.dead) { ws.terminate(); continue; } ws.dead = true; ws.ping(); } }, 25000).unref();
const EMOTES = ["wave", "clap", "dance", "lol", "ohno", "bravo", "think", "facepalm", "cry", "love", "flex", "yodel", "salute", "shrug"];
wss.on("connection", ws => {
  ws.on("pong", () => { ws.dead = false; });
  ws.on("message", raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const u = ws.user;
    if (m.t === "list") return send(ws, { rooms: [...rooms.values()].filter(r => !r.opts.priv).map(r => ({ code: r.code, host: r.host.name, count: seated(r).length, phase: r.phase })) });
    if (m.t === "create") { const r = newRoom(u, m.auto === true); attach(ws, r); return broadcast(r); }
    if (m.t === "join") {
      const r = rooms.get(String(m.code || "").toUpperCase());
      if (!r) return send(ws, { err: "Salle introuvable.", noroom: true });
      attach(ws, r); return broadcast(r);
    }
    const r = ws.room; if (!r) return;
    if (m.t === "emote" && EMOTES.includes(m.e)) {
      const now = Date.now(); if (ws.lastEmote && now - ws.lastEmote < 1200) return; ws.lastEmote = now;
      const i = r.seats.findIndex(s => s && s.id === u.id);
      if (i >= 0) for (const c of r.clients) send(c, { emote: { seat: i, e: m.e } });
      return;
    }
    if (m.t === "report" && r.phase === "rev" && r.cur) { // signalement d'une question douteuse : visible dans les journaux du serveur
      if (ws.reported === r.qi) return; ws.reported = r.qi;
      console.log(JSON.stringify({ evt: "signalement", question: r.cur[1], reponse: r.cur[2], par: u.name, note: String(m.note || "").slice(0, 140) }));
      return send(ws, { toast: "Merci, la question est signalée." });
    }
    const host = r.host.id === u.id;
    if (host) { hostAction(r, m.t, m); return broadcast(r); }
    // partie automatique : le créateur règle thèmes et options, retire un joueur ou lance tout de suite
    if (r.autoHost && u.id === r.owner && ["cats", "levels", "opts", "kick", "start", "bots"].includes(m.t)) { hostAction(r, m.t, m); autoStartCheck(r); return broadcast(r); }
    if (m.t === "sit" && r.phase === "lobby" && !r.out.has(u.id)) {
      if (r.kicked.has(u.id)) return send(ws, { err: "Le présentateur t’a retiré de ce plateau." });
      const i = +m.seat;
      if (Number.isInteger(i) && i >= 0 && i < openSeats(r) && !r.seats[i]) {
        const taken = norm(u.name), clash = seated(r).some(s => s.id !== u.id && norm(s.name) === taken) || norm(r.host.name) === taken;
        if (clash) return send(ws, { err: "Ce pseudo est déjà pris dans cette salle. Change-le depuis l’accueil." });
        const j = r.seats.findIndex(s => s && s.id === u.id);
        const s = j >= 0 ? r.seats[j] : { id: u.id, name: u.name, skin: u.skin, sign: u.sign, h: 3, choice: -1, lost: false };
        if (j >= 0) r.seats[j] = null;
        r.seats[i] = s;
      }
      autoStartCheck(r); return broadcast(r);
    }
    if (m.t === "stand" && r.phase === "lobby") { const j = r.seats.findIndex(s => s && s.id === u.id); if (j >= 0) r.seats[j] = null; autoStartCheck(r); return broadcast(r); }
    // joker : une fois par émission, passer la question en cours sans perdre de cœur (tant qu'on n'a pas répondu)
    if (m.t === "joker" && r.phase === "q" && Date.now() <= r.deadline && r.opts.joker) {
      const s = r.seats.find(x => x && x.id === u.id);
      if (s && s.h > 0 && !s.jokerUsed && s.choice < 0) { s.jokerUsed = true; s.skip = true; broadcast(r); }
      return;
    }
    if (m.t === "answer" && r.phase === "q" && Date.now() <= r.deadline) {
      const s = r.seats.find(x => x && x.id === u.id), i = +m.i;
      if (s && s.h > 0 && !s.skip && Number.isInteger(i) && i >= 0 && i < 4) { s.choice = i; broadcast(r); }
    }
  });
  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});
setInterval(() => { for (const [c, r] of rooms) if (!r.clients.size && Date.now() - r.last > 36e5) { clearTimeout(r.timer); clearTimeout(r.hostTimer); clearTimeout(r.startTimer); rooms.delete(c); } }, 6e5).unref();
if (require.main === module) {
  server.listen(PORT, () => console.log(GAME + " sur " + BASE_URL + " (port " + PORT + ")"));
  // arrêt propre lors d'un redéploiement : on prévient les clients, qui se reconnecteront tout seuls
  process.on("SIGTERM", () => { for (const ws of wss.clients) ws.close(1012, "redémarrage"); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000); });
}
module.exports = { server, rooms, wss, sign, ORIGIN };
