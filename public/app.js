import { TRAITS, ORDER, count, randomSkin, defaultSkin } from "./avatar.js";
import { createStage, createPreview, webglOK } from "./scene.js";
import * as A from "./audio.js";

const GAME = "Le Dernier Debout"; // nom du jeu : à changer ici et dans le <title> d'index.html
// ?multi dans l'URL : identité propre à l'onglet (pour tester plusieurs joueurs dans un même navigateur)
const multi = new URLSearchParams(location.search).has("multi");
const store = (() => { try { return multi ? sessionStorage : localStorage; } catch { return null; } })();
const get = k => { try { return store && store.getItem(k); } catch { return null; } };
const put = (k, v) => { try { store && (v == null ? store.removeItem(k) : store.setItem(k, v)); } catch {} };
const ss = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} } };

const $ = s => document.querySelector(s), app = $("#app"), tip = $("#tip"), stageEl = $("#stage3d");
const esc = t => { const d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; };
const NAME_RE = /^[\p{L}\p{N} _.\-]{2,16}$/u;
const GL = webglOK();

let token = get("token"), me = null, ws = null, S = null, rooms = [], msg = "", want = ss.get("code"), down = false, screen = "";
let skin = (() => { try { return JSON.parse(get("skin")) || defaultSkin(); } catch { return defaultSkin(); } })();
let stage = null, preview = null, tipSeat = -1, pinned = false, soundOpen = false, themesOpen = false, lastTick = -1, toast = "", toastTimer = 0, off = 0;

document.addEventListener("pointerdown", () => A.unlock(), { capture: true });
document.addEventListener("keydown", () => A.unlock(), { capture: true });

function api(path, body) {
  const o = { headers: { "x-token": token || "" } };
  if (body) { o.method = "POST"; o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
  return fetch(path, o);
}
const send = o => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));

async function boot() {
  if (!token) return loge();
  try { const r = await api("/api/me"); if (!r.ok) { token = null; put("token", null); return loge(); } me = await r.json(); }
  catch { setTimeout(boot, 3000); return; }
  connect();
  setInterval(() => { if (!S && screen === "home") send({ t: "list" }); }, 3000);
}

// ================= la loge : pseudo + création de personnage =================
function loge(editing) {
  screen = "loge"; leaveStage();
  const name = me ? me.name : get("name") || "";
  app.innerHTML = `<h1 class="logo">${GAME}</h1><div class="stripes"></div>
  <p class="tag">${editing ? "Retouche ton personnage." : "Choisis un pseudo, habille ton personnage, et installe-toi dans les gradins."}</p>
  <div class="panel"><h2>La loge</h2><div class="loge">
    <div class="preview" id="pv">${GL ? "<small>Glisse pour le faire tourner</small>" : ""}</div>
    <div>
      <label class="lab" for="nm">Pseudo</label>
      <input class="field" id="nm" maxlength="16" autocomplete="nickname" value="${esc(name)}" placeholder="Ton pseudo">
      <div style="margin-top:12px" id="traits"></div>
      <div class="row2"><button class="btn ghost" id="rnd">Au hasard</button>${editing ? '<button class="btn ghost" id="cancel">Annuler</button>' : ""}</div>
    </div>
  </div>
  <div id="lerr"></div>
  <button class="btn" id="go" style="margin-top:14px">${editing ? "Enregistrer" : "Entrer sur le plateau"}</button></div>`;
  if (GL) { preview = createPreview($("#pv")); preview.setSkin(skin); }
  const traits = () => {
    $("#traits").innerHTML = ORDER.map(k => {
      const T = TRAITS[k], v = skin[k], val = T.colors ? `<span class="swatch" style="background:${T.colors[v]}"></span>${v + 1}/${T.colors.length}` : esc(T.names[v]);
      return `<div class="trait"><b>${T.label}</b><button class="arr" data-k="${k}" data-d="-1" aria-label="${T.label} précédent">◀</button><span class="val">${val}</span><button class="arr" data-k="${k}" data-d="1" aria-label="${T.label} suivant">▶</button></div>`;
    }).join("");
    app.querySelectorAll(".arr").forEach(b => b.onclick = () => { const k = b.dataset.k, n = count(k); skin[k] = (skin[k] + +b.dataset.d + n) % n; A.sfx("click"); traits(); preview && preview.setSkin(skin); });
  };
  traits();
  $("#rnd").onclick = () => { skin = randomSkin(); A.sfx("pick"); traits(); preview && preview.setSkin(skin); };
  if (editing) $("#cancel").onclick = () => { preview && preview.destroy(); preview = null; home(); };
  const go = async () => {
    const n = $("#nm").value.trim().replace(/\s+/g, " ");
    if (!NAME_RE.test(n)) { $("#lerr").innerHTML = '<p class="err">Pseudo de 2 à 16 caractères : lettres, chiffres, espace, - _ .</p>'; return; }
    const r = await api("/api/login", { name: n, skin }); const j = await r.json().catch(() => ({}));
    if (!r.ok) { $("#lerr").innerHTML = `<p class="err">${esc(j.err || "Erreur, réessaie.")}</p>`; return; }
    token = j.token; me = j.me; put("token", token); put("name", me.name); put("skin", JSON.stringify(skin));
    A.sfx("start"); preview && preview.destroy(); preview = null;
    if (ws) ws.close(); else connect(); // reconnexion pour que le serveur prenne le nouveau pseudo/personnage
    if (!editing) setInterval(() => { if (!S && screen === "home") send({ t: "list" }); }, 3000);
  };
  $("#go").onclick = go; $("#nm").onkeydown = e => { if (e.key === "Enter") go(); };
}

