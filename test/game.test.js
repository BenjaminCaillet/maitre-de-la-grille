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
  // les questions de classement se répondent par un ordre, pas par un choix : on les écarte des tests génériques
  const cats = s0.allCats.map(c => c.name).filter(c => c !== "Classement");
  host.send({ t: "cats", cats }); await host.until(s => s.cats.length === cats.length);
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
  await owner.until(s => s.count === 2);
  await new Promise(r => setTimeout(r, 600)); assert.equal(owner.state.phase, "lobby", "pas de départ automatique");
  p.send({ t: "start" }); await new Promise(r => setTimeout(r, 100)); assert.equal(owner.state.phase, "lobby", "un invité ne peut pas lancer");
  owner.send({ t: "start" }); // c'est le créateur qui lance
  await owner.until(s => s.phase === "q", 4000);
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
  assert.equal(owner.state.cats.length, owner.state.catCount); assert.equal(owner.state.phase, "lobby");
  close([owner, p]);
});

test("partie automatique : une salle désertée ne relance pas d'émission", async () => {
  const owner = client("o" + Math.random(), "Createur3"); await owner.open;
  owner.send({ t: "create", auto: true }); const s0 = await owner.until(s => s.code);
  owner.send({ t: "sit", seat: 0 });
  const p = client("q" + Math.random(), "Invite3"); await p.open; p.send({ t: "join", code: s0.code }); p.send({ t: "sit", seat: 1 });
  await owner.until(s => s.count === 2); owner.send({ t: "start" });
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
  assert.ok(s.poolSize > 50 && s.poolSize < 8000, "pool difficile : " + s.poolSize);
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

// ---- options de jeu ajoutées ensuite ----
const answerAll = (ps, room, right = true) => ps.forEach(p => p.send({ t: "answer", i: right ? room.correct : (room.correct + 1) % room.opts4.length }));
async function round(host, i) { host.send({ t: "challenge" }); await host.until(s => s.phase === "q" && s.round === i); }

test("joker : passer la question sans perdre de cœur, une seule fois par émission", async () => {
  const { host, players: [a, b], room } = await setup(2, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  await round(host, 1);
  assert.equal(a.state.myJoker, true);
  a.send({ t: "joker" }); await a.until(s => s.seats[s.mine].skip === true);
  a.send({ t: "answer", i: 0 }); // une fois le joker joué, on ne peut plus répondre
  b.send({ t: "answer", i: room.correct });
  let s = await host.until(s => s.phase === "rev");
  assert.equal(s.seats[0].h, 3, "pas de cœur perdu avec le joker"); assert.equal(s.seats[0].lost, false);
  await round(host, 2);
  assert.equal(a.state.myJoker, false, "le joker est déjà utilisé");
  a.send({ t: "joker" }); await new Promise(r => setTimeout(r, 60));
  s = await host.until(s => s.phase === "rev");
  assert.equal(s.seats[0].h, 2, "deuxième question : le silence coûte un cœur");
  close([host, a, b]);
});

test("cœur bonus : 3 bonnes réponses d'affilée rendent un cœur", async () => {
  const { host, players: [a, b], room } = await setup(2, { bonusHeart: true, tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  await round(host, 1); answerAll([a], room, false); answerAll([b], room); await host.until(s => s.phase === "rev");
  assert.equal(host.state.seats[0].h, 2);
  for (let i = 2; i <= 4; i++) { await round(host, i); answerAll([a, b], room); await host.until(s => s.phase === "rev"); }
  assert.equal(host.state.seats[0].h, 3, "le cœur perdu est rendu"); assert.equal(host.state.seats[0].bonus, true);
  assert.equal(host.state.seats[1].h, 3, "jamais plus de 3 cœurs");
  close([host, a, b]);
});

test("vrai ou faux : une question sur 4, deux choix", async () => {
  const { host, players, room } = await setup(2, { tf: true, tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 4; i++) {
    await round(host, i); const q = host.state.q;
    if (i < 4) assert.equal(q.opts.length, 4);
    else { assert.equal(q.kind, "tf"); assert.deepEqual(q.opts, ["Vrai", "Faux"]); assert.ok(q.prop); }
    answerAll(players, room); await host.until(s => s.phase === "rev");
  }
  const q = host.state.q; assert.equal(q.correct === 0, q.prop === q.answer, "Vrai si la réponse proposée est la bonne");
  close([host, ...players]);
});

test("équipes : chacun choisit, la dernière équipe debout gagne", async () => {
  const { host, players, room } = await setup(4, { teams: 2 });
  const [a, b, c, d] = players;
  a.send({ t: "team", team: 0 }); b.send({ t: "team", team: 0 }); c.send({ t: "team", team: 1 }); d.send({ t: "team", team: 1 });
  await host.until(s => s.seats[0].team === 0 && s.seats[1].team === 0 && s.seats[2].team === 1 && s.seats[3].team === 1);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 3; i++) { await round(host, i); answerAll([a, b], room); await host.until(s => s.phase === "rev" || s.phase === "end"); }
  const end = await host.until(s => s.phase === "end");
  assert.equal(end.winTeam, 0); assert.deepEqual(end.winners.map(w => w.name).sort(), ["Joueur0", "Joueur1"]);
  close([host, ...players]);
});

test("marathon : pas d'éjection, 20 questions, le meilleur score gagne", async () => {
  const { host, players: [a, b], room } = await setup(2, { marathon: true, auto: true });
  host.send({ t: "start" });
  for (let i = 1; i <= 20; i++) {
    await host.until(s => s.phase === "q" && s.round === i, 6000);
    a.send({ t: "answer", i: room.correct });
    await host.until(s => (s.phase === "rev" || s.phase === "end") && s.round === i, 6000);
  }
  const end = await host.until(s => s.phase === "end", 6000);
  assert.deepEqual(end.winners.map(w => w.name), ["Joueur0"]);
  assert.ok(end.ranking[0].score >= 200, "au moins 10 points par bonne réponse"); assert.equal(end.ranking[1].score, 0);
  assert.equal(b.state.seats[1].h, 3, "personne ne perd de cœur en marathon");
  close([host, a, b]);
});

test("prime de vitesse : le plus rapide est désigné", async () => {
  const { host, players: [a, b], room } = await setup(2, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 5; i++) {
    await round(host, i);
    a.send({ t: "answer", i: room.correct }); await new Promise(r => setTimeout(r, 150)); b.send({ t: "answer", i: room.correct });
    const s = await host.until(s => s.phase === "rev");
    assert.equal(s.q.fastest && s.q.fastest.name, "Joueur0", "A a répondu en premier");
  }
  close([host, a, b]);
});

test("fiche joueur : statistiques et badges dans le jeton, objets réservés", async () => {
  const { host, players: [a, b], room } = await setup(2);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 3; i++) { await round(host, i); a.send({ t: "answer", i: room.correct }); await host.until(s => s.phase === "rev" || s.phase === "end"); }
  await a.until(() => a.msgs.some(m => m.reward)); await b.until(() => b.msgs.some(m => m.reward));
  const ra = a.msgs.find(m => m.reward), me = await (await fetch("http://localhost:3999/api/me", { headers: { "x-token": ra.reward } })).json();
  assert.equal(me.st.played, 1); assert.equal(me.st.wins, 1); assert.equal(me.st.ok, 3); assert.equal(me.st.flaw, 1);
  assert.ok(me.badges.includes("premier") && me.badges.includes("sansfaute"));
  assert.ok(ra.badges.some(x => x.id === "sansfaute"), "nouveaux badges annoncés");
  const lb = await (await fetch("http://localhost:3999/api/login", { method: "POST", headers: { "Content-Type": "application/json", "x-token": ra.reward }, body: JSON.stringify({ name: "Joueur0", skin: { held: 11, hat: 6 } }) })).json();
  assert.equal(lb.me.skin.held, 11, "baguette étoile débloquée par « sans faute »"); assert.equal(lb.me.skin.hat, 6);
  const nb = await (await fetch("http://localhost:3999/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Nouveau", skin: { held: 10 } }) })).json();
  assert.equal(nb.me.skin.held, 0, "trophée refusé sans 5 victoires");
  close([host, a, b]);
});

test("prochain thème : vote des candidats, ou candidat tiré au sort", async () => {
  const { host, players: [a, b, c], room } = await setup(3, { pickMode: "vote", tiebreak: true });
  host.send({ t: "start" }); const w = await a.until(s => s.phase === "wait" && s.catChoices);
  assert.equal(w.catChoices.length, 3); assert.equal(w.pickMode, "vote");
  const [x, y] = w.catChoices;
  a.send({ t: "vote", cat: y }); b.send({ t: "vote", cat: y }); c.send({ t: "vote", cat: x });
  await host.until(s => s.votes && s.votes.reduce((p, q) => p + q, 0) === 3);
  host.send({ t: "challenge", cat: x }); // en mode vote, le présentateur ne peut pas imposer son thème
  const q = await host.until(s => s.phase === "q");
  assert.equal(q.q.cat, y, "le thème le plus voté l'emporte");
  room.opts.pickMode = "random"; answerAll([a, b, c], room); await host.until(s => s.phase === "rev");
  const st = await a.until(s => s.picker);
  const chooser = [a, b, c].find(p => p.state.picker && p.state.picker.me);
  assert.ok(chooser, "un candidat est désigné"); const pick = chooser.state.catChoices[2];
  const other = [a, b, c].find(p => p !== chooser); other.send({ t: "pickcat", cat: chooser.state.catChoices[0] });
  chooser.send({ t: "pickcat", cat: pick }); await host.until(s => s.picked === pick);
  host.send({ t: "challenge" }); const q2 = await host.until(s => s.phase === "q" && s.round === 2);
  assert.equal(q2.q.cat, pick, "le thème du candidat désigné est posé");
  assert.ok(st.picker.name);
  close([host, a, b, c]);
});

test("pause : le créateur arrête l'enchaînement automatique, puis reprend", async () => {
  const { host, players: [a, b], room } = await setup(2, { auto: true, tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "q" && s.round === 1, 6000);
  host.send({ t: "pause" }); await host.until(s => s.paused === true);
  await host.until(s => s.phase === "rev");
  await new Promise(r => setTimeout(r, 8000 * 0.02 + 200)); // plus que le délai normal entre deux questions
  assert.equal(room.phase, "rev", "en pause, la question suivante ne part pas");
  a.send({ t: "pause" }); await new Promise(r => setTimeout(r, 100));
  assert.equal(room.paused, true, "un candidat ne peut pas enlever la pause");
  host.send({ t: "pause" }); await host.until(s => s.paused === false);
  await host.until(s => s.round === 2, 4000);
  close([host, a, b]);
});

test("joker après une réponse (changement d'avis) ; filtre questions en images", async () => {
  const { host, players: [a, b], room } = await setup(2, { tiebreak: true, images: true });
  const lob = await host.until(s => s.opts.images === true);
  assert.ok(lob.poolSize > 100 && lob.poolSize < 2000, "seulement les questions en images : " + lob.poolSize);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  await round(host, 1);
  assert.ok(host.state.q.img || host.state.q.photo, "question en image");
  a.send({ t: "answer", i: (room.correct + 1) % room.opts4.length }); await a.until(s => s.myChoice >= 0);
  a.send({ t: "joker" }); await a.until(s => s.seats[s.mine].skip === true && s.myChoice === -1);
  const s = await host.until(s => s.phase === "rev");
  assert.equal(s.seats[0].h, 3, "le joker annule la mauvaise réponse déjà donnée");
  close([host, a, b]);
});

test("équipes : le thème est choisi à tour de rôle, par vote des membres de l'équipe", async () => {
  const { host, players, room } = await setup(4, { teams: 2, pickMode: "vote", tiebreak: true });
  const [a, b, c, d] = players;
  a.send({ t: "team", team: 0 }); b.send({ t: "team", team: 0 }); c.send({ t: "team", team: 1 }); d.send({ t: "team", team: 1 });
  await host.until(s => s.seats[3] && s.seats[3].team === 1 && s.seats[0].team === 0);
  host.send({ t: "start" }); const w = await a.until(s => s.phase === "wait" && s.catChoices && s.voteTeam != null);
  const vt = w.voteTeam, [inT, outT] = vt === 0 ? [a, c] : [c, a];
  outT.send({ t: "vote", cat: w.catChoices[0] }); inT.send({ t: "vote", cat: w.catChoices[2] });
  await host.until(s => s.votes && s.votes.reduce((p, q) => p + q, 0) === 1);
  assert.equal(host.state.votes[2], 1, "seul le vote de l'équipe dont c'est le tour compte");
  host.send({ t: "challenge" }); const q = await host.until(s => s.phase === "q");
  assert.equal(q.q.cat, w.catChoices[2]);
  answerAll(players, room); const r2 = await host.until(s => s.phase === "rev" && s.voteTeam != null);
  assert.notEqual(r2.voteTeam, vt, "l'autre équipe choisit ensuite");
  close([host, ...players]);
});

test("finale, départage par estimation, paris d'un éliminé et récapitulatif", async () => {
  const { host, players: [a, b, c], room } = await setup(3);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 3; i++) { await round(host, i); answerAll([a, b], room); await host.until(s => s.phase === "rev"); } // C ne répond pas : éjecté
  await round(host, 4);
  const sc = await c.until(s => s.bank && s.bank.open);
  assert.equal(sc.bank.bal, 1000, "l'éliminé reçoit 1000 bucks");
  c.send({ t: "bet", kind: "maj", side: true, stake: 200 }); await c.until(s => s.bank && s.bank.bet);
  assert.equal(host.state.finale, true, "deux candidats après une éjection : finale");
  answerAll([a, b], room);
  const r4 = await c.until(s => s.phase === "rev" && s.bank && s.bank.last);
  assert.equal(r4.bank.last.win, true); assert.ok(r4.bank.bal > 1000, "pari gagné : " + r4.bank.bal);
  for (let i = 5; i <= 7; i++) { await round(host, i); await host.until(s => s.phase === "rev" || s.phase === "est", 6000); } // personne ne répond : les deux tombent ensemble
  const e = await a.until(s => s.phase === "est" && s.est && s.est.mine, 6000);
  assert.deepEqual(e.seats.filter(x => x && x.h > 0).map(x => x.name).sort(), ["Joueur0", "Joueur1"], "pendant le départage, les deux finalistes restent en jeu");
  a.send({ t: "est", v: room.est.q[1] }); b.send({ t: "est", v: room.est.q[1] + 1000 });
  const end = await host.until(s => s.phase === "end", 8000);
  assert.deepEqual(end.winners.map(w => w.name), ["Joueur0"], "le plus proche gagne");
  assert.equal(end.history.length, 8); assert.ok(end.history[7].est, "le départage entre au récap"); assert.ok(end.history[2].out.includes("Joueur2"), "le récap note l'éjection");
  assert.ok(end.gamblers && end.gamblers[0].name === "Joueur2");
  assert.ok(e.est.text);
  close([host, a, b, c]);
});


test("pari « éjecté » : un éliminé parie que le candidat à une vie va tomber", async () => {
  const { host, players: [a, b, c], room } = await setup(3, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const wrong = () => (room.correct + 1) % room.opts4.length;
  for (let i = 1; i <= 3; i++) { // C se trompe 3 fois (éjecté), B 2 fois (il lui reste une vie)
    await round(host, i);
    a.send({ t: "answer", i: room.correct }); c.send({ t: "answer", i: wrong() }); b.send({ t: "answer", i: i < 3 ? wrong() : room.correct });
    await host.until(s => s.phase === "rev");
  }
  await round(host, 4); await c.until(s => s.bank && s.bank.players);
  assert.equal(c.state.bank.bal, 1000, "C est devenu parieur avec 1000 bucks");
  const ch = c.state.bank.players;
  assert.ok(ch.length <= 6, "au plus 8 paris en tout avec la majorité");
  const ej = ch.find(p => p.kind === "eject");
  assert.ok(ej && ej.name === "Joueur1", "seul B (une vie) peut être parié éjecté");
  c.send({ t: "bet", kind: "eject", seat: ej.seat, stake: 100 }); await c.until(s => s.bank && s.bank.bet);
  a.send({ t: "answer", i: room.correct }); b.send({ t: "answer", i: wrong() });
  const s = await c.until(s => s.phase === "rev" || s.phase === "end");
  assert.ok(s.phase === "end" || (s.bank.last && s.bank.last.win), "pari gagné");
  close([host, a, b, c]);
});

test("repêchage : le parieur qui atteint 5000 bucks remonte sur scène avec un cœur", async () => {
  const { host, players: [a, b, c, d], room } = await setup(4, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const wrong = () => (room.correct + 1) % room.opts4.length;
  for (let i = 1; i <= 3; i++) { await round(host, i); [a, b, c].forEach(p => p.send({ t: "answer", i: room.correct })); d.send({ t: "answer", i: wrong() }); await host.until(s => s.phase === "rev"); }
  await round(host, 4); await d.until(s => s.bank && s.bank.players);
  assert.ok(d.state.mine < 0, "D est éjecté");
  room.bank.get(d.state.me || [...room.bank.keys()][0]).bal = 5500; // il a fait fortune
  [a, b, c].forEach(p => p.send({ t: "answer", i: room.correct })); await host.until(s => s.phase === "rev");
  await round(host, 5);
  const s = await d.until(s => s.mine >= 0);
  assert.equal(s.seats[s.mine].h, 1, "un seul cœur"); assert.equal(s.bank, null);
  [a, b, c, d].forEach(p => p.send({ t: "answer", i: room.correct })); await host.until(s => s.phase === "rev");
  await round(host, 6); assert.ok(!room.repeche, "pas de nouveau repêchage tant qu'il n'est pas retombé"); assert.equal(room.repecheN.size, 1);
  close([host, a, b, c, d]);
});

test("filtre « sans OpenQuizzDB » : aucune question reprise d'OpenQuizzDB n'est posée", async () => {
  const { host, players: [a, b], room } = await setup(2, { tiebreak: true, noOq: true });
  host.send({ t: "cats", cats: ["Sciences", "Langue française"] }); await host.until(s => s.cats.length === 2);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 6; i++) {
    await round(host, i);
    assert.ok(!(room.cur[5] && room.cur[5].oq), "question OpenQuizzDB posée : " + room.cur[1]);
    [a, b].forEach(p => p.send({ t: "answer", i: room.correct })); await host.until(s => s.phase === "rev");
  }
  close([host, a, b]);
});

test("équipes : la réponse la plus votée de l'équipe compte pour tous, on voit qui a voté quoi", async () => {
  const { host, players, room } = await setup(4, { tiebreak: true, teams: 2 });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const team = p => room.seats.find(s => s && s.name === p.state.seats[p.state.mine].name).team;
  const t0 = players.filter(p => team(p) === 0), [p, q] = t0;
  const others = players.filter(x => !t0.includes(x));
  // égalité 1 contre 1 : la première réponse donnée l'emporte (ici la bonne)
  await round(host, 1);
  p.send({ t: "answer", i: room.correct }); await q.until(s => s.tvotes && s.tvotes[room.correct].length === 1);
  assert.deepEqual(q.state.tvotes[room.correct], [p.state.seats[p.state.mine].name], "le coéquipier voit le vote");
  await new Promise(r => setTimeout(r, 30)); q.send({ t: "answer", i: (room.correct + 1) % room.opts4.length });
  others.forEach(o => o.send({ t: "answer", i: room.correct }));
  let s = await host.until(s => s.phase === "rev");
  assert.equal(s.seats[p.state.mine].lost, false); assert.equal(s.seats[q.state.mine].lost, false, "la réponse de l'équipe sauve aussi celui qui s'est trompé");
  // la première réponse est fausse cette fois : toute l'équipe perd un cœur, même celui qui avait juste
  await round(host, 2);
  p.send({ t: "answer", i: (room.correct + 1) % room.opts4.length }); await new Promise(r => setTimeout(r, 30)); q.send({ t: "answer", i: room.correct });
  others.forEach(o => o.send({ t: "answer", i: room.correct }));
  s = await host.until(s => s.phase === "rev");
  assert.equal(s.seats[q.state.mine].lost, true, "l'équipe a choisi la mauvaise réponse");
  close([host, ...players]);
});

test("pari sur la réponse : l'éliminé mise sur la bonne lettre et gagne", async () => {
  const { host, players: [a, b, c], room } = await setup(3, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const wrong = () => (room.correct + 1) % room.opts4.length;
  for (let i = 1; i <= 3; i++) { await round(host, i); a.send({ t: "answer", i: room.correct }); b.send({ t: "answer", i: room.correct }); c.send({ t: "answer", i: wrong() }); await host.until(s => s.phase === "rev"); }
  await round(host, 4); await c.until(s => s.bank && s.bank.ans);
  const odds = c.state.bank.ans;
  c.send({ t: "bet", kind: "ans", i: room.correct, stake: 100 }); await c.until(s => s.bank && s.bank.bet);
  a.send({ t: "answer", i: room.correct }); b.send({ t: "answer", i: room.correct });
  const s = await c.until(s => s.phase === "rev");
  assert.ok(s.bank.last && s.bank.last.win, "pari gagné"); assert.equal(s.bank.bal, 900 + Math.round(100 * odds));
  close([host, a, b, c]);
});

test("nouvelle émission : les bots partent, les joueurs éliminés retrouvent leur siège automatiquement", async () => {
  const { host, players: [a, b, c], room } = await setup(3, { tiebreak: true });
  host.send({ t: "levels", levels: [3] }); // questions difficiles : les bots tombent vite
  host.send({ t: "bots", n: 2 }); await host.until(s => s.seats.filter(x => x && x.bot).length === 2);
  const seatsBefore = [a, b, c].map(p => p.state.mine);
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const wrong = () => (room.correct + 1) % room.opts4.length;
  for (let i = 1; i <= 60; i++) { // B et C se trompent jusqu'à l'éjection, A gagne
    await round(host, i); a.send({ t: "answer", i: room.correct }); b.send({ t: "answer", i: wrong() }); c.send({ t: "answer", i: wrong() });
    await host.until(s => s.phase === "rev" || s.phase === "end"); if (host.state.phase === "end") break; // victoire : directement le podium
    if (room.seats.filter(x => x && x.h > 0).length <= 1) break; // plus qu'un candidat : l'émission se termine
  }
  await host.until(s => s.phase === "end", 6000);
  host.send({ t: "again" });
  const s = await host.until(s => s.phase === "lobby");
  assert.deepEqual([a, b, c].map(p => s.seats[p.state.mine] && s.seats[p.state.mine].name), ["Joueur0", "Joueur1", "Joueur2"]);
  assert.deepEqual(seatsBefore.map(i => s.seats[i] && s.seats[i].h), [3, 3, 3], "tout le monde est revenu, avec 3 cœurs");
  assert.equal(s.seats.filter(x => x && x.bot).length, 0, "plus aucun bot sur le plateau");
  close([host, a, b, c]);
});

test("équipes aux points : la bonne réponse votée rapporte à toute l'équipe, score d'équipe = moyenne", async () => {
  const { host, players, room } = await setup(4, { tiebreak: true, teams: 2, marathon: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  await round(host, 1);
  const t0 = players.filter(p => room.seats.find(s => s && s.name === p.state.seats[p.state.mine].name).team === 0);
  const t1 = players.filter(p => !t0.includes(p));
  t0[0].send({ t: "answer", i: room.correct }); // un seul membre de l'équipe 0 répond, juste
  t1.forEach(p => p.send({ t: "answer", i: (room.correct + 1) % room.opts4.length }));
  const s = await host.until(s => s.phase === "rev");
  const sc = p => s.seats[p.state.mine].score;
  assert.ok(sc(t0[1]) > 0, "le coéquipier qui n'a pas répondu marque aussi");
  assert.equal(t1.map(sc).reduce((a, b) => a + b, 0), 0);
  assert.equal(sc(t0[0]), sc(t0[1]), "même gain pour toute l'équipe");
  assert.equal(s.teams[0].score, sc(t0[0]), "l'équipe marque une seule fois, sur son choix commun");
  assert.ok(s.seats.every(x => !x || x.h === 3), "personne ne perd de vie");
  close([host, ...players]);
});

test("tirage juste : chaque thème passe avant qu'un autre revienne, jamais deux fois d'affilée", async () => {
  const { host, players: [a, b], room } = await setup(2, { tiebreak: true, marathon: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 20; i++) { await round(host, i); [a, b].forEach(p => p.send({ t: "answer", i: room.correct })); await host.until(s => s.phase === "rev" || s.phase === "end"); }
  const h = room.catHist;
  assert.equal(new Set(h).size, h.length, "20 thèmes différents sur 20 questions : " + h.join(", "));
  close([host, a, b]);
});

test("repêchage répété : après une nouvelle éjection on repart de 1000 bucks et le seuil double", async () => {
  const { host, players: [a, b, c, d], room } = await setup(4, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  const wrong = () => (room.correct + 1) % room.opts4.length, dBank = () => [...room.bank.values()][0];
  let i = 0;
  // une question : A, B, C répondent juste ; D répond faux (false), juste (true) ou pas du tout (null)
  const play = async (dAns) => { i++; await round(host, i); [a, b, c].forEach(p => p.send({ t: "answer", i: room.correct })); if (dAns !== null) d.send({ t: "answer", i: dAns ? room.correct : wrong() }); await host.until(s => s.phase === "rev"); };
  for (let k = 0; k < 3; k++) await play(false);          // D perd ses 3 cœurs
  await play(null);                                         // éjecté au début de cette question : il devient parieur
  assert.equal(dBank().bal, 1000); assert.equal(d.state.bank.need, 5000);
  dBank().bal = 5200;
  await play(false);                                        // repêché au début de la question (1 cœur)… et il se trompe
  assert.ok(room.repecheN.get(d.state.seats[d.state.mine] ? d.state.seats[d.state.mine].id : [...room.repecheN.keys()][0]) === 1);
  await play(null);                                         // éjecté à nouveau
  assert.equal(dBank().bal, 1000, "il repart avec la mise de départ");
  await d.until(s => s.bank && s.bank.need === 10000);      // le seuil a doublé
  dBank().bal = 6000; await play(null); assert.ok(!room.repeche, "6000 ne suffit plus");
  dBank().bal = 11000; i++; await round(host, i);
  const s2 = await d.until(s => s.mine >= 0);
  assert.equal(s2.seats[s2.mine].h, 1, "deuxième repêchage, avec un cœur");
  assert.equal(room.seats[s2.mine].jokerUsed, true, "repêché : pas de joker");
  close([host, a, b, c, d]);
});

test("astuce parieur : dans le salon, un joueur peut partir parieur dès le début de l'émission", async () => {
  const { host, players: [a, b, c], room } = await setup(3, { tiebreak: true });
  c.send({ t: "gambler" }); await host.until(s => s.count === 2);
  assert.ok(c.msgs.some(m => m.toast && /parieur/i.test(m.toast)));
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  assert.equal(room.bank.size, 1); assert.equal([...room.bank.values()][0].bal, 1000);
  assert.ok(!room.seats.some(s => s && s.name === "Joueur2"), "pas sur le plateau");
  close([host, a, b, c]);
});

test("paris : on peut changer d'avis (l'ancienne mise est rendue) ou annuler tant que c'est ouvert", async () => {
  const { host, players: [a, b, c], room } = await setup(3, { tiebreak: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 3; i++) { await round(host, i); answerAll([a, b], room); await host.until(s => s.phase === "rev"); } // C ne répond pas : éjecté
  await round(host, 4); await c.until(s => s.bank && s.bank.open && s.phase === "q");
  c.send({ t: "bet", kind: "maj", side: true, stake: 200 }); await c.until(s => s.bank.bet && s.bank.bal === 800);
  c.send({ t: "bet", kind: "ans", i: room.correct, stake: 300 });
  const s2 = await c.until(s => s.bank.bet && s.bank.bet.kind === "ans");
  assert.equal(s2.bank.bal, 700, "la première mise est rendue, la nouvelle est prise"); assert.ok(s2.bank.open, "toujours modifiable");
  c.send({ t: "unbet" }); const s3 = await c.until(s => !s.bank.bet);
  assert.equal(s3.bank.bal, 1000, "pari annulé : tout est rendu");
  close([host, a, b, c]);
});
test("chrono : quand tout le monde a répondu, il ne reste que 5 s", async () => {
  const { host, players: [a, b], room } = await setup(2, { tiebreak: true, think: 30 });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  await round(host, 1);
  const d0 = room.deadline; a.send({ t: "answer", i: room.correct }); await new Promise(r => setTimeout(r, 40));
  assert.equal(room.deadline, d0, "un seul a répondu : le chrono continue");
  b.send({ t: "joker" }); await host.until(s => s.q && s.q.deadline < d0);
  assert.ok(room.deadline - Date.now() <= 5000 * 0.02 + 5, "plus que 5 s");
  await host.until(s => s.phase === "rev");
  close([host, a, b]);
});
test("difficulté progressive : selon le numéro de la question, pas le nombre de candidats", async () => {
  const { host, players, room } = await setup(4, { tiebreak: true, progressive: true });
  host.send({ t: "start" }); await host.until(s => s.phase === "wait");
  for (let i = 1; i <= 12; i++) {
    await round(host, i);
    const want = i <= 5 ? 1 : i <= 10 ? 2 : 3;
    assert.equal(host.state.q.lvl, want, "question " + i);
    answerAll(players, room); await host.until(s => s.phase === "rev");
  }
  close([host, ...players]);
});
