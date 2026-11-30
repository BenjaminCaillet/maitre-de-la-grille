// Tests de la logique de partie : de vraies connexions WebSocket contre le serveur, délais accélérés (TEST_FAST).
// Lancer : npm test
process.env.TEST_FAST = "1"; process.env.SESSION_SECRET = "test-secret"; process.env.MIN_PLAYERS = "2";
process.env.PORT = "3999"; process.env.BASE_URL = "http://localhost:3999";
const test = require("node:test"), assert = require("node:assert/strict");
const WebSocket = require("ws");
const { server, rooms, wss, sign, ORIGIN } = require("../server.js");

const tok = (id, name, extra = {}) => sign({ id, name, sign: "", wins: 0, skin: {}, exp: Date.now() + 864e5, ...extra });
function client(id, name, extra) {
  const ws = new WebSocket("ws://localhost:3999/ws?t=" + encodeURIComponent(tok(id, name, extra)), { origin: ORIGIN });
  const c = { ws, state: null, msgs: [], send: o => ws.send(JSON.stringify(o)) };
  ws.on("message", d => { const m = JSON.parse(d); c.msgs.push(m); if (m.state) c.state = m.state; });
  c.open = new Promise(r => ws.on("open", r));
  c.until = (pred, ms = 4000) => new Promise((res, rej) => {
    const t0 = Date.now(), iv = setInterval(() => { if (c.state && pred(c.state)) { clearInterval(iv); res(c.state); } else if (Date.now() - t0 > ms) { clearInterval(iv); rej(new Error("délai dépassé, phase=" + (c.state && c.state.phase))); } }, 10);
  });
  return c;
}
async function setup(n, opts) {
  const host = client("h" + Math.random(), "Hote"); await host.open;
  host.send({ t: "create" }); const s0 = await host.until(s => s.code);
  if (opts) host.send({ t: "opts", opts });
  const players = [];
  for (let i = 0; i < n; i++) { const p = client("p" + i + Math.random(), "Joueur" + i); await p.open; p.send({ t: "join", code: s0.code }); p.send({ t: "sit", seat: i }); players.push(p); }
  await host.until(s => s.count === n);
  return { host, players, code: s0.code, room: rooms.get(s0.code) };
}
const close = cs => cs.forEach(c => c.ws.close());

test.before(() => new Promise(r => server.listen(3999, r)));
// fermeture propre (sans process.exit, qui masquerait un échec)
test.after(() => new Promise(r => { for (const room of rooms.values()) { clearTimeout(room.timer); clearTimeout(room.hostTimer); clearTimeout(room.startTimer); } for (const c of wss.clients) c.terminate(); server.close(r); server.closeAllConnections(); }));

test("connexion : pseudo invalide refusé, pseudo correct accepté", async () => {
  const bad = await fetch("http://localhost:3999/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "x" }) });
  assert.equal(bad.status, 400);
  const rude = await fetch("http://localhost:3999/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Connard" }) });
  assert.equal(rude.status, 400);
  const ok = await fetch("http://localhost:3999/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Gérard", skin: { hat: 6 } }) });
  const j = await ok.json(); assert.equal(ok.status, 200); assert.equal(j.me.name, "Gérard");
  assert.equal(j.me.skin.hat, 0, "la couronne est refusée sans victoire");
});

test("partie complète : cœurs, éjection, gagnant, classement, couronne", async () => {
  const { host, players: [a, b], room } = await setup(2);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let round = 1; round <= 3; round++) {
    host.send({ t: "challenge" }); await a.until(s => s.phase === "q" && s.round === round);
    a.send({ t: "answer", i: room.correct }); // A répond juste, B ne répond pas
    const s = await host.until(s => s.phase === "rev" || s.phase === "end");
    const hb = s.seats.find(x => x && x.name === "Joueur1");
    assert.equal(hb.h, 3 - round, "B perd un cœur par silence");
  }
  const end = await host.until(s => s.phase === "end");
  assert.deepEqual(end.winners.map(w => w.name), ["Joueur0"]);
  assert.deepEqual(end.ranking.map(r => r.name), ["Joueur0", "Joueur1"]);
  assert.equal(end.ranking[1].round, 3);
  assert.equal(end.tally[0].name, "Joueur0");
  assert.ok(a.msgs.some(m => m.reward), "le gagnant reçoit un jeton avec la couronne");
  host.send({ t: "again" }); const lob = await host.until(s => s.phase === "lobby");
  assert.equal(lob.count, 2); assert.ok(lob.seats.filter(Boolean).every(s => s.h === 3));
  close([host, a, b]);
});