// ================= connexion temps réel =================
function connect() {
  ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws?t=" + encodeURIComponent(token));
  ws.onopen = () => { down = false; if (want) send({ t: "join", code: want }); else { send({ t: "list" }); home(); } };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.rooms) { rooms = m.rooms; if (!S && screen === "home") home(); return; }
    if (m.emote) { stage && stage.emote(m.emote.seat, m.emote.e); A.sfx("emote"); return; }
    if (m.err) {
      if (m.noroom || !S) { msg = m.err; S = null; want = null; ss.set("code", null); leaveStage(); send({ t: "list" }); home(); }
      else showToast(m.err);
      return;
    }
    const prev = S; S = m.state; off = S.now - Date.now(); want = S.code; ss.set("code", S.code); msg = "";
    react(prev, S); room();
  };
  ws.onclose = () => {
    ws = null; if (!down) { down = true; banner(); }
    api("/api/me").then(r => { if (r.ok) setTimeout(connect, screen === "loge" ? 50 : 1500); else { S = null; me = null; token = null; put("token", null); loge(); } }, () => setTimeout(connect, 3000));
  };
}
function banner() { let b = $(".banner"); if (down && !b) { b = document.createElement("div"); b.className = "banner"; b.setAttribute("role", "status"); b.textContent = "Connexion perdue, reconnexion…"; document.body.appendChild(b); } if (!down && b) b.remove(); }
function showToast(t) { toast = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast = ""; if (S) room(); }, 3500); if (S) room(); }

// ================= accueil =================
function home() {
  screen = "home"; leaveStage(); banner(); A.music("lobby");
  let h = `<h1 class="logo">${GAME}</h1><div class="stripes"></div><p class="tag">Trois cœurs. Quinze secondes. Un seul restera debout.</p>
  <div class="panel me"><span>Tu joues en tant que <b>${esc(me.name)}</b></span><span><button class="linkish" id="edit">Modifier mon personnage</button> · <button class="linkish" id="out">Changer de joueur</button></span></div>
  <div class="panel"><h2>Présenter une émission</h2><button class="btn" id="create">Ouvrir un plateau</button><p class="note">Le présentateur pose les questions, il ne joue pas.</p></div>
  <div class="panel"><h2>Rejoindre les gradins</h2>`;
  if (!rooms.length) h += '<p class="note">Aucun plateau ouvert pour l’instant.</p>';
  rooms.forEach(r => { h += `<button class="room" data-code="${esc(r.code)}"><span><b>${esc(r.code)}</b> · ${esc(r.host)}<br><small>${r.phase === "lobby" ? "Places libres" : "Émission en cours"}</small></span><span>${r.count} candidat${r.count > 1 ? "s" : ""}</span></button>`; });
  h += `<label class="lab" for="code" style="margin-top:14px">Ou entre un code</label><div class="row2"><input class="field code" id="code" maxlength="4" autocomplete="off" placeholder="ABCD"><button class="btn alt" id="join" style="width:auto">Entrer</button></div></div>`;
  if (msg) h += `<p class="err" role="alert">${esc(msg)}</p>`;
  const focus = document.activeElement && document.activeElement.id === "code" ? $("#code").value : null;
  app.innerHTML = h;
  if (focus !== null) { const c = $("#code"); c.value = focus; c.focus(); }
  $("#create").onclick = () => { A.sfx("pick"); send({ t: "create" }); };
  const join = () => { const c = $("#code").value.trim(); if (c) send({ t: "join", code: c }); };
  $("#join").onclick = join; $("#code").onkeydown = e => { if (e.key === "Enter") join(); };
  app.querySelectorAll(".room").forEach(b => b.onclick = () => { A.sfx("pick"); send({ t: "join", code: b.dataset.code }); });
  $("#edit").onclick = () => loge(true);
  $("#out").onclick = () => { put("token", null); token = null; me = null; ss.set("code", null); location.reload(); };
}

