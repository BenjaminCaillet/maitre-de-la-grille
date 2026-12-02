require("dotenv").config();
const http = require("http"), crypto = require("crypto"), path = require("path");
const express = require("express"), { WebSocketServer } = require("ws");
const QS = require("./questions");
const { revealText, LINES, announceLines } = require("./voice-lines");
// voix de Gégé : fichiers générés par scripts/voice-gen.js (absents tant que la génération n a pas été faite)
const VOICE = (() => { try { const m = JSON.parse(require("fs").readFileSync(path.join(__dirname, "public", "voice", "manifest.json"), "utf8")); return { name: m.voice, has: new Set(m.q) }; } catch { return null; } })();
const vid = t => crypto.createHash("sha1").update(VOICE.name + "|" + t).digest("hex").slice(0, 12);
const VQ = QS.map(q => { if (!VOICE) return {}; const a = vid(q[1]), b = vid(revealText(q[2])); return { q: VOICE.has.has(a) ? a : null, r: VOICE.has.has(b) ? b : null }; });

const GAME = "Les Paris Sont Ouverts";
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
const SKIN = { body: 4, tone: 8, hair: 9, hairCol: 8, top: 8, pattern: 8, pants: 6, hat: 7, face: 5, beard: 4, glasses: 4, extra: 4, held: 13 };
const CROWN = 6; // chapeau « couronne » : réservé à qui a déjà gagné une émission

// ---- fiche joueur : statistiques rangées dans le jeton signé (pas de base de données) ----
// played émissions, wins victoires, ok/n bonnes réponses / réponses, fast fois le plus rapide, jok jokers,
// best meilleure série, flaw victoires sans perdre de cœur, clutch victoires à 1 cœur, mwin marathons gagnés, cats {thème: [ok, n]}
const STAT_KEYS = ["played", "wins", "ok", "n", "fast", "jok", "best", "flaw", "clutch", "mwin"];
function normStats(u) {
  const o = (u && u.st) || {}, st = {};
  for (const k of STAT_KEYS) st[k] = Math.max(0, Math.floor(+o[k] || 0));
  st.wins = Math.max(st.wins, Math.floor(+(u && u.wins) || 0)); // anciens jetons : seulement « wins »
  st.cats = {};
  if (o.cats && typeof o.cats === "object") for (const [k, v] of Object.entries(o.cats)) if (Array.isArray(v) && v.length === 2) st.cats[k] = [+v[0] || 0, +v[1] || 0];
  return st;
}
// badges : calculés à partir des statistiques ; certains débloquent un objet ou un chapeau
const BADGES = [
  { id: "premier", name: "Premier sacre", desc: "Gagner une émission", unlock: "la couronne", ok: st => st.wins >= 1 },
  { id: "roi5", name: "Roi du gradin", desc: "Gagner 5 émissions", unlock: "le trophée", ok: st => st.wins >= 5 },
  { id: "sansfaute", name: "Sans faute", desc: "Gagner sans perdre un seul cœur", unlock: "la baguette étoile", ok: st => st.flaw >= 1 },
  { id: "habitue", name: "Habitué", desc: "Jouer 10 émissions", unlock: "le mégaphone", ok: st => st.played >= 10 },
  { id: "surlefil", name: "Sur le fil", desc: "Gagner avec un seul cœur", ok: st => st.clutch >= 1 },
  { id: "encyclo", name: "Encyclopédie", desc: "200 bonnes réponses", ok: st => st.ok >= 200 },
  { id: "eclair", name: "Éclair", desc: "Être le plus rapide 10 fois", ok: st => st.fast >= 10 },
  { id: "enfeu", name: "En feu", desc: "10 bonnes réponses d’affilée", ok: st => st.best >= 10 },
  { id: "prudent", name: "Prudent", desc: "Utiliser 5 jokers", ok: st => st.jok >= 5 },
  { id: "marathon", name: "Marathonien", desc: "Gagner un marathon", ok: st => st.mwin >= 1 },
];
const BADGE_INFO = BADGES.map(({ id, name, desc, unlock }) => ({ id, name, desc, unlock: unlock || null }));
const badgesOf = st => BADGES.filter(b => b.ok(st)).map(b => b.id);
// objets réservés : [trait, valeur, badge nécessaire] (même liste dans public/avatar.js)
const LOCKS = [["hat", CROWN, "premier"], ["held", 10, "roi5"], ["held", 11, "sansfaute"], ["held", 12, "habitue"]];
function cleanSkin(s, st) {
  const o = {}, have = new Set(badgesOf(st || normStats()));
  for (const k in SKIN) { const v = s && Number.isInteger(s[k]) ? s[k] : 0; o[k] = Math.min(Math.max(v, 0), SKIN[k] - 1); }
  for (const [k, v, b] of LOCKS) if (o[k] === v && !have.has(b)) o[k] = 0;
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
  const st = normStats(prev);
  const u = { id: prev ? prev.id : crypto.randomBytes(9).toString("base64url"), name, sign: signTxt, wins: st.wins, st, skin: cleanSkin(b.skin, st), exp: Date.now() + 90 * 864e5 };
  res.json({ token: sign(u), me: pub(u) });
});
const pub = u => { const st = normStats(u); return { id: u.id, name: u.name, sign: u.sign || "", wins: st.wins, skin: cleanSkin(u.skin, st), st, badges: badgesOf(st), allBadges: BADGE_INFO }; };
app.get("/api/me", (req, res) => { const s = verify(tokenOf(req)); if (!s) return res.status(401).json({}); res.json(pub(s)); });

// ---- statistiques anonymes : taux de réussite par question (en mémoire, remis à zéro au redémarrage) ----
const STAT = QS.map(() => ({ asked: 0, ok: 0 }));
// répliques de Gégé (bulles du présentateur automatique) : un seul texte, partagé avec le script d'enregistrement
app.get("/api/lines", (req, res) => res.json({ ...LINES, ...announceLines([...new Set(QS.map(q => q[0]))]) }));
// extrait officiel de 30 s (Deezer) : on demande un lien frais (ils expirent) et on y redirige le lecteur du navigateur
const AUDIO_OK = new Set(QS.filter(q => q[5] && q[5].audio).map(q => String(q[5].audio))), audioCache = new Map();
app.get("/api/extrait/:id", async (req, res) => {
  const id = req.params.id; if (!AUDIO_OK.has(id)) return res.status(404).end();
  const c = audioCache.get(id); if (c && c.until > Date.now()) return res.redirect(302, c.url);
  try {
    const j = await (await fetch("https://api.deezer.com/track/" + id, { signal: AbortSignal.timeout(5000) })).json();
    if (!j.preview) return res.status(404).end();
    audioCache.set(id, { url: j.preview, until: Date.now() + 10 * 60000 }); res.redirect(302, j.preview);
  } catch { res.status(502).end(); }
});
app.get("/api/stats", (req, res) => {
  const rows = QS.map((q, i) => ({ cat: q[0], q: q[1], ...STAT[i], rate: STAT[i].asked ? Math.round(STAT[i].ok * 100 / STAT[i].asked) : null })).filter(r => r.asked);
  rows.sort((a, b) => a.rate - b.rate);
  res.json({ questionsPosees: rows.length, plusRatees: rows.slice(0, 15), plusReussies: rows.slice(-15).reverse() });
});