test("une question déjà posée ne revient pas dans la salle", async () => {
  const { host, players, room } = await setup(2, { tiebreak: true });
  host.send({ t: "cats", cats: ["Mythologie"] }); await host.until(s => s.cats.length === 1);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const asked = [];
  for (let i = 0; i < 6; i++) {
    host.send({ t: "challenge" }); await host.until(s => s.phase === "q" && s.round === i + 1);
    asked.push(room.qi); players.forEach(p => p.send({ t: "answer", i: room.correct }));
    await host.until(s => s.phase === "rev");
  }
  assert.equal(new Set(asked).size, asked.length);
  close([host, ...players]);
});

test("départage (option) : si tout le monde tombe ensemble, chacun repart à 1 cœur", async () => {
  const { host, players, room } = await setup(2, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 3; i++) { host.send({ t: "challenge" }); await host.until(s => s.phase === "q" && s.round === i); await host.until(s => s.phase === "rev"); }
  const s = host.state;
  assert.equal(s.tie, true); assert.equal(s.winners.length, 0);
  assert.ok(s.seats.filter(Boolean).every(x => x.h === 1));
  close([host, ...players]);
});

test("sans départage, une chute simultanée donne une égalité", async () => {
  const { host, players } = await setup(2);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 3; i++) { host.send({ t: "challenge" }); await host.until(s => s.phase === "q" && s.round === i); await host.until(s => s.phase === "rev" || s.phase === "end"); }
  const end = await host.until(s => s.phase === "end");
  assert.equal(end.winners.length, 2);
  close([host, ...players]);
});

test("présentateur : retirer un joueur, salle privée, rangées fermées", async () => {
  const { host, players: [a, b], code } = await setup(2, { priv: true, rows: 3 });
  host.send({ t: "kick", seat: 1 }); await host.until(s => s.count === 1);
  b.send({ t: "sit", seat: 5 }); await new Promise(r => setTimeout(r, 100));
  assert.ok(b.msgs.some(m => m.err), "le joueur retiré ne peut pas se rasseoir");
  a.send({ t: "sit", seat: 70 }); await new Promise(r => setTimeout(r, 100));
  assert.equal(host.state.seats[70], null, "siège d'une rangée fermée refusé");
  const v = client("v" + Math.random(), "Visiteur"); await v.open; v.send({ t: "list" });
  await new Promise(r => setTimeout(r, 100));
  assert.ok(!v.msgs.find(m => m.rooms).rooms.some(r => r.code === code), "salle privée absente de la liste");
  close([host, a, b, v]);
});

test("pilote automatique : les questions s'enchaînent sans le présentateur", async () => {
  const { host, players } = await setup(2, { auto: true });
  host.send({ t: "start" });
  await host.until(s => s.phase === "q" && s.round === 1);
  await host.until(s => s.round === 2, 6000);
  close([host, ...players]);
});

test("partie automatique : Gégé présente, le créateur joue, tout s'enchaîne jusqu'au nouveau plateau", async () => {
  const owner = client("o" + Math.random(), "Createur"); await owner.open;
  owner.send({ t: "create", auto: true });
  const s0 = await owner.until(s => s.code);
  assert.equal(s0.host.name, "Gégé"); assert.equal(s0.isHost, false); assert.equal(s0.isOwner, true); assert.ok(s0.allCats, "le créateur règle les thèmes");
  owner.send({ t: "opts", opts: { auto: false } }); // ne doit pas pouvoir couper le pilote automatique
  owner.send({ t: "sit", seat: 0 });
  await owner.until(s => s.mine === 0 && s.opts.auto === true && s.startAt === 0);
  const p = client("q" + Math.random(), "Invite"); await p.open; p.send({ t: "join", code: s0.code }); p.send({ t: "sit", seat: 1 });
  await owner.until(s => s.count === 2 && s.startAt > 0); // minimum atteint : compte à rebours
  p.send({ t: "stand" }); await owner.until(s => s.count === 1 && s.startAt === 0); // annulé s'il repart
  p.send({ t: "sit", seat: 1 });
  await owner.until(s => s.phase === "q", 4000); // démarre tout seul
  await owner.until(s => s.phase === "end", 15000); // personne ne répond : égalité au bout de 3 questions
  await owner.until(s => s.phase === "lobby" && s.count === 2, 4000); // nouveau plateau automatique
  close([owner, p]);
});