// ================= plateau =================
function leaveStage() {
  document.body.classList.remove("inroom"); stageEl.hidden = true; tip.hidden = true;
  if (stage) { stage.destroy(); stage = null; }
}
function ensureStage() {
  document.body.classList.add("inroom");
  if (!GL || stage) return;
  stageEl.hidden = false;
  stage = createStage(stageEl, S.rows, {
    onSeat(i, touch) {
      if (!S) return; const s = S.seats[i];
      if (!s && S.phase === "lobby" && !S.isHost) { A.sfx("sit"); send({ t: "sit", seat: i }); return; }
      if (i === S.mine && S.phase === "lobby") { send({ t: "stand" }); return; }
      if (s) { pinned = !(pinned && tipSeat === i); tipSeat = pinned ? i : -1; fillTip(); }
    },
    onHover(i) { if (pinned) return; tipSeat = i; fillTip(); },
    onFrame() { placeTip(); },
  });
}
function fillTip() {
  const s = S && tipSeat >= 0 && S.seats[tipSeat];
  if (!s) { tip.hidden = true; return; }
  const hearts = S.phase === "lobby" ? "" : s.h > 0 ? ` <span class="h">${"♥".repeat(s.h)}</span>` : " · éliminé";
  tip.innerHTML = esc(s.name) + hearts; tip.hidden = false; placeTip();
}
function placeTip() {
  if (tip.hidden || !stage || tipSeat < 0) return;
  const p = stage.headScreen(tipSeat); if (!p) { tip.hidden = true; return; }
  tip.style.left = Math.max(60, Math.min(innerWidth - 60, p.x)) + "px"; tip.style.top = p.y + "px";
}

// sons et musique selon les changements d'état
function react(prev, S) {
  A.music(S.phase === "q" ? "think" : "lobby");
  if (!prev || prev.code !== S.code) return;
  const prevIds = new Set(prev.seats.filter(Boolean).map(s => s.id));
  if (S.phase === "lobby" && S.seats.some(s => s && !prevIds.has(s.id))) A.sfx("sit");
  if (prev.phase !== "q" && S.phase === "q") A.sfx("start");
  if (prev.phase === "lobby" && S.phase === "wait") A.sfx("applause");
  if (prev.phase === "q" && S.phase === "rev") {
    A.sfx("reveal");
    const mine = S.mine >= 0 && S.seats[S.mine];
    if (mine) setTimeout(() => A.sfx(mine.lost ? "bad" : "good"), 500);
    if (S.seats.some(s => s && s.lost && s.h <= 0)) setTimeout(() => A.sfx("eject"), 1300);
  }
  if (prev.phase !== "end" && S.phase === "end") { A.sfx("win"); setTimeout(() => A.sfx("applause"), 400); }
}