// ---- parties en mémoire (le serveur fait foi : réponses, cœurs, éliminations) ----
const OQ = QS.map(q => !!(q[5] && q[5].oq)); // questions reprises d'OpenQuizzDB (filtrables)
const CATS = []; { const n = {}, o = {}; QS.forEach((q, i) => { if (!(q[0] in n)) { n[q[0]] = 0; o[q[0]] = 0; CATS.push(q[0]); } n[q[0]]++; if (OQ[i]) o[q[0]]++; }); CATS.forEach((c, i) => CATS[i] = { name: c, n: n[c], oq: o[c] }); }
const CAT_NAMES = new Set(CATS.map(c => c.name));
// difficulté de chaque question (1 facile, 2 normal, 3 difficile), rangée par empreinte du texte ; non notée = normal
const DIFF = (() => { try { return JSON.parse(require("fs").readFileSync(path.join(__dirname, "difficultes.json"), "utf8")); } catch { return {}; } })();
// questions qui ne se transforment pas bien en vrai ou faux : réponses oui/non, « lequel de ces… » (les choix ne sont pas affichés)
const TF_OK = QS.map(q => !(q[5] && (q[5].rank || q[5].tune || q[5].audio)) && !(/^(oui|non)\b/i.test(q[2]) || q[3].some(w => /^(oui|non)\b/i.test(w)) || /\b(lequel|laquelle|lesquels|lesquelles)\b/i.test(q[1]) || /\bde ces\b/i.test(q[1]) || /\bou\b[^?]*\?$/.test(q[1].split(":").pop())));
// questions jumelles : même réponse et presque la même question (venues de sources différentes) — une seule par émission
const TWINS = (() => {
  const words = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(" ").filter(w => w.length > 3);
  const byAns = new Map(), tw = QS.map((_, i) => [i]);
  QS.forEach((q, i) => { if (q[5] && (q[5].img || q[5].photo || q[5].rank || q[5].tune || q[5].audio)) return; const k = String(q[2]).toLowerCase(); if (!byAns.has(k)) byAns.set(k, []); byAns.get(k).push(i); });
  for (const l of byAns.values()) for (let x = 0; x < l.length; x++) for (let y = x + 1; y < l.length; y++) {
    const A = new Set(words(QS[l[x]][1])), B = words(QS[l[y]][1]), n = B.filter(w => A.has(w)).length;
    if (n >= 3 && n / Math.min(A.size, B.length) >= 0.6) { tw[l[x]].push(l[y]); tw[l[y]].push(l[x]); }
  }
  // même image (un drapeau sert à « quel pays ? » et à « quelle capitale ? ») : jamais deux fois dans une émission
  const byImg = new Map();
  QS.forEach((q, i) => { const k = q[5] && q[5].img; if (!k) return; if (!byImg.has(k)) byImg.set(k, []); byImg.get(k).push(i); });
  for (const l of byImg.values()) for (const x of l) for (const y of l) if (x !== y) tw[x].push(y);
  return tw;
})();
const QLVL = QS.map(q => (q[5] && q[5].lvl) || DIFF[crypto.createHash("sha1").update(q[1]).digest("hex").slice(0, 10)] || 2);
const rooms = new Map(), ROWS = [10, 10, 10, 10, 10, 10, 10, 10], SEATS = ROWS.reduce((a, b) => a + b, 0);
// TEST_FAST : tous les délais divisés par 50, pour les tests automatiques (test/game.test.js)
const MS = process.env.TEST_FAST ? 0.02 : +process.env.SPEED || 1; // SPEED=0.3 : partie accélérée pour vérifier les écrans en local
const ANNOUNCE = 4200 * MS, ANNOUNCE_SHORT = 2500 * MS, AUTO_NEXT = 8000 * MS, HOST_GRACE = 60000 * MS, END_DELAY = 5000 * MS, LAST_REVEAL = 6000 * MS; // LAST_REVEAL : la réponse de la dernière question reste affichée avant le podium
const DEFAULT_OPTS = { think: 15, auto: false, tiebreak: false, pickMode: "off", priv: false, rows: 8, joker: true, bonusHeart: false, tf: false, teams: 0, marathon: false, progressive: true, images: false, noOq: true, tuneLong: false }; // par défaut, pas de questions OpenQuizzDB (réactivable dans Thèmes → Source)
const ESTIM = require("./questions/estimation"); // questions d'estimation : départage de la finale
const REPECHAGE = 5000; // bucks à atteindre pour un premier repêchage (on part de 1000) ; le seuil double à chaque nouveau repêchage
const backNeed = (r, id) => REPECHAGE * 2 ** (r.repecheN.get(id) || 0);
const MARATHON_Q = 20, TF_THINK = 8, EST_THINK = 20, FINALE_THINK = 10, FINALE_TUNE_THINK = 20, TUNE_THINK = 30, BANK0 = 1000; // marathon : 20 questions ; vrai ou faux : 8 s au plus
const TEAMS = [{ name: "Orange", col: "#e2611f" }, { name: "Turquoise", col: "#2f7d74" }, { name: "Moutarde", col: "#e7a72a" }, { name: "Violet", col: "#7a4fa3" }];
const QUICK_N = 8; // messages rapides (textes dans public/app.js)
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
    seen: new Set(), elim: [], cast: [], burnt: new Set(), tally: new Map(), catChoices: null, votes: new Map(), picker: null, pickedCat: null, tie: false, hostAway: false, hostTimer: null,
    kind: "qcm", prop: null, thinkMs: 15000, history: [], bank: new Map(), gamblers: new Set(), repecheN: new Map(), repeche: null, finale: false, est: null, estFor: [], rankOrder: null, qStart: 0, fastest: null, wheel: [], winTeam: -1, stats: new Map(),
  };
  if (autoHost) r.opts.auto = true;
  rooms.set(code, r); return r;
}
const seated = r => r.seats.filter(Boolean);
// partie automatique : compte à rebours dès que le minimum de joueurs est atteint, annulé s'il retombe en dessous
function autoStartCheck(r) {
  // plus de compte à rebours automatique : c'est le créateur de la salle qui lance l'émission
  if (r.startAt) { clearTimeout(r.startTimer); r.startAt = 0; }
  return;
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
// paris des éliminés : solde, mise en cours, cotes proposées
const formOf = s => Math.min(0.9, Math.max(0.15, ((s.okq || 0) + 1) / ((s.nq || 0) + 2))); // forme du soir : chance de bien répondre
const cote = p => Math.min(6, Math.max(1.1, Math.round(9.5 / p) / 10));
// pari sur la réponse : possible pendant la question (sauf classement), cote selon la difficulté
function ansOdds(r) { if (r.kind === "rank" || !r.opts4) return null; return r.kind === "tf" ? 1.5 : [1.6, 1.8, 2][(r.qi >= 0 ? QLVL[r.qi] : 2) - 1] || 1.8; } // au plus ×2
// chance de trouver : la forme du soir, plus basse quand la question est difficile
const pFind = (r, s) => formOf(s) * ([1, 0.85, 0.7][(r.qi >= 0 ? QLVL[r.qi] : 2) - 1] || 0.85);
function oddsFor(r, s) { return cote(pFind(r, s)); }
// pari « éjecté » : le candidat à une vie se trompe ; c'est le pari spectacle, il paie bien (×2,5 à ×8)
function ejectOdds(r, s) { return Math.min(8, Math.max(2.5, Math.round(18 / (1 - pFind(r, s))) / 10)); }
// au plus 8 paris proposés : la majorité (oui / non), puis jusqu’à 3 « éjecté » sur les candidats à une vie, puis « trouve »
function betChoices(r) {
  const alive = seated(r).filter(s => s.h > 0), ej = alive.filter(s => s.h === 1).slice(0, 2);
  const out = ej.map(s => ({ kind: "eject", seat: r.seats.indexOf(s), name: s.name, odds: ejectOdds(r, s) }));
  for (const s of alive) { if (out.length >= 4) break; out.push({ kind: "player", seat: r.seats.indexOf(s), name: s.name, odds: oddsFor(r, s) }); }
  return out;
}
function majOdds(r) { const p = [0.7, 0.55, 0.4][(r.qi >= 0 ? QLVL[r.qi] : 2) - 1] || 0.55; return { yes: Math.round(9.5 / p) / 10, no: Math.round(9.5 / (1 - p)) / 10 }; }
function bankView(r, id) {
  const b = r.bank.get(id); if (!b || r.opts.marathon || !["ann", "q", "rev", "est", "wait"].includes(r.phase)) return b && r.phase === "end" ? { bal: b.bal } : null;
  const open = r.phase === "ann" || (r.phase === "q" && Date.now() <= r.deadline); // on peut changer d'avis jusqu'à la fin du chrono
  return { bal: b.bal, rescue: b.rescue, need: backNeed(r, id), bet: b.bet && b.bet.round === r.round ? b.bet : null, last: r.phase === "rev" && b.bet && b.bet.round === r.round ? b.last : null, open,
    players: open ? betChoices(r) : null, maj: open ? majOdds(r) : null, ans: open && r.phase === "q" ? ansOdds(r) : null };
}
function view(r, id) {
  const mine = r.seats.findIndex(s => s && s.id === id), me = r.seats[mine], showQ = r.phase === "q" || r.phase === "rev", rev = r.phase === "rev";
  const isHost = id === r.host.id, canSet = isHost || (r.autoHost && id === r.owner); // qui peut régler thèmes et options
  return {
    autoHost: r.autoHost, isOwner: r.autoHost && id === r.owner, startAt: r.startAt, ownerName: r.autoHost ? (seated(r).find(s => s.id === r.owner) || [...r.clients].map(c => c.user).find(u => u.id === r.owner) || {}).name || null : null, canSet,
    code: r.code, host: r.host, isHost, phase: r.phase, round: r.round, min: MIN, rows: ROWS, think: showQ ? r.thinkMs : r.opts.think * 1000, now: Date.now(),
    q: showQ ? {
      cat: r.cur[0], lvl: r.qi >= 0 ? QLVL[r.qi] : null, text: r.cur[1], opts: r.opts4, deadline: r.deadline, kind: r.kind, prop: r.prop,
      img: r.cur[5] ? r.cur[5].img || null : null,
      photo: r.cur[5] && r.cur[5].photo ? { src: r.cur[5].photo, focus: r.cur[5].focus, zoom: r.cur[5].zoom } : null, correct: rev ? r.correct : null, fact: rev ? r.cur[4] || null : null,
      answer: rev ? r.cur[2] : null, fastest: rev ? r.fastest : null, rankOrder: rev && r.kind === "rank" ? r.rankOrder : null, tune: r.cur[5] && r.cur[5].tune ? r.cur[5].tune : null, audio: r.cur[5] && r.cur[5].audio ? r.cur[5].audio : null,
      vq: r.qi >= 0 ? VQ[r.qi].q : null, vr: rev && r.qi >= 0 ? VQ[r.qi].r : null,
    } : null,
    finale: !!r.finale && ["ann", "q", "rev", "est"].includes(r.phase),
    est: r.phase === "est" ? { text: r.est.q[0], unit: r.est.q[2], deadline: r.est.deadline, mine: r.estFor.includes(id), my: r.est.answers.get(id) ?? null, count: r.est.answers.size, result: r.est.result, fact: r.est.result ? r.est.q[3] || null : null } : null,
    history: r.phase === "end" ? r.history : null,
    bettors: !r.opts.marathon && ["wait", "ann", "q", "rev", "est"].includes(r.phase) && r.bank.size ? [...r.bank.entries()].map(([k, b]) => ({ id: k, name: b.name, skin: b.skin, bet: !!(b.bet && b.bet.round === r.round) })) : null,
    bank: bankView(r, id), gamblers: r.phase === "end" && r.bank.size ? [...r.bank.entries()].map(([k, b]) => ({ name: b.name, bal: b.bal })).sort((a, b) => b.bal - a.bal).slice(0, 5) : null,
    repeche: r.phase === "ann" ? r.repeche : null, repechage: REPECHAGE,
    ann: r.phase === "ann" ? { cat: r.cur[0], until: r.annUntil, dur: r.annDur / MS, kind: r.kind, wheel: r.wheel } : null,
    // le choix des autres n'est révélé qu'après la question (statistiques), jamais pendant
    seats: r.seats.map(s => s && { id: s.id, name: s.name, skin: s.skin, sign: s.sign, bot: s.bot || undefined, h: s.h, answered: r.phase === "q" && s.choice >= 0, lost: r.phase === "rev" && s.lost, skip: showQ && !!s.skip, bonus: r.phase === "rev" && !!s.bonus, joker: !!s.jokerUsed,
      team: r.opts.teams ? s.team : undefined, score: r.opts.marathon ? s.score || 0 : undefined, gain: rev && r.opts.marathon ? s.gain || 0 : undefined, pick: r.phase === "rev" ? s.choice : -1 }),
    mine, myChoice: me ? (me.ownChoice !== undefined ? me.ownChoice : me.choice) : -1, teamPick: rev && me && r.opts.teams && me.ownChoice !== undefined ? me.choice : -1,
    // mode équipes : qui, dans mon équipe, a voté pour chaque réponse (visible par mes coéquipiers pendant la question)
    tvotes: showQ && me && r.opts.teams && me.team != null && r.kind !== "rank" ? r.opts4.map((_, i) => seated(r).filter(s => s.team === me.team && !s.skip && (s.ownChoice !== undefined ? s.ownChoice : s.choice) === i).map(s => s.name)) : null, myOrder: me ? me.order || null : null, myJoker: !!(me && r.opts.joker && !r.opts.marathon && !me.jokerUsed),
    teams: r.opts.teams ? TEAMS.slice(0, r.opts.teams).map((t, k) => { const m = seated(r).filter(s => s.team === k); return { ...t, n: m.length, alive: m.filter(s => s.h > 0).length, score: teamScore(r, k) }; }) : null,
    paused: !!r.paused,
    nextAt: r.phase === "rev" && !r.over && r.nextAt > Date.now() ? r.nextAt : 0, // pilote automatique : heure de la question suivante
    winTeam: r.winTeam, maxQ: r.opts.marathon ? MARATHON_Q : 0, count: seated(r).length, winners: r.winners, out: r.out.has(id), tie: r.tie,
    cats: r.cats, catCount: CATS.length, allCats: r.phase === "lobby" && canSet ? CATS : undefined,
    levels: r.levels, poolSize: r.phase === "lobby" && canSet ? poolFor(r).length : undefined,
    opts: r.opts, openSeats: openSeats(r), burnt: [...r.burnt], hostAway: r.hostAway,
    // prochain thème : choisi par le présentateur, voté par les candidats, ou choisi par un candidat tiré au sort
    pickMode: r.opts.pickMode, catChoices: r.catChoices && (r.opts.pickMode !== "host" || isHost) ? r.catChoices : null,
    voters: r.catChoices ? seated(r).filter(s => s.h > 0 && !s.bot && (r.voteTeam == null || s.team === r.voteTeam)).length : 0, // pour savoir quand tout le monde a voté
    voteTeam: r.catChoices && r.opts.pickMode === "vote" ? r.voteTeam ?? null : null,
    votes: r.opts.pickMode === "vote" && r.catChoices ? r.catChoices.map(c => [...r.votes.values()].filter(v => v === c).length) : null, myVote: r.votes.get(id) || null,
    picker: r.opts.pickMode === "random" && r.picker && r.catChoices ? { name: (seated(r).find(s => s.id === r.picker) || {}).name || "?", me: r.picker === id } : null, picked: r.pickedCat,
    ranking: r.phase === "end" ? ranking(r).map(x => ({ name: x.name, skin: x.skin, round: x.round, score: x.score })) : null,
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
  const seat = r.seats.find(s => s && s.id === ws.user.id); if (seat) { seat.skin = ws.user.skin; seat.sign = ws.user.sign; } // tenue retouchée dans la loge
  if (ws.user.id === r.host.id) r.host.skin = ws.user.skin;
  autoStartCheck(r); // un joueur assis qui revient compte de nouveau
  if (ws.user.id === r.host.id) { clearTimeout(r.hostTimer); if (r.hostAway) { r.hostAway = false; } }
}
function schedule(r, ms, fn) { clearTimeout(r.timer); r.timer = setTimeout(() => { fn(); broadcast(r); }, ms); }

const picking = r => r.opts.pickMode !== "off";
// thèmes jouables (qui ont des questions, en images si l'option est active), du moins joué au plus joué dans l'émission, au hasard à égalité
function fairCats(r, want) { // want : niveau exigé (finale, difficulté progressive) — seuls les thèmes qui en ont
  const base = r.opts.images ? IMG_Q : ALL_Q, lv = new Set(want ? [want] : r.levels);
  let has = new Set(base.filter(i => lv.has(QLVL[i])).map(i => QS[i][0])); if (!has.size) has = new Set(base.map(i => QS[i][0]));
  let avail = r.cats.filter(c => has.has(c)); if (!avail.length) avail = r.cats.slice();
  const hist = r.catHist || [], recent = new Set(hist.slice(-2)), fresh = avail.filter(c => !recent.has(c));
  if (fresh.length) avail = fresh; // pas le même thème que les deux derniers
  const n = c => hist.filter(x => x === c).length;
  return shuffle(avail).sort((a, b) => n(a) - n(b));
}
function fairCat(r, want) { const c = fairCats(r, want), n = x => (r.catHist || []).filter(y => y === x).length, low = c.filter(x => n(x) === n(c[0])); return low[crypto.randomInt(low.length)]; }
function pickCategories(r) { // 3 thèmes au choix pour la prochaine question (option « thème au choix ») : les moins joués d'abord
  return fairCats(r).slice(0, 3);
}
// prépare le choix du prochain thème ; en mode « vote », les bots votent ; en mode « au hasard », un candidat (humain de préférence) est désigné
function openChoice(r) {
  r.catChoices = pickCategories(r); r.votes = new Map(); r.pickedCat = null; r.picker = null; r.voteTeam = null;
  const alive = seated(r).filter(s => s.h > 0), online = new Set([...r.clients].map(c => c.user.id));
  // équipes + vote : chaque équipe choisit à son tour (parmi celles qui ont encore des candidats), ses membres votent
  if (r.opts.pickMode === "vote" && r.opts.teams) {
    const live = [...new Set(alive.filter(s => !s.bot).map(s => s.team))].filter(t => t != null).sort((a, b) => a - b);
    if (live.length) { const next = live.find(t => t > (r.voteTurn ?? -1)); r.voteTeam = next ?? live[0]; r.voteTurn = r.voteTeam; }
  }
  if (r.opts.pickMode === "random") {
    const pool = alive.filter(s => !s.bot && online.has(s.id)); // seul un humain peut être désigné (sinon : hasard)
    const p = pool[crypto.randomInt(Math.max(1, pool.length))]; r.picker = p ? p.id : null;
    if (p && p.bot) { const round = r.round; setTimeout(() => { if (r.round === round && r.picker === p.id && r.catChoices) { r.pickedCat = r.catChoices[crypto.randomInt(r.catChoices.length)]; broadcast(r); } }, (1500 + Math.random() * 2000) * MS); }
  }
  // les bots ne votent pas : seuls les humains choisissent le thème
}
function decideCat(r) { // thème retenu : le plus voté (au hasard entre ex æquo), celui du candidat désigné, ou au hasard
  const C = r.catChoices; if (!C) return null;
  if (r.opts.pickMode === "vote") { const n = C.map(c => [...r.votes.values()].filter(v => v === c).length), top = Math.max(...n), best = C.filter((_, i) => n[i] === top); return best[crypto.randomInt(best.length)]; }
  if (r.opts.pickMode === "random" && r.pickedCat) return r.pickedCat;
  return C[crypto.randomInt(C.length)];
}
// questions disponibles avec les thèmes et niveaux choisis (si le mélange est vide, on relâche d'abord le niveau, puis le thème)
const isPic = q => !!(q && q[5] && (q[5].img || q[5].photo)); // question en image (dessin ou photo)
const ALL_Q = QS.map((_, i) => i), IMG_Q = ALL_Q.filter(i => isPic(QS[i])); // questions en images : drapeaux, cartes, tableaux, monuments
function poolFor(r, cat, want, tf) {
  if (r.opts.noOq) { const p = poolFor({ ...r, opts: { ...r.opts, noOq: false } }, cat, want, tf), own = p.filter(i => !OQ[i]); if (own.length) return own; return p; } // sans OpenQuizzDB, sauf si le thème n'a rien d'autre
  const keep = new Set(cat && r.cats.includes(cat) ? [cat] : r.cats), lv = new Set(want ? [want] : r.levels);
  let base = r.opts.images ? IMG_Q : ALL_Q;
  // mode Anime & JV : pas de questions faciles, sauf les blind tests (un extrait facile compte comme « normal »)
  const lvOf = i => r.opts.tuneLong && QLVL[i] === 1 && QS[i][5] && (QS[i][5].audio || QS[i][5].tune) ? 2 : QLVL[i];
  let pool = base.filter(i => keep.has(QS[i][0]) && lv.has(lvOf(i)));
  if (!pool.length && want) pool = base.filter(i => keep.has(QS[i][0]) && r.levels.includes(lvOf(i)));
  if (!pool.length) pool = base.filter(i => keep.has(QS[i][0]));
  if (!pool.length) pool = base;
  if (tf) { const ok = pool.filter(i => TF_OK[i]); if (ok.length) pool = ok; }
  return pool;
}
// difficulté progressive (option) : selon le numéro de la question, quel que soit le nombre de candidats
// facile jusqu'à la 5e, normal de la 6e à la 10e, difficile ensuite (marathon : par tiers des 20 questions)
const PROG_EASY = 5, PROG_NORMAL = 10;
function progLevel(r) {
  const want = r.opts.marathon ? 1 + Math.min(2, Math.floor((3 * (r.round - 1)) / MARATHON_Q))
    : r.round <= PROG_EASY ? 1 : r.round <= PROG_NORMAL ? 2 : 3;
  return r.levels.slice().sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]; // le niveau coché le plus proche
}
function nextQuestion(r, cat, want, tf) {
  const pool = poolFor(r, cat, want, tf);
  let fresh = pool.filter(i => !r.seen.has(i));
  // pas deux drapeaux de suite (même dessin de question), sauf si on a explicitement choisi ce thème
  const prev = r.qi >= 0 ? QS[r.qi] : null;
  if (isPic(prev) && !cat) { const other = fresh.filter(i => !isPic(QS[i])); if (other.length) fresh = other; }
  if (!fresh.length) { pool.forEach(i => r.seen.delete(i)); fresh = pool; } // tout a été vu : on recommence ce thème
  const i = fresh[crypto.randomInt(fresh.length)]; for (const j of TWINS[i]) r.seen.add(j); return i;
}
// mode équipes : chaque membre vote ; la réponse la plus votée de l'équipe (à égalité : la première donnée) compte pour tous ses membres
const voteKey = (r, s) => r.kind === "rank" ? (s.order ? s.order.join() : null) : (s.choice >= 0 ? String(s.choice) : null);
function teamVote(r, alive) {
  r.tpick = [];
  if (!r.opts.teams) return;
  for (let k = 0; k < r.opts.teams; k++) {
    const mem = alive.filter(s => s.team === k && !s.skip), tally = new Map();
    mem.forEach(s => { const v = voteKey(r, s); if (v == null) return; const t = tally.get(v) || { n: 0, at: Infinity }; t.n++; t.at = Math.min(t.at, s.at || Infinity); tally.set(v, t); });
    const best = [...tally.entries()].sort((a, b) => b[1].n - a[1].n || a[1].at - b[1].at)[0];
    r.tpick[k] = best ? { at: best[1].at } : null;
    mem.forEach(s => { s.ownChoice = s.choice; s.ownOrder = s.order;
      if (best) { if (r.kind === "rank") { s.order = best[0].split(",").map(Number); s.choice = 0; } else s.choice = +best[0]; } });
  }
}
const ownRight = (r, s) => s.ownChoice === undefined ? isRight(r, s) : r.kind === "rank" ? !!(s.ownOrder && s.ownOrder.join() === r.rankOrder.join()) : s.ownChoice === r.correct;
// tout le monde a répondu (joker compris) : il ne reste que 5 s au chrono, le temps de changer d'avis
const HURRY = 5000;
function hurry(r) {
  if (r.phase !== "q") return;
  const live = seated(r).filter(s => s.h > 0);
  if (!live.length || live.some(s => !s.skip && s.choice < 0)) return;
  if (r.deadline - Date.now() <= HURRY * MS) return;
  r.deadline = Date.now() + HURRY * MS;
  schedule(r, (HURRY + 300) * MS, () => reveal(r));
}
const isRight = (r, s) => r.kind === "rank" ? !!(s.order && s.order.join() === r.rankOrder.join()) : s.choice === r.correct;
// repêchage : tous les parieurs qui ont atteint leur seuil remontent sur scène avec un cœur (le seuil double à chaque repêchage)
function repechage(r) {
  r.repeche = null;
  if (r.opts.marathon || seated(r).filter(s => s.h > 0).length < 3) return; // pas pendant la finale
  const online = new Set([...r.clients].map(c => c.user && c.user.id));
  const free = () => { for (let i = 0; i < openSeats(r); i++) if (!r.seats[i]) return i; return -1; };
  const back = [...r.bank.entries()].filter(([id, b]) => b.bal >= backNeed(r, id) && online.has(id) && (b.seat >= 0 ? !r.seats[b.seat] : free() >= 0));
  if (!back.length) return;
  r.repeche = back.map(([id, b]) => {
    if (b.seat < 0) { const i = free(); if (i < 0) return null; b.seat = i; } // plus de place libre : il attend la prochaine fois
    r.seats[b.seat] = { id, name: b.name, skin: b.skin, sign: b.sign || "", h: 1, choice: -1, lost: false, team: b.team, st: b.st, jokerUsed: true }; // repêché : pas de joker
    r.out.delete(id); r.burnt.delete(b.seat); r.bank.delete(id); r.repecheN.set(id, (r.repecheN.get(id) || 0) + 1); // s'il retombe, il repart de 1000 bucks
    return { name: b.name, bal: b.bal };
  }).filter(Boolean);
  if (!r.repeche.length) r.repeche = null;
}
function challenge(r, cat) {
  if (!(r.phase === "wait" || r.phase === "rev") || r.over) return;
  r.seats.forEach((s, i) => { if (s && s.h <= 0) { r.out.add(s.id); r.burnt.add(i); r.seats[i] = null; if (!s.bot && !r.bank.has(s.id)) r.bank.set(s.id, { name: s.name, bal: BANK0, bet: null, seat: i, skin: s.skin, sign: s.sign, team: s.team, st: s.st }); } }); // éjectés du plateau (ils deviennent parieurs)
  repechage(r);
  if (!cat && r.catChoices && (r.opts.pickMode !== "host" || auto(r))) cat = decideCat(r);

  r.catChoices = null; r.votes = new Map(); r.picker = null; r.pickedCat = null; r.tie = false;
  r.round++;
  // finale : il reste deux candidats après au moins une éjection → questions difficiles et chrono plus court
  const aliveNow = seated(r).filter(s => s.h > 0).length;
  r.finale = !r.opts.marathon && aliveNow === 2 && r.burnt.size > 0;
  if (r.finale && !r.finaleAnnounced) r.finaleAnnounced = true;
  { const tf = r.opts.tf && r.round % 4 === 0, want = r.finale ? r.levels.slice().sort((a, b) => b - a)[0] : r.opts.progressive ? progLevel(r) : 0;
    if (!cat && r.cats.length > 1) cat = fairCat(r, want); // tirage au sort du thème d'abord (chacun son tour), puis de la question
    r.qi = nextQuestion(r, cat, want, tf); r.cur = QS[r.qi]; (r.catHist = r.catHist || []).push(r.cur[0]); r.kind = tf ? "tf" : "qcm"; }
  if (r.kind === "tf") { // vrai ou faux : on propose la bonne réponse ou une mauvaise, une fois sur deux
    const right = crypto.randomInt(2) === 0; r.prop = right ? r.cur[2] : r.cur[3][crypto.randomInt(3)];
    r.opts4 = ["Vrai", "Faux"]; r.correct = right ? 0 : 1;
  } else if (r.cur[5] && r.cur[5].rank) { // classement : on remet les éléments dans le bon ordre
    r.kind = "rank"; r.prop = null; r.opts4 = shuffle(r.cur[5].rank); r.rankOrder = r.cur[5].rank.map(x => r.opts4.indexOf(x)); r.correct = -1;
  } else { r.prop = null; r.opts4 = shuffle([r.cur[2], ...r.cur[3]]); r.correct = r.opts4.indexOf(r.cur[2]); if (r.cur[5] && (r.cur[5].tune || r.cur[5].audio)) r.kind = "tune"; }
  r.thinkMs = (r.kind === "tf" ? Math.min(TF_THINK, r.opts.think) : r.kind === "rank" ? Math.max(20, r.opts.think) : r.kind === "tune" && r.opts.tuneLong ? TUNE_THINK : r.opts.think) * 1000; // mode Anime & JV : 30 s pour les blind tests
  if (r.finale) r.thinkMs = Math.min(r.thinkMs, (r.kind === "tune" ? FINALE_TUNE_THINK : FINALE_THINK) * 1000); // blind test : il faut le temps d’écouter
  // paris des éliminés : 100 bucks de secours pour qui est à sec
  for (const b of r.bank.values()) if (b.bal <= 0) { b.bal = 100; b.rescue = true; } else b.rescue = false;
  r.fastest = null;
  // roue des thèmes : le thème tiré + jusqu'à 7 autres pour l'animation
  const oneCat = new Set(r.cats).size <= 1; // un seul thème : pas de roue, juste l'annonce
  r.wheel = oneCat ? null : shuffle([r.cur[0], ...shuffle(r.cats.filter(c => c !== r.cur[0])).slice(0, 7)]);
  seated(r).forEach(s => { s.choice = -1; s.order = null; s.ownChoice = undefined; s.ownOrder = undefined; s.lost = false; s.skip = false; s.bonus = false; s.at = 0; s.gain = 0; });
  // annonce du thème (2,5 s) puis la question : les 15 s de réflexion commencent à l'affichage de la question
  // la roue tourne à chaque thème (et s'arrête sur celui choisi) ; un seul thème : annonce courte sans roue
  r.annDur = (!oneCat ? ANNOUNCE : ANNOUNCE_SHORT) + (r.repeche ? 4500 * MS : 0); // repêchage : le temps que Gégé annonce les retours
  r.phase = "ann"; r.annUntil = Date.now() + r.annDur;
  schedule(r, r.annDur, () => { r.phase = "q"; r.qStart = Date.now(); r.deadline = r.qStart + r.thinkMs * MS; schedule(r, (r.thinkMs + 300) * MS, () => reveal(r)); botsAnswer(r); });
}
// ---- bots (pour tester une salle pleine) : ils s'installent, répondent avec un niveau variable, réagissent parfois ----
const BOT_NAMES = ["Fondue", "Raclette", "Rösti", "Edelweiss", "Toblerone", "Cervin", "Léman", "Gruyère", "Vacherin", "Chamois", "Marmotte", "Bouquetin",
  "Coucou", "Yodel", "Alpage", "Sapin", "Glacier", "Moutarde", "Disco", "Velours", "Pattes", "Mulet", "Moustache", "Paillettes", "Boule", "Néon",
  "Tourne", "Platine", "Cassette", "Jukebox", "Flipper", "Polaroid", "Bigoudi", "Brushing", "Choucroute", "Tartine", "Croissant", "Meringue",
  "Caramel", "Praliné", "Bretzel", "Muesli", "Sirop", "Grenadine", "Limonade", "Ovo", "Cenovis", "Biscôme", "Läckerli", "Zwieback"];
const SKIN_N = SKIN; // nombre d'options par trait (même liste que la loge)
// tenues assorties des bots (indices des listes de public/avatar.js) :
// haut 0 orange 1 moutarde 2 sarcelle 3 brique 4 olive 5 violet 6 marine 7 crème · tenue 0 uni 1 rayures 2 grand col 3 col roulé 4 costume 5 robe disco 6 survêtement 7 hawaïenne
// bas 0 brun 1 marine 2 fauve 3 moutarde 4 crème 5 brique · chapeau 0 aucun 1 casquette 2 haut-de-forme 3 bonnet 4 cowboy 5 bandeau
// lunettes 0 aucune 1 rondes 2 grandes 3 soleil · accessoire 0 aucun 1 nœud pap 2 boucles 3 collier · objet 1 pom-pom 2 ballon 3 drapeau suisse 9 fanion
const OUTFITS = [
  { top: 5, pattern: 5, pants: 4, hat: 0, glasses: 2, extra: 2, held: 1 },  // reine du disco
  { top: 0, pattern: 5, pants: 3, hat: 5, glasses: 0, extra: 2, held: 1 },  // danseuse
  { top: 3, pattern: 4, pants: 0, hat: 2, glasses: 0, extra: 1, held: 0 },  // showman
  { top: 6, pattern: 4, pants: 1, hat: 0, glasses: 0, extra: 1, held: 0 },  // soirée de gala
  { top: 2, pattern: 6, pants: 1, hat: 5, glasses: 0, extra: 0, held: 2 },  // sportif
  { top: 0, pattern: 7, pants: 4, hat: 1, glasses: 3, extra: 0, held: 0 },  // touriste
  { top: 3, pattern: 0, pants: 1, hat: 4, glasses: 0, extra: 3, held: 0 },  // cowboy
  { top: 6, pattern: 3, pants: 2, hat: 0, glasses: 1, extra: 0, held: 0 },  // intello
  { top: 3, pattern: 3, pants: 2, hat: 0, glasses: 2, extra: 0, held: 0 },  // velours côtelé
  { top: 4, pattern: 2, pants: 2, hat: 5, glasses: 1, extra: 3, held: 0 },  // hippie
  { top: 7, pattern: 1, pants: 5, hat: 3, glasses: 0, extra: 0, held: 3 },  // supporter suisse
  { top: 4, pattern: 1, pants: 0, hat: 3, glasses: 0, extra: 0, held: 9 },  // montagnard
  { top: 1, pattern: 2, pants: 0, hat: 0, glasses: 0, extra: 1, held: 0 },  // moutarde chic
  { top: 2, pattern: 1, pants: 3, hat: 1, glasses: 3, extra: 0, held: 0 },  // néon
  { top: 7, pattern: 0, pants: 0, hat: 0, glasses: 1, extra: 3, held: 0 },  // sépia
];
const pickW = w => { let x = crypto.randomInt(w.reduce((a, b) => a + b, 0)); for (let i = 0; i < w.length; i++) { if ((x -= w[i]) < 0) return i; } return 0; };
function botSkin() {
  const o = OUTFITS[crypto.randomInt(OUTFITS.length)], s = { ...o };
  s.body = crypto.randomInt(SKIN_N.body); s.tone = crypto.randomInt(SKIN_N.tone); s.face = crypto.randomInt(SKIN_N.face);
  s.hair = crypto.randomInt(SKIN_N.hair);
  s.hairCol = pickW([5, 5, 4, 3, 2, 2, 2, o.top === 2 ? 2 : 0]); // couleurs naturelles surtout ; sarcelle seulement avec la tenue néon
  s.beard = pickW([6, 2, 1, 1]);
  if (crypto.randomInt(3)) s.held = 0; // l'objet de la tenue n'est sorti qu'une fois sur trois
  for (const [k, v] of LOCKS) if (s[k] === v) s[k] = 0;
  return s;
}
// équipes : chaque joueur choisit la sienne ; par défaut, la moins nombreuse
function smallestTeam(r) {
  if (!r.opts.teams) return null;
  const n = Array(r.opts.teams).fill(0); seated(r).forEach(s => { if (s.team != null && s.team < r.opts.teams) n[s.team]++; });
  return n.indexOf(Math.min(...n));
}
function fixTeams(r, all) { // changement du nombre d'équipes : on garde les choix encore valables (all : on redistribue tout le monde)
  if (!r.opts.teams) { seated(r).forEach(s => { s.team = null; }); return; }
  if (all) { shuffle(seated(r)).forEach((s, i) => { s.team = i % r.opts.teams; }); return; }
  seated(r).forEach(s => { if (s.team == null || s.team >= r.opts.teams) { s.team = null; s.team = smallestTeam(r); } });
}
function addBots(r, n) {
  const free = []; for (let i = 0; i < openSeats(r); i++) if (!r.seats[i]) free.push(i);
  const used = new Set(seated(r).map(s => norm(s.name)));
  for (const i of shuffle(free).slice(0, n)) {
    let name; do { name = "Bot " + BOT_NAMES[crypto.randomInt(BOT_NAMES.length)] + (crypto.randomInt(3) ? "" : " " + (crypto.randomInt(90) + 10)); } while (used.has(norm(name)));
    used.add(norm(name));
    // niveau : chance de trouver la bonne réponse, entre 35 % et 85 %
    r.seats[i] = { id: "bot-" + crypto.randomBytes(5).toString("hex"), name, skin: botSkin(), sign: "", bot: true, skill: 0.35 + Math.random() * 0.5, h: 3, choice: -1, lost: false, team: smallestTeam(r) };
  }
}
function botsAnswer(r) {
  const round = r.round, think = r.thinkMs * MS;
  for (const s of seated(r)) {
    if (!s.bot || s.h <= 0 || Math.random() < 0.06) continue; // de temps en temps, un bot oublie de répondre
    const right = Math.random() < s.skill, wrong = r.opts4.map((_, i) => i).filter(i => i !== r.correct);
    setTimeout(() => {
      if (r.phase !== "q" || r.round !== round || s.h <= 0) return;
      if (r.kind === "rank") { s.order = right ? r.rankOrder.slice() : shuffle([0, 1, 2, 3]); s.choice = 0; }
      else s.choice = right ? r.correct : wrong[crypto.randomInt(wrong.length)];
      s.at = Math.max(1, Date.now() - r.qStart); hurry(r); broadcast(r);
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
  const before = seated(r).filter(s => s.h > 0), M = r.opts.marathon;
  teamVote(r, before);
  const span = Math.max(1, r.thinkMs * MS);
  before.forEach(s => {
    const right = isRight(r, s);
    s.nq = (s.nq || 0) + (s.skip ? 0 : 1); s.okq = (s.okq || 0) + (right && !s.skip ? 1 : 0); // forme du soir (cotes des paris)
    if (s.skip) { // joker : compte comme une bonne réponse (série, cœur bonus, paris), sans toucher au taux de réussite de la fiche joueur
      s.lost = false; s.run = (s.run || 0) + 1; if (s.st) s.st.best = Math.max(s.st.best, s.run);
      s.streak = (s.streak || 0) + 1;
      if (r.opts.bonusHeart && s.streak >= 3 && s.h < 3) { s.h++; s.streak = 0; s.bonus = true; }
      return;
    }
    s.lost = !right;
    if (s.st) { // statistiques de la fiche joueur
      s.st.n++; if (right) s.st.ok++;
      const c = s.st.cats[r.cur[0]] || (s.st.cats[r.cur[0]] = [0, 0]); c[1]++; if (right) c[0]++;
    }
    s.run = right ? (s.run || 0) + 1 : 0; if (s.st) s.st.best = Math.max(s.st.best, s.run);
    if (M) { // marathon : 10 points par bonne réponse + jusqu'à 5 points de vitesse, pas de cœur perdu
      const tp = r.opts.teams && s.team != null ? r.tpick[s.team] : undefined, at = tp ? tp.at : s.at; // en équipes : vitesse du choix commun
      s.gain = right ? 10 + Math.round(5 * Math.max(0, 1 - at / span)) : 0; s.score = (s.score || 0) + s.gain;
      return;
    }
    if (s.lost) { s.h--; s.streak = 0; s.hurt = true; } else s.streak = (s.streak || 0) + 1;
    // cœur bonus (option) : 3 bonnes réponses d'affilée rendent un cœur, sans dépasser 3
    if (r.opts.bonusHeart && s.streak >= 3 && s.h < 3) { s.h++; s.streak = 0; s.bonus = true; }
  });
  // score d'équipe : une seule fois par question, le gain du choix commun
  if (M && r.opts.teams) { r.tscore = r.tscore || []; for (let k = 0; k < r.opts.teams; k++) { const m = before.find(s => s.team === k && !s.skip); if (m) r.tscore[k] = (r.tscore[k] || 0) + (m.gain || 0); } }
  // prime de vitesse : le plus rapide à bien répondre est mis en avant (projecteur)
  const quick = before.filter(s => !s.skip && ownRight(r, s) && s.at > 0).sort((a, b) => a.at - b.at)[0];
  if (quick) { r.fastest = { seat: r.seats.indexOf(quick), name: quick.name, ms: Math.round(quick.at / MS) }; if (quick.st) quick.st.fast++; }
  // paris des éliminés : on règle les mises de cette question
  { const voters = before, okN = voters.filter(s => s.skip || isRight(r, s)).length, found = okN * 2 > voters.length; // joker = bonne réponse
    for (const b of r.bank.values()) {
      const bet = b.bet; if (!bet || bet.round !== r.round) continue;
      let win;
      if (bet.kind === "player" || bet.kind === "eject") { const t = seated(r).find(x => x.id === bet.target); if (!t) { b.bal += bet.stake; b.last = { refund: true }; continue; } const ok = t.skip || isRight(r, t); win = bet.kind === "eject" ? !ok : ok; } // joker = bonne réponse
      else if (bet.kind === "ans") win = bet.i === r.correct;
      else win = bet.side === found;
      const gain = win ? Math.round(bet.stake * bet.odds) : 0; b.bal += gain; b.last = { win, gain, stake: bet.stake };
    } }
  // récapitulatif de l'émission (affiché au générique)
  r.history.push({ round: r.round, cat: r.cur[0], text: r.cur[1], answer: r.kind === "tf" ? (r.correct === 0 ? "Vrai : " : "Faux : ") + r.cur[2] : r.cur[2],
    ok: before.filter(s => s.skip || isRight(r, s)).length, n: before.length, // joker = bonne réponse
    out: M ? [] : before.filter(s => s.lost && s.h <= 0).map(s => s.name), fastest: quick ? quick.name : null, finale: !!r.finale });
  {
    const humans = before.filter(s => !s.bot && !s.skip); // les bots ne faussent pas les statistiques des questions
    if (r.qi >= 0) { STAT[r.qi].asked += humans.length; STAT[r.qi].ok += humans.filter(s => !s.lost).length; }
  }
  botsReact(r);
  if (M) {
    if (r.round >= MARATHON_Q) endMarathon(r, before);
    else if (auto(r) && !r.paused) { r.nextAt = Date.now() + AUTO_NEXT; schedule(r, AUTO_NEXT, () => { if (r.clients.size) challenge(r); }); }
    if (picking(r) && !r.over) openChoice(r);
    return;
  }
  let alive = before.filter(s => s.h > 0);
  // finale : les deux finalistes tombent ensemble → question d'estimation, le plus proche gagne
  if (r.finale && !alive.length && before.length === 2) {
    r.history[r.history.length - 1].out = [];
    before.forEach(s => { s.h = 1; }); // ils restent sur scène pendant le départage (à 0 cœur, ils disparaîtraient)
    r.estFor = before.map(s => s.id); r.nextAt = 0;
    schedule(r, 4000 * MS, () => startEst(r));
    return;
  }
  if (!alive.length && before.length > 1 && r.opts.tiebreak) { // départage (option) : tout le monde tombe en même temps → on repart à 1 cœur
    before.forEach(s => { s.h = 1; }); alive = before; r.tie = true;
  }
  before.filter(s => s.h <= 0).forEach(s => r.elim.push({ id: s.id, name: s.name, skin: s.skin, round: r.round }));
  // équipes (option) : quand tous les survivants sont de la même équipe, elle gagne
  const teamOver = r.opts.teams && alive.length > 1 && new Set(alive.map(s => s.team)).size === 1;
  if (alive.length <= 1 || teamOver) {
    const w = alive.length ? alive : before;
    r.over = true; r.winners = w.map(s => ({ id: s.id, name: s.name, skin: s.skin }));
    r.winTeam = r.opts.teams && new Set(w.map(s => s.team)).size === 1 ? w[0].team : -1;
    r.elim = r.elim.filter(e => !r.winners.some(w => w.id === e.id));
    r.nextAt = 0; schedule(r, LAST_REVEAL, () => finish(r)); return; // on montre d'abord la réponse de la dernière question, puis le podium
  } else {
    if (picking(r)) openChoice(r);
    // pilote automatique : seulement si quelqu un regarde encore (sinon une salle vide tournerait à l infini)
    if (auto(r) && !r.paused) { r.nextAt = Date.now() + AUTO_NEXT; schedule(r, AUTO_NEXT, () => { if (r.clients.size) challenge(r); }); }
  }
}
function startEst(r) {
  const q = ESTIM[crypto.randomInt(ESTIM.length)];
  r.phase = "est"; r.est = { q, deadline: Date.now() + EST_THINK * 1000 * MS, answers: new Map(), result: null };
  for (const id of r.estFor) { const s = seated(r).find(x => x.id === id); // les bots tentent une estimation plus ou moins juste
    if (s && s.bot) setTimeout(() => { if (r.est && !r.est.result) { r.est.answers.set(id, Math.round(q[1] * (0.6 + Math.random() * 0.8))); broadcast(r); } }, (2000 + Math.random() * 8000) * MS); }
  schedule(r, (EST_THINK * 1000 + 300) * MS, () => endEst(r));
}
function endEst(r) {
  if (r.phase !== "est" || r.est.result) return;
  const q = r.est.q, players = r.estFor.map(id => seated(r).find(x => x.id === id)).filter(Boolean);
  const vals = players.map(s => { const v = r.est.answers.get(s.id); return { s, v: v == null ? null : v, diff: v == null ? Infinity : Math.abs(v - q[1]) }; });
  const best = Math.min(...vals.map(x => x.diff)), win = vals.filter(x => x.diff === best).map(x => x.s);
  r.est.result = { answer: q[1], values: vals.map(x => ({ name: x.s.name, v: x.v })) };
  r.history.push({ round: r.round, cat: "Départage", text: q[0], answer: q[1].toLocaleString("fr-CH") + (q[2] ? " " + q[2] : ""), ok: win.length, n: players.length, out: [], fastest: null, finale: true, est: true });
  players.filter(s => !win.includes(s)).forEach(s => { s.h = 0; r.elim.push({ id: s.id, name: s.name, skin: s.skin, round: r.round }); });
  r.over = true; r.winners = win.map(s => ({ id: s.id, name: s.name, skin: s.skin }));
  schedule(r, END_DELAY * 1.6, () => finish(r));
}
const teamScore = (r, k) => (r.tscore && r.tscore[k]) || 0; // points gagnés par le choix commun de l'équipe, une fois par question
function endMarathon(r, players) { // fin du marathon : le meilleur score gagne (ou la meilleure équipe, à la moyenne de ses membres)
  const sc = s => s.score || 0;
  let win;
  if (r.opts.teams) {
    const tot = Array.from({ length: r.opts.teams }, (_, k) => teamScore(r, k));
    r.winTeam = tot.indexOf(Math.max(...tot)); win = players.filter(s => s.team === r.winTeam);
  } else { const top = Math.max(...players.map(sc)); win = players.filter(s => sc(s) === top); }
  r.over = true; r.winners = win.map(s => ({ id: s.id, name: s.name, skin: s.skin, score: sc(s) }));
  r.elim = players.filter(s => !win.includes(s)).sort((a, b) => sc(a) - sc(b)).map(s => ({ id: s.id, name: s.name, skin: s.skin, round: null, score: sc(s) }));
  r.nextAt = 0; schedule(r, LAST_REVEAL, () => finish(r)); // la réponse de la dernière question d'abord, puis le podium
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
  // fiche joueur : chaque candidat connecté reçoit un nouveau jeton signé avec ses statistiques à jour (et ses nouveaux badges)
  const won = new Set(r.winners.map(w => w.id)), solo = r.winners.length === 1 || r.winTeam >= 0, done = new Map();
  for (const c of r.clients) {
    const e = r.stats.get(c.user.id); if (!e) continue;
    if (!done.has(c.user.id)) {
      const st = c.user.st, had = new Set(badgesOf(st)), seat = e.seat, win = won.has(c.user.id) && solo;
      st.played++; st.ok += e.ok; st.n += e.n; st.fast += e.fast; st.jok += e.jok; st.best = Math.max(st.best, e.best);
      for (const [k, [a, b]] of Object.entries(e.cats)) { const x = st.cats[k] || (st.cats[k] = [0, 0]); x[0] += a; x[1] += b; }
      if (win) {
        st.wins++;
        if (r.opts.marathon) st.mwin++;
        else { if (!seat.hurt) st.flaw++; if (seat.h === 1) st.clutch++; }
      }
      const gained = badgesOf(st).filter(b => !had.has(b)).map(b => BADGE_INFO.find(x => x.id === b));
      done.set(c.user.id, { st, msg: { reward: sign({ id: c.user.id, name: c.user.name, sign: c.user.sign, wins: st.wins, st, skin: c.user.skin, exp: Date.now() + 90 * 864e5 }), badges: gained, win } });
    }
    const d = done.get(c.user.id); c.user.st = d.st; c.user.wins = d.st.wins; send(c, d.msg);
  }
  const tot = r.elim.length + r.winners.length;
  console.log(JSON.stringify({ evt: "fin", salle: r.code, joueurs: tot, manches: r.round, themes: r.cats.length, auto: r.autoHost }));
  if (r.autoHost) schedule(r, AUTO_AGAIN, () => hostAction(r, "again", {})); // après le générique, nouveau plateau
}
function resetSeats(r) { // début d'émission : cœurs, joker, séries, score et statistiques remis à zéro
  seated(r).forEach(s => {
    Object.assign(s, { h: 3, choice: -1, lost: false, jokerUsed: false, streak: 0, run: 0, score: 0, gain: 0, hurt: false, skip: false, bonus: false });
    s.st = s.bot ? null : { n: 0, ok: 0, fast: 0, jok: 0, best: 0, cats: {} };
    if (s.st) Object.defineProperty(s.st, "seat", { value: s, enumerable: false });
  });
}
function hostAction(r, t, m) {
  // pause (pilote automatique) : la question en cours se termine, puis plus rien ne s'enchaîne jusqu'à la reprise
  if (t === "pause" && ["wait", "ann", "q", "rev"].includes(r.phase) && !r.over && auto(r)) {
    r.paused = !r.paused;
    if (r.paused && (r.phase === "rev" || r.phase === "wait")) { clearTimeout(r.timer); r.nextAt = 0; }
    if (!r.paused && (r.phase === "rev" || r.phase === "wait")) { r.nextAt = Date.now() + 3000 * MS; schedule(r, 3000 * MS, () => { if (r.clients.size) challenge(r); }); }
    return;
  }
  if (t === "levels" && r.phase === "lobby" && Array.isArray(m.levels)) {
    const l = [...new Set(m.levels.filter(x => [1, 2, 3].includes(x)))].sort();
    if (l.length) r.levels = l;
  } else if (t === "cats" && r.phase === "lobby" && Array.isArray(m.cats)) {
    const c = [...new Set(m.cats.filter(x => CAT_NAMES.has(x)))];
    if (c.length) r.cats = c;
  } else if (t === "opts" && r.phase === "lobby" && m.opts && typeof m.opts === "object") {
    const o = m.opts, R = r.opts;
    if ([10, 15, 20, 30].includes(o.think)) R.think = o.think; // 30 s : mode blind test
    if ([3, 5, 8].includes(o.rows)) { R.rows = o.rows; r.seats.forEach((s, i) => { if (s && i >= openSeats(r)) r.seats[i] = null; }); }
    if (["off", "host", "vote", "random"].includes(o.pickMode)) R.pickMode = o.pickMode;
    for (const k of ["auto", "tiebreak", "priv", "joker", "bonusHeart", "tf", "marathon", "progressive", "images", "noOq", "tuneLong"]) if (typeof o[k] === "boolean") R[k] = o[k];
    if ([0, 2, 3, 4].includes(o.teams) && o.teams !== R.teams) { R.teams = o.teams; fixTeams(r); }
    if (r.autoHost) { R.auto = true; if (R.pickMode === "host") R.pickMode = "vote"; } // sans présentateur humain : vote ou candidat au hasard
  } else if (t === "start" && r.phase === "lobby" && r.autoHost && seated(r).length < MIN) {
    return;
  } else if (t === "bots" && r.phase === "lobby") {
    if (m.n === "clear") r.seats.forEach((s, i) => { if (s && s.bot) r.seats[i] = null; });
    else addBots(r, m.n === "fill" ? SEATS : Math.max(0, Math.min(SEATS, +m.n || 0)));
  } else if (t === "kick" && r.phase === "lobby" && Number.isInteger(m.seat) && r.seats[m.seat]) {
    r.kicked.add(r.seats[m.seat].id); r.seats[m.seat] = null;
  } else if (t === "start" && r.phase === "lobby" && seated(r).length >= MIN) {
    clearTimeout(r.startTimer); r.startAt = 0;
    r.lineup = r.seats.slice(); // composition du plateau au départ, pour la remettre en place à l'émission suivante
    r.catHist = [];
    r.tscore = [];
    resetSeats(r);
    if (r.opts.teams && new Set(seated(r).map(s => s.team)).size < 2) fixTeams(r, true); // il faut au moins deux équipes
    r.stats = new Map(seated(r).filter(s => !s.bot).map(s => [s.id, s.st]));
    r.cast = seated(r).map(s => ({ id: s.id, name: s.name }));
    r.winTeam = -1; r.kind = "qcm"; r.paused = false; r.history = []; r.bank = new Map(); r.repecheN = new Map(); r.repeche = null; r.finale = false; r.finaleAnnounced = false; r.est = null; r.estFor = []; r.voteTurn = -1;
    for (const c of r.clients) { const g = c.user; if (g && r.gamblers.has(g.id) && !seated(r).some(s => s.id === g.id) && !r.bank.has(g.id)) r.bank.set(g.id, { name: g.name, bal: BANK0, bet: null, seat: -1, skin: g.skin, sign: g.sign, team: 0, st: g.st }); } // parieurs dès le départ
    r.round = 0; r.out.clear(); r.winners = []; r.elim = []; r.burnt.clear(); r.over = false; r.tie = false; r.phase = "wait";
    r.catChoices = null; if (picking(r)) openChoice(r);
    if (auto(r)) schedule(r, 6000 * MS, () => challenge(r)); // laisse passer le générique d'ouverture
  } else if (t === "challenge") {
    const cat = r.opts.pickMode === "host" && typeof m.cat === "string" && r.catChoices && r.catChoices.includes(m.cat) ? m.cat : null; // sinon : vote, candidat désigné ou hasard
    challenge(r, cat);
  } else if (t === "again" && r.phase === "end") {
    // fin de partie : tous les bots quittent le plateau ; les humains encore là retrouvent leur siège (éliminés compris)
    r.seats.forEach((s, i) => { if (s && s.bot) r.seats[i] = null; });
    if (r.lineup) { const online = new Set([...r.clients].map(c => c.user && c.user.id));
      r.lineup.forEach((p, i) => { if (!p || p.bot || r.seats[i] || r.kicked.has(p.id) || !online.has(p.id) || seated(r).some(x => x.id === p.id)) return; r.seats[i] = p; }); }
    clearTimeout(r.timer); resetSeats(r); r.winTeam = -1; r.paused = false; r.history = []; r.bank = new Map(); r.repecheN = new Map(); r.repeche = null; r.tscore = []; r.catHist = []; r.finale = false; r.est = null;
    r.out.clear(); r.over = false; r.winners = []; r.elim = []; r.burnt.clear(); r.round = 0; r.catChoices = null; r.phase = "lobby";
    autoStartCheck(r);
  }
}

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on("upgrade", (req, sock, head) => {
  const s = req.url.split("?")[0] === "/ws" && req.headers.origin === ORIGIN && verify(tokenOf(req));
  if (!s) { sock.write("HTTP/1.1 401 Unauthorized\r\n\r\n"); return sock.destroy(); }
  wss.handleUpgrade(req, sock, head, ws => { const st = normStats(s); ws.user = { id: s.id, name: s.name, sign: s.sign || "", wins: st.wins, st, skin: cleanSkin(s.skin, st) }; wss.emit("connection", ws); });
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
    if (m.t === "quick" && Number.isInteger(m.i) && m.i >= 0 && m.i < QUICK_N) { // messages rapides prédéfinis
      const now = Date.now(); if (ws.lastEmote && now - ws.lastEmote < 1200) return; ws.lastEmote = now;
      const i = r.seats.findIndex(s => s && s.id === u.id);
      if (i >= 0) for (const c of r.clients) send(c, { quick: { seat: i, i: m.i } });
      return;
    }
    if (m.t === "report" && r.phase === "rev" && r.cur) { // signalement d'une question douteuse : visible dans les journaux du serveur
      if (ws.reported === r.qi) return; ws.reported = r.qi;
      console.log(JSON.stringify({ evt: "signalement", question: r.cur[1] + (isPic(r.cur) ? " [image]" : ""), reponse: r.cur[2], par: u.name, note: String(m.note || "").slice(0, 140) }));
      return send(ws, { toast: "Merci, la question est signalée." });
    }
    const host = r.host.id === u.id;
    if (host) { hostAction(r, m.t, m); return broadcast(r); }
    // partie automatique : le créateur règle thèmes et options, retire un joueur ou lance tout de suite
    if (r.autoHost && u.id === r.owner && ["cats", "levels", "opts", "kick", "start", "bots", "pause", "again"].includes(m.t)) { hostAction(r, m.t, m); autoStartCheck(r); return broadcast(r); }
    if (m.t === "sit" && r.phase === "lobby" && !r.out.has(u.id)) {
      if (r.kicked.has(u.id)) return send(ws, { err: "Le présentateur t’a retiré de ce plateau." });
      const i = +m.seat;
      if (Number.isInteger(i) && i >= 0 && i < openSeats(r) && !r.seats[i]) {
        const taken = norm(u.name), clash = seated(r).some(s => s.id !== u.id && norm(s.name) === taken) || norm(r.host.name) === taken;
        if (clash) return send(ws, { err: "Ce pseudo est déjà pris dans cette salle. Change-le depuis l’accueil." });
        const j = r.seats.findIndex(s => s && s.id === u.id);
        const s = j >= 0 ? r.seats[j] : { id: u.id, name: u.name, skin: u.skin, sign: u.sign, h: 3, choice: -1, lost: false, team: smallestTeam(r) };
        if (j >= 0) r.seats[j] = null;
        r.seats[i] = s; r.gamblers.delete(u.id);
      }
      autoStartCheck(r); return broadcast(r);
    }
    if ((m.t === "vote" || m.t === "pickcat") && r.catChoices && (r.phase === "wait" || r.phase === "rev") && r.catChoices.includes(m.cat)) {
      const s = r.seats.find(x => x && x.id === u.id);
      if (m.t === "vote" && r.opts.pickMode === "vote" && s && s.h > 0 && !s.bot && (r.voteTeam == null || s.team === r.voteTeam)) { r.votes.set(u.id, m.cat); broadcast(r); }
      if (m.t === "pickcat" && r.opts.pickMode === "random" && r.picker === u.id) { r.pickedCat = m.cat; broadcast(r); }
      return;
    }
    if (m.t === "team" && r.phase === "lobby" && r.opts.teams) { // chacun choisit son équipe
      const s = r.seats.find(x => x && x.id === u.id), k = +m.team;
      if (s && Number.isInteger(k) && k >= 0 && k < r.opts.teams) { s.team = k; broadcast(r); }
      return;
    }
    if (m.t === "gambler" && r.phase === "lobby") { // astuce cachée : on suit l'émission en parieur dès le départ
      if (r.gamblers.has(u.id)) { r.gamblers.delete(u.id); send(ws, { toast: "Mode parieur annulé." }); }
      else { r.gamblers.add(u.id); const j = r.seats.findIndex(s => s && s.id === u.id); if (j >= 0) r.seats[j] = null; send(ws, { toast: "Mode parieur : tu suivras l’émission depuis les gradins avec " + BANK0 + " bucks." }); }
      autoStartCheck(r); return broadcast(r);
    }
    if (m.t === "stand" && r.phase === "lobby") { const j = r.seats.findIndex(s => s && s.id === u.id); if (j >= 0) r.seats[j] = null; autoStartCheck(r); return broadcast(r); }
    // joker : une fois par émission, passer la question en cours sans perdre de cœur (tant qu'on n'a pas répondu)
    if (m.t === "joker" && r.phase === "q" && Date.now() <= r.deadline && r.opts.joker && !r.opts.marathon) { // pas de joker en marathon
      const s = r.seats.find(x => x && x.id === u.id);
      if (s && s.h > 0 && !s.jokerUsed) { s.jokerUsed = true; s.skip = true; s.choice = -1; if (s.st) s.st.jok++; hurry(r); broadcast(r); } // possible même après avoir répondu : la réponse est annulée
      return;
    }
    if ((m.t === "bet" || m.t === "unbet") && r.bank.has(u.id)) { // pari d'un éliminé : sur un candidat, la majorité ou une réponse ; modifiable tant que c'est ouvert
      const b = r.bank.get(u.id), stake = Math.floor(+m.stake), old = b.bet && b.bet.round === r.round ? b.bet : null, avail = b.bal + (old ? old.stake : 0);
      if (r.opts.marathon || !(r.phase === "ann" || (r.phase === "q" && Date.now() <= r.deadline))) return;
      if (m.t === "unbet") { if (old) { b.bal = avail; b.bet = null; } return send(ws, { state: view(r, u.id) }); }
      if (!(stake > 0 && stake <= avail)) return;
      if (m.kind === "player" || m.kind === "eject") { const t = r.seats[+m.seat]; if (!t || t.h <= 0 || (m.kind === "eject" && t.h !== 1)) return; b.bet = { round: r.round, kind: m.kind, target: t.id, seat: +m.seat, name: t.name, stake, odds: m.kind === "eject" ? ejectOdds(r, t) : oddsFor(r, t) }; }
      else if (m.kind === "ans" && r.phase === "q" && ansOdds(r) && Number.isInteger(m.i) && m.i >= 0 && m.i < r.opts4.length) b.bet = { round: r.round, kind: "ans", i: m.i, label: r.opts4[m.i], stake, odds: ansOdds(r) };
      else if (m.kind === "maj" && typeof m.side === "boolean") { const o = majOdds(r); b.bet = { round: r.round, kind: "maj", side: m.side, stake, odds: m.side ? o.yes : o.no }; }
      else return;
      b.bal = avail - stake; return send(ws, { state: view(r, u.id) });
    }
    if (m.t === "est" && r.phase === "est" && r.est && !r.est.result && r.estFor.includes(u.id) && Date.now() <= r.est.deadline && Number.isFinite(+m.v)) {
      r.est.answers.set(u.id, Math.round(+m.v)); return broadcast(r);
    }
    if (m.t === "answer" && r.phase === "q" && Date.now() <= r.deadline && r.kind === "rank" && Array.isArray(m.order)) { // classement : l'ordre complet
      const s = r.seats.find(x => x && x.id === u.id), o = m.order.map(Number);
      if (s && s.h > 0 && !s.skip && o.length === 4 && [0, 1, 2, 3].every(k => o.includes(k))) { s.order = o; s.choice = 0; s.at = Math.max(1, Date.now() - r.qStart); hurry(r); broadcast(r); }
      return;
    }
    if (m.t === "answer" && r.phase === "q" && Date.now() <= r.deadline) {
      const s = r.seats.find(x => x && x.id === u.id), i = +m.i;
      if (s && s.h > 0 && !s.skip && Number.isInteger(i) && i >= 0 && i < r.opts4.length) { s.choice = i; s.at = Math.max(1, Date.now() - r.qStart); hurry(r); broadcast(r); }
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