test("partie automatique : un autre joueur ne peut rien régler", async () => {
  const owner = client("o" + Math.random(), "Createur2"); await owner.open;
  owner.send({ t: "create", auto: true }); const s0 = await owner.until(s => s.code);
  const p = client("q" + Math.random(), "Invite2"); await p.open; p.send({ t: "join", code: s0.code });
  const ps = await p.until(s => s.code === s0.code);
  assert.equal(ps.canSet, false); assert.equal(ps.allCats, undefined);
  p.send({ t: "cats", cats: ["Sport"] }); p.send({ t: "start" }); await new Promise(r => setTimeout(r, 150));
  assert.equal(owner.state.cats.length, 20); assert.equal(owner.state.phase, "lobby");
  close([owner, p]);
});

test("partie automatique : une salle désertée ne relance pas d'émission", async () => {
  const owner = client("o" + Math.random(), "Createur3"); await owner.open;
  owner.send({ t: "create", auto: true }); const s0 = await owner.until(s => s.code);
  owner.send({ t: "sit", seat: 0 });
  const p = client("q" + Math.random(), "Invite3"); await p.open; p.send({ t: "join", code: s0.code }); p.send({ t: "sit", seat: 1 });
  await owner.until(s => s.phase === "end", 15000);
  close([owner, p]); // tout le monde part pendant le générique
  const room = rooms.get(s0.code);
  await new Promise(r => setTimeout(r, 1200)); // après le délai de « nouveau plateau »
  assert.equal(room.phase, "lobby"); assert.equal(room.startAt, 0, "pas de compte à rebours sans joueurs connectés");
});

test("bots : remplir la salle, une émission entière se joue toute seule, sans fausser les statistiques", async () => {
  const host = client("h" + Math.random(), "HoteBots"); await host.open;
  host.send({ t: "create" }); const s0 = await host.until(s => s.code);
  host.send({ t: "opts", opts: { auto: true } });
  host.send({ t: "bots", n: "fill" });
  const full = await host.until(s => s.count === 80);
  assert.ok(full.seats.every(s => s && s.bot), "80 bots installés");
  assert.equal(new Set(full.seats.map(s => s.name.toLowerCase())).size, 80, "pseudos de bots tous différents");
  const room = rooms.get(s0.code);
  host.send({ t: "start" });
  await host.until(s => s.phase === "q", 4000);
  await host.until(s => s.seats.some(x => x && x.answered), 3000); // les bots répondent
  await host.until(s => s.phase === "end", 60000);
  assert.ok(room.winners.length >= 1);
  host.send({ t: "again" }); await host.until(s => s.phase === "lobby");
  host.send({ t: "bots", n: "clear" }); await host.until(s => s.count === 0);
  close([host]);
});

test("difficulté : seules les questions du niveau choisi sont posées", async () => {
  const { host, players, room } = await setup(2, { tiebreak: true });
  host.send({ t: "levels", levels: [3] });
  const s = await host.until(s => s.levels.length === 1 && s.levels[0] === 3);
  assert.ok(s.poolSize > 50 && s.poolSize < 300, "pool difficile : " + s.poolSize);
  host.send({ t: "levels", levels: [] }); await new Promise(r => setTimeout(r, 100));
  assert.deepEqual(host.state.levels, [3], "on ne peut pas tout décocher");
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 4; i++) {
    host.send({ t: "challenge" }); const q = await host.until(s => s.phase === "q" && s.round === i);
    assert.equal(q.q.lvl, 3, "question de niveau difficile");
    players.forEach(p => p.send({ t: "answer", i: room.correct }));
    await host.until(s => s.phase === "rev");
  }
  close([host, ...players]);
});