function room() {
  screen = "room"; ensureStage(); if (stage) stage.set(S); banner();
  const PH = { lobby: "Plateau ouvert", wait: "En coulisses", q: "Question", rev: "Réponse", end: "Générique" };
  let h = `<div class="tv"><div class="screen"><div class="bar"><span>Présenté par <b style="letter-spacing:0">${esc(S.host.name)}</b></span><span>Salle <b>${esc(S.code)}</b></span><span>${PH[S.phase]}${S.round ? " · Q" + S.round : ""}</span></div>`;
  let ctl = "";
  const spect = !S.isHost && S.mine < 0;
  if (S.phase === "lobby") {
    const themeLine = S.cats.length === S.catCount ? "Tous les thèmes" : "Thèmes : " + S.cats.map(esc).join(", ");
    h += `<div class="mid"><h2>${S.count} candidat${S.count > 1 ? "s" : ""} installé${S.count > 1 ? "s" : ""}</h2><p>${S.isHost ? "Minimum " + S.min + " pour commencer l’émission." : S.mine >= 0 ? "Tu es installé. Touche ton siège pour le quitter." : "Touche une chaise libre dans les gradins pour t’installer."}</p><p class="themes-line">${themeLine}</p></div>`;
    if (S.isHost) ctl = `<button class="btn ctl" data-a="start"${S.count < S.min ? " disabled" : ""}>Commencer l’émission</button>`;
  } else if (S.phase === "end") {
    const w = S.winners;
    h += `<div class="mid win"><h2>${w.length > 1 ? "Égalité !" : esc(w[0] ? w[0].name : "?") + " reste debout !"}</h2><p>${w.length > 1 ? w.map(x => esc(x.name)).join(", ") : "Dernier survivant de l’émission."}</p></div>`;
    if (S.isHost) ctl = '<button class="btn ctl" data-a="again">Nouvelle émission</button>';
  } else if (!S.q) {
    h += spect ? `<div class="mid"><h2>${S.out ? "Tu as été éjecté du plateau" : "Émission en cours"}</h2><p>${S.out ? "Reste pour voir qui restera debout." : "Tu regardes en spectateur. Tu pourras t’installer à la prochaine émission."}</p></div>`
      : '<div class="mid"><h2>L’émission va commencer…</h2><p>Trois cœurs chacun. Une erreur ou un silence coûte un cœur. À zéro, éjection.</p></div>';
    if (S.isHost) ctl = '<button class="btn ctl" data-a="challenge">Lancer le challenge</button>';
  } else {
    const q = S.q, rev = S.phase === "rev", mineS = S.mine >= 0 && S.seats[S.mine], can = !rev && mineS && mineS.h > 0;
    const picks = [0, 0, 0, 0]; if (rev) S.seats.forEach(s => { if (s && s.pick >= 0) picks[s.pick]++; });
    const total = picks.reduce((a, b) => a + b, 0);
    h += `<span class="cat">${esc(q.cat)}</span><div class="qtext">${esc(q.text)}</div>`;
    h += rev ? "" : '<div class="qrow"><div class="clock" id="clk">15</div><div class="timer"><i id="tbar"></i></div></div>';
    h += '<div class="opts">' + q.opts.map((o, i) => {
      let c = "opt"; if (rev) { if (i === q.correct) c += " good"; else if (i === S.myChoice) c += " bad"; } else if (i === S.myChoice) c += " sel";
      const stat = rev && total ? `<small>${Math.round(picks[i] * 100 / total)} %</small>` : "";
      return `<button class="${c}" data-i="${i}"${can ? "" : " disabled"}><span class="l">${"ABCD"[i]}</span><span>${esc(o)}</span>${stat}</button>`;
    }).join("") + "</div>";
    if (rev && S.isHost && !S.winners.length) ctl = '<button class="btn ctl" data-a="challenge">Lancer le challenge</button>';
  }
  h += "</div></div>";
  if (!GL) h += flat();
  const seated = S.mine >= 0;
  const canTheme = S.isHost && S.phase === "lobby" && S.allCats;
  if (!canTheme) themesOpen = false;
  if (themesOpen) {
    const sel = new Set(S.cats), nq = S.allCats.filter(c => sel.has(c.name)).reduce((a, c) => a + c.n, 0);
    h += `<div class="themes" role="dialog" aria-label="Thèmes de l’émission"><div class="th-head"><b>Thèmes de l’émission</b><span>${nq} questions</span></div>
      <div class="th-quick"><button class="chip" data-q="all">Tout</button><button class="chip" data-q="ch">Spécial Suisse</button><button class="chip" data-q="pop">Divertissement</button><button class="chip" data-q="savoir">Savoir</button></div>
      <div class="th-list">${S.allCats.map(c => `<label class="th${sel.has(c.name) ? " on" : ""}"><input type="checkbox" data-cat="${esc(c.name)}"${sel.has(c.name) ? " checked" : ""}> ${esc(c.name)} <small>${c.n}</small></label>`).join("")}</div>
      <p class="note">Il faut au moins un thème. Les thèmes sont figés une fois l’émission commencée.</p></div>`;
  }
  h += `<div class="dock">${ctl || "<span></span>"}<div class="side">${canTheme ? `<button class="chip${themesOpen ? " on" : ""}" id="thm" aria-expanded="${themesOpen}">Thèmes ${S.cats.length}/${S.allCats.length}</button>` : ""}${seated ? '<button class="chip" data-e="wave">Salut</button><button class="chip" data-e="clap">Bravo</button><button class="chip" data-e="dance">Danse</button>' : ""}<button class="chip${soundOpen ? " on" : ""}" id="snd" aria-expanded="${soundOpen}">${A.isMuted() ? "Son coupé" : "Son"}</button><button class="chip" id="quit">Quitter</button></div></div>`;
  if (soundOpen) { const v = A.volumes(); h += `<div class="sound"><button class="btn ghost" id="mute" style="padding:6px 10px;font-size:15px">${A.isMuted() ? "Activer le son" : "Couper le son"}</button><label for="vm">Musique</label><input type="range" id="vm" min="0" max="1" step="0.05" value="${v.music}"><label for="vs">Effets</label><input type="range" id="vs" min="0" max="1" step="0.05" value="${v.sfx}"></div>`; }
  if (toast) h += `<div class="toast" role="alert">${esc(toast)}</div>`;
  app.innerHTML = h;
  app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { A.sfx("pick"); send({ t: b.dataset.a }); });
  app.querySelectorAll(".opt:not(:disabled)").forEach(b => b.onclick = () => { A.sfx("pick"); send({ t: "answer", i: +b.dataset.i }); });
  app.querySelectorAll("[data-e]").forEach(b => b.onclick = () => send({ t: "emote", e: b.dataset.e }));
  app.querySelectorAll(".flat .s").forEach(b => b.onclick = () => { const i = +b.dataset.s, s = S.seats[i]; if (!s && S.phase === "lobby" && !S.isHost) send({ t: "sit", seat: i }); else if (i === S.mine && S.phase === "lobby") send({ t: "stand" }); });
  $("#quit").onclick = () => { ss.set("code", null); location.reload(); };
  $("#snd").onclick = () => { soundOpen = !soundOpen; themesOpen = false; room(); };
  if (canTheme) $("#thm").onclick = () => { themesOpen = !themesOpen; soundOpen = false; room(); };
  if (themesOpen) {
    const PRESET = {
      all: S.allCats.map(c => c.name),
      ch: ["Suisse", "Montagnes & Alpes", "Gastronomie", "Langue française", "Sport"],
      pop: ["Cinéma & séries", "Musique", "Jeux vidéo", "Sport", "Culture générale", "Gastronomie"],
      savoir: ["Géographie", "Histoire", "Sciences", "Espace", "Nature & animaux", "Corps humain", "Littérature", "Art", "Mythologie", "Maths & logique", "Inventions"],
    };
    const pushCats = c => { if (c.length) { A.sfx("click"); send({ t: "cats", cats: c }); } else showToast("Garde au moins un thème."); };
    app.querySelectorAll("[data-q]").forEach(b => b.onclick = () => pushCats(PRESET[b.dataset.q].filter(n => S.allCats.some(c => c.name === n))));
    app.querySelectorAll("[data-cat]").forEach(i => i.onchange = () => pushCats([...app.querySelectorAll("[data-cat]:checked")].map(x => x.dataset.cat)));
  }
  if (soundOpen) {
    $("#mute").onclick = () => { A.setMuted(!A.isMuted()); room(); };
    $("#vm").oninput = e => A.setVolume("music", +e.target.value);
    $("#vs").oninput = e => A.setVolume("sfx", +e.target.value);
  }
  fillTip(); tickClock(); fitStage();
}
// la salle se cadre sous l'écran de la question (la moitié de sa hauteur suffit : le haut des gradins peut passer dessous)
function fitStage() { const tv = $(".tv"); if (stage && tv) stage.setInset(tv.getBoundingClientRect().bottom * 0.8); }
addEventListener("resize", fitStage);
function flat() { // repli 2D sans WebGL
  let h = '<div class="flat" aria-label="Gradins">', k = 0;
  S.rows.forEach(n => { h += '<div class="r">'; for (let c = 0; c < n; c++, k++) { const s = S.seats[k]; h += s ? `<button class="s" data-s="${k}" title="${esc(s.name + (S.phase === "lobby" ? "" : " · " + "♥".repeat(Math.max(0, s.h))))}">${esc(s.name[0])}</button>` : `<button class="s free" data-s="${k}" aria-label="Siège libre"></button>`; } h += "</div>"; });
  return h + "</div>";
}

// minuteur : chiffres + barre, tic-tac sur les 5 dernières secondes, réponses grisées à zéro
function tickClock() {
  if (!S || S.phase !== "q") return;
  const rem = Math.max(0, S.q.deadline - (Date.now() + off)), sec = Math.ceil(rem / 1000);
  const c = $("#clk"), b = $("#tbar");
  if (c) { c.textContent = sec; c.classList.toggle("hot", sec <= 5); }
  if (b) b.style.transform = `scaleX(${rem / S.think})`;
  if (sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; A.sfx("tick"); }
  if (rem <= 0) app.querySelectorAll(".opt").forEach(o => o.disabled = true);
}
setInterval(tickClock, 100);

boot();
