import { TRAITS, ORDER, count, randomSkin, defaultSkin, recolor, PALETTES, LOCKS } from "./avatar.js";
import { createStage, createPreview, webglOK, DECORS } from "./scene.js";
import * as A from "./audio.js";

const GAME = "Les Paris Sont Ouverts"; // nom du jeu : à changer ici, dans server.js et dans le <title> d'index.html
// ?multi dans l'URL : identité propre à l'onglet (pour tester plusieurs joueurs dans un même navigateur)
const multi = new URLSearchParams(location.search).has("multi");
const store = (() => { try { return multi ? sessionStorage : localStorage; } catch { return null; } })();
const get = k => { try { return store && store.getItem(k); } catch { return null; } };
const put = (k, v) => { try { store && (v == null ? store.removeItem(k) : store.setItem(k, v)); } catch {} };
const ss = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} } };
const pref = { get: (k, d) => { try { const v = localStorage.getItem("pref." + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem("pref." + k, JSON.stringify(v)); } catch {} } };

const $ = s => document.querySelector(s), app = $("#app"), tip = $("#tip"), stageEl = $("#stage3d");
const esc = t => { const d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; };
const NAME_RE = /^[\p{L}\p{N} _.\-]{2,16}$/u;
const GL = webglOK();
const LEVELS = [[1, "Facile"], [2, "Normal"], [3, "Difficile"]];

// lien d'invitation /s/ABCD : on rejoint directement cette salle
const inviteCode = (location.pathname.match(/^\/s\/([A-Za-z]{4})$/) || [])[1];
if (inviteCode) { ss.set("code", inviteCode.toUpperCase()); history.replaceState(null, "", "/" + location.search); }

// reconnexion express : la dernière salle est retenue 3 heures, même après avoir fermé l'onglet
const lastRoom = (() => { try { const o = JSON.parse(get("lastRoom")); return o && Date.now() - o.t < 3 * 36e5 ? o.code : null; } catch { return null; } })();
let token = get("token"), me = null, ws = null, S = null, rooms = [], msg = "", want = ss.get("code") || lastRoom, down = false, screen = "";
let favTried = "", pending = null, revAt = 0, rankSel = [], rankRound = -1, betStake = 100, betFrac = 0.25; // pending : réponse cliquée, affichée tout de suite sans attendre le serveur // siège favori : on essaie de s'y rasseoir une fois par salle
let skin = (() => { try { return Object.assign(defaultSkin(), JSON.parse(get("skin")) || {}); } catch { return defaultSkin(); } })();
let stage = null, preview = null, tipSeat = -1, pinned = false, panel = "", lastTick = -1, toast = "", toastTimer = 0, off = 0;
let bubbles = [], openUntil = 0, prevPhase = "";
// réglages d'affichage, propres à l'appareil
let textSize = pref.get("textSize", 0), captions = pref.get("captions", false), quality = pref.get("quality", "high") === "low" ? "low" : "high", decor = DECORS[pref.get("decor", "")] ? pref.get("decor", "") : "seventies";
// la 3D peut aussi lâcher en cours de route (carte graphique saturée, contexte WebGL perdu) : on la relance ; après 3 pertes, on invite à recharger
let glFail = !GL, glLost = 0;
const use3D = () => GL && !glFail;
document.documentElement.dataset.text = textSize;

document.addEventListener("pointerdown", () => A.unlock(), { capture: true });
// curseur de volume général, toujours en haut à droite (sur petit écran : on touche la note pour l'ouvrir)
{
  const v = document.createElement("div"); v.className = "vol"; v.id = "vol";
  v.innerHTML = '<button class="vol-btn" type="button" aria-label="Couper ou remettre le son" title="Couper ou remettre le son">♪</button><input class="vol-range" type="range" min="0" max="100" step="1" aria-label="Volume général">';
  document.body.appendChild(v);
  const r = v.querySelector("input"), b = v.querySelector("button");
  const sync = () => { const m = A.isMuted(); r.value = m ? 0 : Math.round(A.masterVolume() * 100); b.classList.toggle("off", m || A.masterVolume() === 0); };
  r.oninput = () => { const x = +r.value / 100; A.unlock(); if (x === 0) { if (!A.isMuted()) A.setMuted(true); } else { A.setMaster(x); if (A.isMuted()) A.setMuted(false); } sync(); }; // à zéro on coupe le son sans oublier le dernier volume
  // la note coupe ou remet le son ; sur petit écran, un appui long dessus ouvre le curseur
  let held = false, holdT = 0;
  b.onpointerdown = () => { held = false; clearTimeout(holdT); holdT = setTimeout(() => { held = true; v.classList.add("open"); }, 450); };
  b.onpointerup = b.onpointerleave = () => clearTimeout(holdT);
  b.oncontextmenu = e => e.preventDefault();
  let spam = [];
  b.onclick = () => { if (held) return; A.unlock();
    if (S && S.phase === "lobby") { const now = Date.now(); spam = spam.filter(t => now - t < 3000).concat(now); if (spam.length >= 8) { spam = []; send({ t: "gambler" }); } } /* astuce cachée : on part parieur */
    const m = !A.isMuted(); A.setMuted(m); if (!m && A.masterVolume() === 0) A.setMaster(1); sync(); };
  document.addEventListener("pointerdown", e => { if (!v.contains(e.target)) v.classList.remove("open"); });
  sync(); setInterval(sync, 1000); // suit aussi le bouton « Couper le son » des paramètres
}
document.addEventListener("keydown", () => A.unlock(), { capture: true });

// bruitages + sous-titres optionnels
const QUICK = ["Trop facile !", "Je le savais !", "Aïe aïe aïe…", "Bien joué !", "Je l’avais sur le bout de la langue", "Qui a écrit cette question ?!", "Allez Gégé !", "On y croit !"];
const CAPTION = { sit: "grincement de chaise", start: "jingle", reveal: "roulement", announce: "jingle d’annonce", good: "ding !", bad: "buzzer", eject: "éjection", win: "fanfare", applause: "applaudissements", tick: "tic-tac", emote: "réaction" };
let capTimer = 0;
function sfx(n) {
  A.sfx(n);
  if (!captions || !CAPTION[n] || n === "tick") return;
  let c = $(".caption"); if (!c) { c = document.createElement("div"); c.className = "caption"; c.setAttribute("aria-live", "polite"); document.body.appendChild(c); }
  c.textContent = "[" + CAPTION[n] + "]"; c.hidden = false; clearTimeout(capTimer); capTimer = setTimeout(() => { c.hidden = true; }, 1800);
}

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
}
setInterval(() => { if (!S && screen === "home") send({ t: "list" }); }, 3000);

// ================= la loge : pseudo + création de personnage =================
function loge(editing) {
  screen = "loge"; leaveStage();
  const name = me ? me.name : get("name") || "", have = new Set(me ? me.badges || [] : []);
  const lockOf = (k, v) => LOCKS.find(([kk, vv, b]) => kk === k && vv === v && !have.has(b));
  const fixLocks = () => { for (const [k, v] of LOCKS) if (skin[k] === v && lockOf(k, v)) skin[k] = 0; };
  fixLocks();
  let signTxt = me ? me.sign : get("sign") || "";
  app.innerHTML = `<h1 class="logo">${GAME}</h1><div class="stripes"></div>
  <div class="panel"><h2>La loge</h2><div class="loge">
    <div><div class="preview" id="pv"></div>
      ${use3D() ? '<button class="btn ghost small" id="photo" style="margin-top:8px">Photo souvenir</button>' : ""}</div>
    <div>
      <label class="lab" for="nm">Pseudo</label>
      <input class="field" id="nm" maxlength="16" autocomplete="nickname" value="${esc(name)}" placeholder="Ton pseudo">
      <label class="lab" for="sg" style="margin-top:10px">Pancarte <small>(facultatif, 14 caractères)</small></label>
      <input class="field" id="sg" maxlength="14" value="${esc(signTxt)}" placeholder="Allez Gérard !">
      <div class="pals" aria-label="Palettes vintage">${Object.keys(PALETTES).map(p => `<button class="chip" data-pal="${esc(p)}">${esc(p)}</button>`).join("")}</div>
      <div id="traits"></div>
      <div class="row2"><button class="btn ghost" id="rnd">Au hasard</button><button class="btn ghost" id="twin">Jumeau</button>${editing ? '<button class="btn ghost" id="cancel">Annuler</button>' : ""}</div>
    </div>
  </div>
  <div id="lerr"></div>
  <button class="btn" id="go" style="margin-top:14px">${editing ? "Enregistrer" : "Entrer sur le plateau"}</button></div>`;
  if (use3D()) { try { preview = createPreview($("#pv")); preview.setSkin(skin, signTxt); } catch (e) { preview = null; } }
  const refresh = () => { traits(); preview && preview.setSkin(skin, signTxt); };
  const traits = () => {
    $("#traits").innerHTML = ORDER.map(k => {
      const T = TRAITS[k], v = skin[k], val = T.colors ? `<span class="swatch" style="background:${T.colors[v]}"></span>${v + 1}/${T.colors.length}` : esc(T.names[v]);
      return `<div class="trait"><b>${T.label}</b><button class="arr" data-k="${k}" data-d="-1" aria-label="${T.label} précédent">◀</button><span class="val">${val}</span><button class="arr" data-k="${k}" data-d="1" aria-label="${T.label} suivant">▶</button></div>`;
    }).join("");
    app.querySelectorAll(".arr").forEach(b => b.onclick = () => {
      const k = b.dataset.k, n = count(k), d = +b.dataset.d; skin[k] = (skin[k] + d + n) % n;
      for (let g = 0; g < n && lockOf(k, skin[k]); g++) skin[k] = (skin[k] + d + n) % n; // objets pas encore débloqués : on les saute
      sfx("click"); refresh();
    });
  };
  traits();
  $("#rnd").onclick = () => { skin = randomSkin(); fixLocks(); sfx("click"); refresh(); };
  $("#twin").onclick = () => { skin = recolor(skin); sfx("click"); refresh(); };
  app.querySelectorAll("[data-pal]").forEach(b => b.onclick = () => { Object.assign(skin, PALETTES[b.dataset.pal]); sfx("click"); refresh(); });
  $("#sg").oninput = e => { signTxt = e.target.value; preview && preview.setSkin(skin, signTxt.trim()); };
  if ($("#photo")) $("#photo").onclick = () => { const a = document.createElement("a"); a.href = preview.photo(); a.download = ($("#nm").value.trim() || "personnage") + " - " + GAME + ".png"; a.click(); };
  if (editing) $("#cancel").onclick = () => { preview && preview.destroy(); preview = null; home(); };
  const go = async () => {
    const n = $("#nm").value.trim().replace(/\s+/g, " ");
    if (!NAME_RE.test(n)) { $("#lerr").innerHTML = '<p class="err">Pseudo de 2 à 16 caractères : lettres, chiffres, espace, - _ .</p>'; return; }
    const r = await api("/api/login", { name: n, skin, sign: signTxt.trim() }); const j = await r.json().catch(() => ({}));
    if (!r.ok) { $("#lerr").innerHTML = `<p class="err">${esc(j.err || "Erreur, réessaie.")}</p>`; return; }
    token = j.token; me = j.me; put("token", token); put("name", me.name); put("sign", me.sign); put("skin", JSON.stringify(skin));
    sfx("start"); preview && preview.destroy(); preview = null;
    if (ws) ws.close(); else connect(); // reconnexion pour que le serveur prenne le nouveau pseudo/personnage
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
    if (m.emote) { stage && stage.emote(m.emote.seat, m.emote.e); bubble(m.emote.seat, m.emote.e); sfx("emote"); return; }
    if (m.quick) { bubble(m.quick.seat, null, QUICK[m.quick.i]); sfx("emote"); return; }
    if (m.toast) return showToast(m.toast);
    if (m.reward) { // fiche joueur mise à jour en fin d'émission (statistiques et badges dans un nouveau jeton)
      token = m.reward; put("token", token);
      api("/api/me").then(r => r.ok ? r.json() : null).then(j => { if (j) me = j; }, () => {});
      const b = m.badges || [];
      if (b.length) setTimeout(() => showToast("Nouveau badge : " + b.map(x => x.name + (x.unlock ? " (débloque " + x.unlock + ")" : "")).join(", ")), 2500);
      return;
    }
    if (m.err) {
      if (m.noroom || !S) { msg = m.noroom && !S && want === lastRoom ? "" : m.err; S = null; want = null; ss.set("code", null); put("lastRoom", null); leaveStage(); send({ t: "list" }); home(); }
      else showToast(m.err);
      return;
    }
    const prev = S; S = m.state; off = S.now - Date.now(); want = S.code; ss.set("code", S.code); put("lastRoom", JSON.stringify({ code: S.code, t: Date.now() })); msg = "";
    react(prev, S); room(); favSeat();
  };
  ws.onclose = () => {
    ws = null; if (!down) { down = true; banner(); }
    api("/api/me").then(r => { if (r.ok) setTimeout(connect, screen === "loge" ? 50 : 1500); else { S = null; me = null; token = null; put("token", null); loge(); } }, () => setTimeout(connect, 3000));
  };
}
// siège favori : retenu sur cet appareil, repris automatiquement en arrivant sur un plateau ouvert s'il est libre
function favSeat() {
  if (!S || S.phase !== "lobby" || S.isHost || S.mine >= 0 || S.out || favTried === S.code) return;
  favTried = S.code; const f = pref.get("favSeat", -1);
  if (f >= 0 && f < S.openSeats && !S.seats[f]) send({ t: "sit", seat: f });
}
function banner() { let b = $(".banner"); if (down && !b) { b = document.createElement("div"); b.className = "banner"; b.setAttribute("role", "status"); b.textContent = "Connexion perdue, reconnexion…"; document.body.appendChild(b); } if (!down && b) b.remove(); }
function showToast(t) { toast = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast = ""; if (S) room(); else if (screen === "home") home(); }, 3800); if (S) room(); else if (screen === "home") home(); }

// ================= accueil =================
function home() {
  screen = "home"; leaveStage(); banner(); A.music("lobby");
  let h = `<h1 class="logo">${GAME}</h1><div class="stripes"></div><p class="tag">Trois cœurs. Quinze secondes. Faites vos jeux.</p>
  <div class="panel me"><span>Tu joues en tant que <b>${esc(me.name)}</b>${me.wins ? ` · ${me.wins} victoire${me.wins > 1 ? "s" : ""}` : ""}</span><span><button class="linkish" id="edit">Modifier mon personnage</button> · <button class="linkish" id="out">Changer de joueur</button></span></div>
  <div class="panel"><h2>Lancer une émission</h2><div class="row2"><button class="btn" id="create">Je présente</button><button class="btn alt" id="createAuto">Partie automatique</button></div></div>
  <div class="panel"><h2>Rejoindre les gradins</h2>`;
  const fiche = profileHTML();
  if (!rooms.length) h += '<p class="note">Aucun plateau public ouvert pour l’instant.</p>';
  rooms.forEach(r => { h += `<button class="room" data-code="${esc(r.code)}"><span><b>${esc(r.code)}</b> · ${esc(r.host)}<br><small>${r.phase === "lobby" ? "Places libres" : "Émission en cours"}</small></span><span>${r.count} candidat${r.count > 1 ? "s" : ""}</span></button>`; });
  h += `<label class="lab" for="code" style="margin-top:14px">Ou entre un code</label><div class="row2"><input class="field code" id="code" maxlength="4" autocomplete="off" placeholder="ABCD"><button class="btn alt" id="join" style="width:auto">Entrer</button></div></div>`;
  h += fiche;
  if (msg) h += `<p class="err" role="alert">${esc(msg)}</p>`;
  if (toast) h += `<p class="err" role="alert">${esc(toast)}</p>`;
  const focus = document.activeElement && document.activeElement.id === "code" ? $("#code").value : null;
  app.innerHTML = h;
  if (focus !== null) { const c = $("#code"); c.value = focus; c.focus(); }
  $("#create").onclick = () => { sfx("click"); send({ t: "create" }); };
  $("#createAuto").onclick = () => { sfx("click"); send({ t: "create", auto: true }); };
  const join = () => { const c = $("#code").value.trim(); if (c) send({ t: "join", code: c }); };
  $("#join").onclick = join; $("#code").onkeydown = e => { if (e.key === "Enter") join(); };
  app.querySelectorAll(".room").forEach(b => b.onclick = () => { sfx("click"); send({ t: "join", code: b.dataset.code }); });
  $("#edit").onclick = () => loge(true);
  $("#out").onclick = () => { put("token", null); token = null; me = null; ss.set("code", null); location.reload(); };
}

// fiche joueur : statistiques gardées dans le jeton (sur cet appareil) et badges
function profileHTML() {
  const st = me.st || {}, pct = st.n ? Math.round(st.ok * 100 / st.n) : null, have = new Set(me.badges || []);
  let fav = null; for (const [c, [ok, n]] of Object.entries(st.cats || {})) if (n >= 5 && (!fav || ok / n > fav.r)) fav = { c, r: ok / n };
  const cell = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
  return `<div class="panel"><h2>Ma fiche</h2><div class="stats">${cell(st.played || 0, "émissions")}${cell(st.wins || 0, "victoires")}${cell(pct == null ? "–" : pct + " %", "bonnes réponses")}${cell(st.best || 0, "meilleure série")}${cell(st.fast || 0, "fois le plus rapide")}${cell(fav ? esc(fav.c) : "–", "thème fort")}</div>
    <p class="lab">Badges ${have.size}/${(me.allBadges || []).length}</p><div class="badges">${(me.allBadges || []).map(b => `<span class="badge${have.has(b.id) ? " on" : ""}"><b>${esc(b.name)}</b><small>${esc(b.desc)}${b.unlock ? " · débloque " + esc(b.unlock) : ""}</small></span>`).join("")}</div></div>`;
}

// ================= plateau =================
function leaveStage() {
  document.body.classList.remove("inroom"); stageEl.hidden = true; tip.hidden = true;
  if (stage) { stage.destroy(); stage = null; }
}
function ensureStage() {
  document.body.classList.add("inroom");
  if (!use3D() || stage) return;
  stageEl.hidden = false;
  try { stage = makeStage(); } catch (e) { console.warn("3D indisponible", e); stage = null; glFail = true; stageEl.hidden = true; }
}
function stageLost() { // contexte WebGL perdu : on reconstruit la salle en 3D légère, et après 3 pertes on invite à recharger la page
  glLost++; if (stage) { try { stage.destroy(); } catch {} stage = null; }
  stageEl.innerHTML = ""; stageEl.hidden = true;
  if (quality !== "low") { quality = "low"; pref.set("quality", "low"); }
  if (glLost >= 3) glFail = true;
  setTimeout(() => { if (S && screen === "room") room(); }, 1200);
}
function makeStage() {
  return createStage(stageEl, S.rows, {
    onLost: stageLost,
    onSeat(i, touch) {
      if (!S) return; const s = S.seats[i];
      if (S.canSet && s && S.phase === "lobby" && i !== S.mine) { if (confirm(`Retirer ${s.name} du plateau ?`)) send({ t: "kick", seat: i }); return; }
      if (!s && S.phase === "lobby" && !S.isHost && i < S.openSeats) { sfx("sit"); pref.set("favSeat", i); send({ t: "sit", seat: i }); return; }
      if (i === S.mine && S.phase === "lobby") { send({ t: "stand" }); return; }
      if (s) { pinned = !(pinned && tipSeat === i); tipSeat = pinned ? i : -1; fillTip(); }
    },
    onHover(i) { if (pinned) return; tipSeat = i; fillTip(); },
    onFrame() { placeTip(); placeBubbles(); placeSay(); }, // bulles recalées à chaque image (suivent la caméra)
    beat: A.beat, // mur d'ampoules au rythme de la musique
    onBurst() { if (Math.random() < 0.6) A.sfx("pop"); }, // feux d'artifice
  }, { low: quality === "low", decor });
}
function fillTip() {
  const s = S && tipSeat >= 0 && S.seats[tipSeat];
  if (!s) { tip.hidden = true; return; }
  const hearts = S.phase === "lobby" ? "" : s.score != null ? ` · ${s.score} pts` : s.h > 0 ? ` <span class="h">${"♥".repeat(s.h)}</span>` : " · éliminé";
  const jk = S.phase !== "lobby" && S.opts && S.opts.joker && !S.opts.marathon ? (s.joker ? "" : ' <span class="jkc" title="Joker en main">J</span>') : ""; // petite carte J tant que le joker n'est pas joué
  const team = S.teams && s.team != null && S.teams[s.team] ? `<br><small style="color:${S.teams[s.team].col}">● Équipe ${esc(S.teams[s.team].name)}</small>` : "";
  tip.innerHTML = esc(s.name) + (s.bot ? ' <small>(bot)</small>' : "") + hearts + jk + team + (S.canSet && S.phase === "lobby" && tipSeat !== S.mine ? '<br><small>clic : retirer</small>' : ""); tip.hidden = false; placeTip();
}
function placeTip() {
  if (tip.hidden || !stage || tipSeat < 0) return;
  const p = stage.headScreen(tipSeat); if (!p) { tip.hidden = true; return; }
  tip.style.left = Math.max(60, Math.min(innerWidth - 60, p.x)) + "px"; tip.style.top = p.y + "px";
}
// bulles de réaction au-dessus des têtes
const BUBBLE = { wave: "Coucou !", clap: "Clap clap !", dance: "♪ ♫", lol: "Haha !", ohno: "Oh non…", bravo: "Bravo !", think: "Hmm…", facepalm: "Aïe aïe aïe", cry: "Snif…", love: "♥ ♥ ♥", flex: "Trop facile !", yodel: "Yodelé-hiii !", salute: "Respect.", shrug: "Aucune idée…" };
const EMOTE_LIST = [["wave", "Salut"], ["clap", "Applaudir"], ["dance", "Danser"], ["lol", "Haha"], ["ohno", "Oh non"], ["bravo", "Bravo"], ["think", "Réfléchir"], ["facepalm", "Facepalm"], ["cry", "Pleurer"], ["love", "Cœurs"], ["flex", "Frimer"], ["yodel", "Yodler"], ["salute", "Saluer"], ["shrug", "Bof"]];
function bubble(seat, e, text) {
  const el = document.createElement("div"); el.className = "bubble" + (text ? " quick" : ""); el.textContent = text || BUBBLE[e] || "!"; document.body.appendChild(el);
  bubbles.push({ seat, el, until: Date.now() + (text ? 3200 : 2200) }); placeBubbles();
}
function placeBubbles() {
  const now = Date.now();
  bubbles = bubbles.filter(b => { if (b.until < now || !stage) { b.el.remove(); return false; } const p = stage.headScreen(b.seat); if (!p) { b.el.style.display = "none"; return true; } b.el.style.display = ""; b.el.style.left = p.x + "px"; b.el.style.top = (p.y - 30) + "px"; return true; });
}

// ---- voix du présentateur ----
// « babble » (par défaut) : Gégé babille comme une marionnette et sa phrase s affiche dans une bulle ;
// « tts » : voix de synthèse de l appareil (option, on choisit une voix « naturelle » si elle existe) ; « off » : silence.
let voiceMode = pref.get("voiceMode", null); // null = automatique : la voix de Gégé (ou son babillage) avec le présentateur virtuel, rien avec un humain
let VM = null; // manifeste des fichiers de voix (public/voice/manifest.json), absent tant qu'ils ne sont pas générés
// Voix enregistrée (scripts/voice-f5.js + voice-f5.py) : si public/voice/manifest.json existe, Gégé parle ; sinon il babille.
fetch("/voice/manifest.json").then(r => r.ok ? r.json() : null).then(m => { VM = m; }, () => {});
const hasVoice = () => !!(VM && Object.keys(VM.lines || {}).length);
const voiceNow = () => { const m = voiceMode || (S && S.autoHost ? "voice" : "off"); return m === "voice" && !hasVoice() ? "babble" : m; };
const lineClip = key => { const ids = VM && VM.lines[key]; return ids && ids.length ? "/voice/l/" + ids[Math.floor(Math.random() * ids.length)] + ".mp3" : null; };
const qClip = id => id ? "/voice/q/" + id + ".mp3" : null;
let frVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)), nat = v => /natural|online|neural|google|premium|enhanced/i.test(v.name);
  frVoice = vs.find(v => nat(v) && /CH/i.test(v.lang)) || vs.find(nat) || null; // seulement une voix de bonne qualité ; sinon on babille
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
const pick = a => a[Math.floor(Math.random() * a.length)];
let sayEl = null, sayUntil = 0;
function showSay(text, ms) {
  if (!sayEl) { sayEl = document.createElement("div"); sayEl.className = "hostsay"; sayEl.setAttribute("aria-live", "polite"); document.body.appendChild(sayEl); }
  sayEl.textContent = text; sayEl.hidden = false; sayUntil = Date.now() + ms; placeSay();
}
function placeSay() {
  if (!sayEl || sayEl.hidden) return;
  if (Date.now() > sayUntil || screen !== "room") { sayEl.hidden = true; return; }
  const p = stage && stage.hostScreen ? stage.hostScreen() : null;
  if (p) { // jamais sous l'écran de la télé : si la tête de Gégé est trop haute, la bulle descend juste sous l'écran
    const tv = $(".tv"), floor = tv ? tv.getBoundingClientRect().bottom + sayEl.offsetHeight + 16 : 0;
    sayEl.classList.remove("fixed"); sayEl.style.left = Math.max(130, Math.min(innerWidth - 130, p.x)) + "px"; sayEl.style.top = Math.max(p.y, floor) + "px";
  }
  else sayEl.classList.add("fixed");
}
setInterval(placeSay, 200); // filet de sécurité si l'image 3D est en pause
function say(text, delay = 0, spoken, clips) {
  const mode = voiceNow(); if (mode === "off") return;
  clips = (clips || []).filter(Boolean);
  if (mode === "voice" && clips.length) { // voix enregistrée ; si un fichier manque, babillage
    setTimeout(() => A.voice(clips).then(d => showSay(text, Math.max(2500, d * 1000 + 800)), () => { const d = A.babble(text); showSay(text, Math.max(2600, d * 1000 + 1800)); }), delay);
    return;
  }
  setTimeout(() => {
    if (mode === "tts" && frVoice && !A.isMuted()) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(spoken || text); u.voice = frVoice; u.lang = frVoice.lang; u.rate = 1.05; u.volume = Math.min(1, A.volumes().sfx + 0.2);
      u.onstart = () => A.duck(true); u.onend = u.onerror = () => A.duck(false);
      speechSynthesis.speak(u); showSay(text, 2500 + text.length * 55);
    } else { const d = A.babble(text); showSay(text, Math.max(2600, d * 1000 + 1800 + text.length * 25)); }
  }, delay);
}
const nameList = a => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1];
// textes des répliques (voice-lines.js côté serveur) : mêmes phrases que le script d'enregistrement
let TXT = {};
fetch("/api/lines").then(r => r.json()).then(j => { TXT = j; }, () => {});
const line = (key, fallback) => { const v = TXT[key]; return v && v.length ? v[Math.floor(Math.random() * v.length)] : fallback; };

function speakFor(prev, S) {
  if (prev.phase === "lobby" && S.phase === "lobby" && !prev.startAt && S.startAt) say(line("countdown", "Plus que vingt secondes !"), 0, null, [lineClip("countdown")]);
  if (prev.phase === "lobby" && S.phase === "wait") say(line("intro", "Bonsoir et bienvenue dans Les Paris Sont Ouverts !"), 600, null, [lineClip("intro")]);
  if (prev.phase !== "ann" && S.phase === "ann") {
    const alive = S.seats.filter(s => s && s.h > 0).length, wasAlive = prev.seats.filter(s => s && s.h > 0).length;
    const finale = alive === 2 && (S.burnt || []).length > 0 && wasAlive !== 2; // annoncée une seule fois
    const ann = line("ann:" + S.ann.cat, `Et maintenant… ${S.ann.cat} !`) + (S.ann.kind === "tf" ? " " + line("tf", "Vrai ou faux ?") : "");
    const rp = S.repeche || [], rep = rp.length ? line("repechage", "Coup de théâtre ! Des parieurs reviennent sur le plateau !") + " (" + rp.map(x => x.name).join(", ") + ") " : ""; // les noms s’affichent, la voix enregistrée n’en dit aucun
    if (rp.length) sfx("win");
    say(rep + (finale ? line("finale", "C’est la finale !") + " " + ann : ann), S.ann.wheel ? 2700 : 300, null, [rp.length ? lineClip("repechage") : null, finale ? lineClip("finale") : null, lineClip("ann:" + S.ann.cat)]); // pendant que la roue ralentit
  }
  if (prev.phase !== "q" && S.phase === "q") {
    if (voiceNow() === "voice" && S.q.vq) say(S.q.text, 0, null, [qClip(S.q.vq)]); // Gégé lit la question (si enregistrée)
    else say(line("go", "À vous de jouer !"), 0, S.q.text, [lineClip("go")]);
  }
  if (prev.phase === "q" && S.phase === "rev") {
    const before = S.seats.filter(s => s && (s.h > 0 || s.lost)), ok = before.filter(s => s.skip || s.pick === S.q.correct).length; // joker = bonne réponse
    const out = S.seats.filter(s => s && s.lost && s.h <= 0).map(s => s.name);
    const comment = S.tie ? "tie" : out.length ? (out.length > 1 ? "ejectMany" : "eject") : !ok ? "nobody" : ok === before.length ? "allGood" : S.q.fastest && (S.maxQ || Math.random() < 0.4) ? "fastest" : S.maxQ ? "" : "mixed"; // en marathon, pas de phrase sur les cœurs
    const good = S.q.kind === "tf" ? (S.q.correct === 0 ? "Vrai, c’était bien " + S.q.prop : "Faux ! La bonne réponse était " + S.q.answer) : S.q.kind === "rank" ? "Voici le bon ordre !" : "La bonne réponse était : " + S.q.opts[S.q.correct]; // classement : pas de réponse unique
    let t = good + ". " + line(comment, "");
    if (out.length && !S.tie) t += " (" + nameList(out.slice(0, 4)) + (out.length > 4 ? "…" : "") + ")"; // les pseudos s'affichent, ils ne sont pas prononcés
    say(t, 500, null, [qClip(S.q.vr), lineClip(comment)]);
  }
  if (prev.phase !== "end" && S.phase === "end") {
    const w = S.winners.map(x => x.name);
    const k = S.winTeam >= 0 ? "teamWin" : S.maxQ ? "marathonEnd" : w.length > 1 ? "tieEnd" : "winner";
    say(line(k, "Bravo !") + " (" + nameList(w.slice(0, 4)) + (w.length > 4 ? "…" : "") + ")", 800,
      null, [lineClip(w.length > 1 ? "tieEnd" : "winner"), S.autoHost ? lineClip("outro") : null]);
  }
}

// sons et musique selon les changements d'état
function react(prev, S) {
  if (S.phase !== "q") A.stopClip();
  A.music(S.phase === "q" && S.q && (S.q.tune || S.q.audio) ? "off" : S.phase === "q" || S.phase === "est" ? "think" : S.phase === "end" ? "end" : "lobby"); // blind test : silence pour écouter l'extrait
  // (murmure de foule continu retiré : il sonnait comme des vagues)
  if (!prev || prev.code !== S.code) { if (S.autoHost && S.phase === "lobby") say(line("welcome", "Bienvenue sur le plateau !"), 1200, null, [lineClip("welcome")]); return; }
  speakFor(prev, S);
  const prevIds = new Set(prev.seats.filter(Boolean).map(s => s.id));
  if (S.phase === "lobby" && S.seats.some(s => s && !prevIds.has(s.id))) sfx("sit");
  if (prev.phase === "lobby" && S.phase === "wait") { openUntil = Date.now() + 5000; sfx("win"); setTimeout(() => sfx("applause"), 900); setTimeout(() => S && room(), 5100); }
  if (prev.phase !== "ann" && S.phase === "ann") { A.jingle(S.ann.cat); if (captions) sfx("announce"); }
  if (prev.phase !== "q" && S.phase === "q") { sfx("start"); if (S.q && S.q.tune) setTimeout(() => S && S.phase === "q" && A.tune(S.q.tune), 700); if (S.q && S.q.audio) A.playClip("/api/extrait/" + S.q.audio); }
  if (prev.phase !== "est" && S.phase === "est") { sfx("announce"); say(line("departage", "Égalité parfaite en finale ! Place à la question de départage : le plus proche l’emporte !"), 300, null, [lineClip("departage")]); }
  if (prev.phase === "q" && S.phase === "rev") {
    revAt = Date.now();
    const mine = S.mine >= 0 && S.seats[S.mine];
    if (mine) setTimeout(() => sfx(mine.lost ? "bad" : "good"), 400); // joker = bonne réponse
    if (mine && mine.bonus) setTimeout(() => { sfx("pick"); showToast("+1 cœur : trois bonnes réponses d’affilée !"); }, 1200);
    if (S.seats.some(s => s && s.lost && s.h <= 0)) setTimeout(() => sfx("eject"), 1300);
    if (S.tie) showToast("Tout le monde est tombé en même temps : départage, chacun repart avec 1 cœur !");
  }
  if (prev.phase !== "end" && S.phase === "end") { sfx("win"); setTimeout(() => sfx("applause"), 400); }
  // présentateur : prévenu quand le candidat désigné a choisi, ou quand tout le monde a voté
  if (S.isHost && S.catChoices) {
    if (S.picked && !prev.picked) { sfx("pick"); showToast(S.picker.name + " a choisi : " + S.picked); }
    const n = S.votes ? S.votes.reduce((a, b) => a + b, 0) : 0, pn = prev.votes ? prev.votes.reduce((a, b) => a + b, 0) : 0;
    if (S.pickMode === "vote" && S.voters && n >= S.voters && pn < S.voters) { sfx("pick"); showToast("Tout le monde a voté !"); }
  }
  if (!prev.hostAway && S.hostAway) showToast("Le présentateur est absent : l’émission continue en pilote automatique.");
}
function meter(pct) { // applaudimètre à aiguille
  const a = -90 + pct * 1.8;
  return `<div class="meter" aria-label="Applaudimètre : ${pct} % de bonnes réponses"><svg viewBox="0 0 120 70" width="120" height="70"><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="#c8372d" stroke-width="10"/><path d="M10 62 A50 50 0 0 1 60 12" fill="none" stroke="#e7a72a" stroke-width="10"/><path d="M60 12 A50 50 0 0 1 110 62" fill="none" stroke="#7fae3c" stroke-width="10" stroke-dasharray="0"/><line x1="60" y1="62" x2="60" y2="20" stroke="#f2e3c6" stroke-width="4" stroke-linecap="round" style="transform-origin:60px 62px;transform:rotate(${a}deg);transition:transform 1.2s cubic-bezier(.3,1.6,.5,1)"/><circle cx="60" cy="62" r="6" fill="#f2e3c6"/></svg><b>${pct} %</b></div>`;
}

let lastTvKey = "";
function room() {
  screen = "room"; ensureStage(); if (stage) stage.set(S); banner();
  const PH = { lobby: "Plateau ouvert", wait: "En coulisses", ann: "Annonce", q: "Question", rev: "Réponse", end: "Générique", est: "Départage" };
  let h = `<div class="tv"><div class="screen"><div class="bar"><span>Présenté par <b style="letter-spacing:0">${esc(S.host.name)}</b></span><span>Salle <b>${esc(S.code)}</b></span><span>${S.finale ? '<b class="finale-tag">Finale</b> ' : ""}${PH[S.phase]}${S.round ? " · Q" + S.round + (S.maxQ ? "/" + S.maxQ : "") : ""}</span></div>`;
  if (S.teams && S.phase !== "lobby") h += `<div class="teambar">${S.teams.map((t, k) => `<span class="${S.winTeam === k ? "won" : ""}" style="--c:${t.col}">${esc(t.name)} <b>${S.maxQ ? t.score + " pts" : t.alive + "/" + t.n}</b></span>`).join("")}</div>`;
  let ctl = "";
  const spect = !S.isHost && S.mine < 0, O = S.opts || {};
  if (S.phase === "lobby") {
    const themeLine = S.cats.length === S.catCount ? "Tous les thèmes" : "Thèmes : " + S.cats.map(esc).join(", ");
    const lvTxt = (S.levels || [1, 2, 3]).length < 3 ? "difficulté : " + S.levels.map(v => LEVELS[v - 1][1].toLowerCase()).join(" + ") : "";
    const md = modeOf(O), extras = md && md !== "classique" ? [lvTxt, "mode " + MODES.find(x => x[0] === md)[1].toLowerCase(), O.auto && !S.autoHost && "pilote automatique", O.rows < 8 && O.rows + " rangées", O.priv && "salle privée"].filter(Boolean) : [lvTxt, O.images && "questions en images", O.marathon && "marathon", O.teams && O.teams + " équipes", O.think !== 15 && O.think + " s pour répondre", O.bonusHeart && "cœur bonus", O.tf && "vrai ou faux", O.progressive && "difficulté progressive", !O.joker && "sans joker", O.auto && "pilote automatique", O.tiebreak && "départage", O.pickMode === "host" && "thème au choix", O.pickMode === "vote" && "thème voté", O.pickMode === "random" && "thème choisi par un candidat", O.rows < 8 && O.rows + " rangées", O.priv && "salle privée"].filter(Boolean);
    h += `<div class="mid"><h2>${S.count} candidat${S.count > 1 ? "s" : ""} installé${S.count > 1 ? "s" : ""}</h2><p>${S.autoHost ? (S.count < S.min ? "Encore " + (S.min - S.count) + " candidat" + (S.min - S.count > 1 ? "s" : "") + " pour pouvoir commencer." : S.isOwner ? "Lance l’émission quand tout le monde est installé." : esc(S.ownerName || "Le créateur de la salle") + " va lancer l’émission.") + (S.mine < 0 ? " Touche une chaise libre pour t’installer." : "") : S.isHost ? "Minimum " + S.min + " pour commencer l’émission." : S.mine >= 0 ? "Tu es installé. Touche ton siège pour le quitter." : "Touche une chaise libre dans les gradins pour t’installer."}</p><p class="themes-line">${themeLine}${extras.length ? " · " + extras.join(" · ") : ""}</p>${teamPick()}${modePick()}</div>`;
    if (S.isHost) ctl = `<button class="btn ctl" data-a="start"${S.count < S.min ? " disabled" : ""}>Commencer l’émission</button>`;
    if (S.isOwner) ctl = `<button class="btn ctl" data-a="start"${S.count < S.min ? " disabled" : ""}>Commencer l’émission</button>`;
  } else if (S.phase === "end") {
    const w = S.winners;
    const tw = S.winTeam >= 0 && S.teams ? S.teams[S.winTeam] : null;
    const title = tw ? `L’équipe ${esc(tw.name)} gagne !` : w.length > 1 ? "Égalité !" : esc(w[0] ? w[0].name : "?") + (S.maxQ ? " remporte le marathon !" : " est le roi du gradin !");
    const sub = tw || w.length > 1 ? w.slice(0, 8).map(x => esc(x.name)).join(", ") + (w.length > 8 ? "…" : "") : S.maxQ ? (w[0] && w[0].score) + " points." : "Dernier debout de l’émission.";
    const lq = S.history && S.history[S.history.length - 1]; // la réponse de la dernière question, pour ne pas rester sur sa faim
    const lastQ = lq ? `<p class="lastq"><small>${lq.est ? "Question de départage" : "Dernière question"} · ${esc(lq.cat)}</small>${esc(lq.text)}<br>Réponse : <b>${esc(lq.answer)}</b></p>` : "";
    h += `<div class="mid win"><h2${tw ? ` style="color:${tw.col}"` : ""}>${title}</h2><p>${sub}${S.autoHost ? " Nouveau plateau dans quelques secondes." : ""}</p>${lastQ}</div>`;
    if (S.isHost || S.isOwner) ctl = '<button class="btn ctl" data-a="again">' + (S.isOwner ? "Rouvrir la salle maintenant" : "Nouvelle émission") + '</button>';
  } else if (S.phase === "est") {
    h += estHTML();
  } else if (S.phase === "ann") {
    h += wheelHTML(); // pas de panneau de paris pendant la roue : il apparaît avec la question
  } else if (!S.q) {
    h += spect ? `<div class="mid"><h2>${S.out ? "Tu as été éjecté du plateau" : "Émission en cours"}</h2><p>${S.out ? (S.bank ? "Mais la partie continue : parie tes bucks sur les candidats encore en jeu !" : "Reste pour voir qui sera le roi du gradin.") : "Tu regardes en spectateur. Tu pourras t’installer à la prochaine émission."}</p>${bankHTML()}</div>`
      : `<div class="mid"><h2>L’émission va commencer…</h2>${rulesHTML()}${nextThemeHTML()}</div>`;
    if (S.isHost) ctl = challengeButtons();
  } else {
    const q = S.q, rev = S.phase === "rev", mineS = S.mine >= 0 && S.seats[S.mine], skipped = mineS && mineS.skip, can = !rev && mineS && mineS.h > 0 && !skipped;
    const picks = q.opts.map(() => 0); if (rev) S.seats.forEach(s => { if (s && s.pick >= 0) picks[s.pick]++; });
    const total = picks.reduce((a, b) => a + b, 0), tf = q.kind === "tf", L = tf ? "VF" : "ABCD";
    const myC = S.myChoice >= 0 ? S.myChoice : !rev && pending && pending.round === S.round ? pending.i : -1;
    const bp = spect && S.bank ? bankParts() : null, BK = S.bank, betAns = !!(bp && !rev && BK.open && BK.ans && BK.bal + (BK.bet ? BK.bet.stake : 0) > 0);
    if (bp) h += bp.top;
    h += `<span class="cat">${esc(q.cat)}</span>${tf ? '<span class="cat tf">Vrai ou faux</span>' : ""}${q.lvl ? `<span class="lvl" title="Difficulté : ${LEVELS[q.lvl - 1][1].toLowerCase()}" aria-label="Difficulté : ${LEVELS[q.lvl - 1][1].toLowerCase()}">${"★".repeat(q.lvl)}${"☆".repeat(3 - q.lvl)}</span>` : ""}`;
    h += `<div class="qtext">${esc(q.text)}</div>`;
    if (q.img) h += `<div class="qimg" role="img" aria-label="Image à reconnaître">${q.img}</div>`; // dessin généré par le serveur (drapeaux, cartes)
    if (q.photo) { // photo : un détail zoomé pendant la question, l'image entière se dévoile à la réponse
      const [fx, fy] = q.photo.focus, el = rev ? Math.max(0, (Date.now() - revAt) / 1000) : 0;
      h += `<div class="qphoto${rev ? " open" : ""}" style="--z:${q.photo.zoom}"><img src="${esc(q.photo.src)}" alt="" style="transform-origin:${fx}% ${fy}%;animation-delay:-${el}s"></div>`;
    }
    if (tf) h += `<div class="prop">Réponse proposée : <b>${esc(q.prop)}</b></div>`;
    h += rev ? "" : '<div class="qrow"><div class="clock" id="clk">15</div><div class="timer"><i id="tbar"></i></div></div>';
    if (!rev && skipped) h += '<p class="jk">Joker joué : cette question compte comme une bonne réponse.</p>';
    const rank = q.kind === "rank";
    if (rank && rankRound !== S.round) { rankSel = []; rankRound = S.round; }
    if (q.kind === "tune" && !rev) h += '<button class="btn ghost small replay" id="replay">Réécouter l’extrait</button>';
    if (rank) h += rankHTML(q, rev, can);
    else h += `<div class="opts${tf ? " two" : ""}">` + q.opts.map((o, i) => {
      let c = "opt", icon = ""; if (rev) { if (i === q.correct) { c += " good"; icon = '<span class="ic" aria-label="bonne réponse">✓</span>'; } else if (i === S.myChoice) { c += " bad"; icon = '<span class="ic" aria-label="ta réponse, fausse">✗</span>'; } } else if (i === myC) { c += " sel"; icon = '<span class="ic" aria-label="ton choix">●</span>'; }
      const stat = rev && total && !rank ? `<small>${Math.round(picks[i] * 100 / total)} %</small>` : "";
      const tv = S.tvotes && S.tvotes[i] && S.tvotes[i].length ? `<span class="tvotes">${S.tvotes[i].map(esc).join(", ")}</span>` : ""; // mode équipes : qui a voté quoi
      if (rev && S.teamPick === i && i !== q.correct) c += " team-bad"; if (!rev && S.tvotes && i !== myC && S.tvotes[i] && S.tvotes[i].length) c += " team-voted";
      if (bp && BK.bet && BK.bet.kind === "ans" && BK.bet.i === i && !rev) { c += " sel"; icon = '<span class="ic" aria-label="ton pari">●</span>'; }
      if (betAns) return `<button class="${c} bet-opt" data-beta="${i}"><span class="l">${L[i]}</span><span>${esc(o)}</span><small>×${String(BK.ans).replace(".", ",")}</small></button>`; // le parieur mise sur cette réponse
      return `<button class="${c}" data-i="${i}"${can ? "" : " disabled"}><span class="l">${L[i]}</span><span>${esc(o)}${tv}</span>${icon}${stat}</button>`;
    }).join("") + "</div>";
    if (bp) h += bp.bottom;
    if (!rev && can && S.myJoker) h += '<button class="btn ghost small joker" id="joker" title="Une fois par émission : tu passes cette question sans perdre de cœur (touche J)">Joker</button>';
    if (rev) {
      const before = S.seats.filter(s => s && (s.h > 0 || s.lost)), ok = rank ? before.filter(s => !s.lost).length : before.filter(s => s.skip || s.pick === q.correct).length, F = q.fastest;
      const lines = [
        tf && `<p class="fact"><b>Réponse :</b> ${esc(q.answer)}</p>`,
        F && `<p class="fast">Le plus rapide : <b>${esc(F.name)}</b> en ${(F.ms / 1000).toFixed(1).replace(".", ",")} s</p>`,
        mineS && mineS.bonus && '<p class="fast">+1 cœur : trois bonnes réponses d’affilée !</p>',
        mineS && S.maxQ && `<p class="fast">Ton score : <b>${mineS.score} pts</b>${mineS.gain ? " (+" + mineS.gain + ")" : ""}</p>`,
        q.fact && `<p class="fact"><b>Le saviez-vous ?</b> ${esc(q.fact)}</p>`,
        S.paused ? '<p class="nx"><b>Émission en pause</b></p>' : S.nextAt && `<p class="nx">Question suivante dans <b id="nx"></b> s</p>`,
      ].filter(Boolean).join("");
      h += `<div class="after">${before.length ? meter(Math.round(ok * 100 / before.length)) : ""}<div>${lines}</div></div>` + nextThemeHTML();
    }
    if (rev && S.isHost && !S.winners.length) ctl = challengeButtons();
  }
  h += "</div></div>";
  if (!use3D()) h += `<div class="nogl" role="alert"><p>${GL ? "La 3D s’est arrêtée sur cet appareil (carte graphique saturée)." : "La 3D ne démarre pas sur ce navigateur. Vérifie que l’accélération graphique est activée (Chrome : Paramètres, Système)."}</p><button class="btn small" id="reload3d">Recharger la page</button></div>`;
  const seated = S.mine >= 0;
  const hostLobby = S.canSet && S.phase === "lobby" && S.allCats;
  // à gauche : réglages de l'émission ; à droite : le reste (le plein écran est dans les paramètres)
  const canPause = (S.isOwner || S.isHost) && (O.auto || S.autoHost) && ["wait", "ann", "q", "rev"].includes(S.phase) && !S.winners.length;
  const left = [
    canPause && `<button class="chip${S.paused ? " on" : ""}" data-a="pause">${S.paused ? "Reprendre" : "Pause"}</button>`,
    hostLobby && `<button class="chip${panel === "themes" ? " on" : ""}" data-p="themes">Thèmes ${S.cats.length}/${S.allCats.length}</button>`,
    hostLobby && `<button class="chip${panel === "opts" ? " on" : ""}" data-p="opts">Options</button>`,
    (S.isHost || S.autoHost) && `<button class="chip${panel === "invite" ? " on" : ""}" data-p="invite">Inviter</button>`,
  ].filter(Boolean).join("");
  const right = [
    seated && `<button class="chip${panel === "emotes" ? " on" : ""}" data-p="emotes">Réagir</button>`,
    `<button class="chip${panel === "settings" ? " on" : ""}" data-p="settings">Paramètres</button>`,
    '<button class="chip" id="quit">Quitter</button>',
  ].filter(Boolean).join("");
  if (GL) h += `<button class="chip decor-top${panel === "decor" ? " on" : ""}" data-p="decor">Décor</button>`; // en haut à gauche, en face du son
  h += `<div class="dock"><div class="side left">${left}</div>${ctl || ""}<div class="side right">${right}</div></div>`;
  h += panelHTML(hostLobby, seated);
  if (S.hostAway && !S.isHost) h += '<div class="pill">Pilote automatique</div>';
  if (S.paused && S.phase !== "rev") h += `<div class="toast">${S.phase === "wait" ? "Émission en pause" : "Pause après cette question"}</div>`;
  if (toast) h += `<div class="toast" role="alert">${esc(toast)}</div>`;
  if (Date.now() < openUntil) h += `<div class="opening" aria-hidden="true"><div><small>Ce soir, en direct</small><h1>${GAME}</h1><p>${S.count} candidats · ${O.marathon ? "marathon de 20 questions" : "3 cœurs"} · ${(O.think || 15)} secondes</p></div></div>`;
  if (S.phase === "end" && S.ranking) h += credits();
  const sheet0 = app.querySelector(".sheet"), keep = sheet0 ? { p: panel, y: sheet0.scrollTop } : null;
  // l'écran géant garde sa position de défilement, et le panneau des paris n'est pas recréé s'il n'a pas changé (sinon un appui en cours se perd)
  const cr0 = app.querySelector(".credits"), crHTML0 = cr0 ? cr0.outerHTML : null; // le générique garde sa position de défilement
  const tv0 = app.querySelector(".tv"), tvY = tv0 ? tv0.scrollTop : 0, bank0 = [...app.querySelectorAll(".bank")], bankHTML0 = bank0.map(e => e.outerHTML);
  app.innerHTML = h;
  const sheet1 = app.querySelector(".sheet"); if (sheet1 && keep && keep.p === panel) sheet1.scrollTop = keep.y;
  { const cr1 = app.querySelector(".credits"); if (cr1 && cr0 && cr1.outerHTML === crHTML0) cr1.replaceWith(cr0); else if (cr1) rollCredits(cr1); }
  [...app.querySelectorAll(".bank")].forEach((e, k) => { if (bank0[k] && e.outerHTML === bankHTML0[k]) e.replaceWith(bank0[k]); });
  const tvKey = S.phase + "|" + S.round; // nouvelle étape de l'émission : on revient en haut de l'écran
  const tv1 = app.querySelector(".tv"); if (tv1 && tv0 && tvY && tvKey === lastTvKey) tv1.scrollTop = tvY; lastTvKey = tvKey;
  app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { sfx("click"); send({ t: b.dataset.a, cat: b.dataset.cat }); });
  app.querySelectorAll(".opt[data-i]:not(:disabled)").forEach(b => b.onpointerdown = e => { if (e.button === 0) answer(+b.dataset.i); });
  if ($("#joker")) $("#joker").onpointerdown = e => { if (e.button === 0) joker(); };
  app.querySelectorAll("[data-rk]").forEach(b => b.onpointerdown = () => { const i = +b.dataset.rk; if (rankSel.includes(i)) return; rankSel.push(i); sfx("click"); room(); });
  if ($("#rkClear")) $("#rkClear").onclick = () => { rankSel = []; room(); };
  if ($("#rkGo")) $("#rkGo").onclick = () => { if (rankSel.length === 4) { sfx("pick"); send({ t: "answer", order: rankSel }); } };
  if ($("#replay")) $("#replay").onclick = () => { if (S.q && S.q.tune) A.tune(S.q.tune); if (S.q && S.q.audio) A.playClip("/api/extrait/" + S.q.audio); };
  if ($("#estGo")) { const go = () => { const v = +$("#estv").value; if ($("#estv").value !== "" && Number.isFinite(v)) { sfx("pick"); send({ t: "est", v }); } }; $("#estGo").onclick = go; $("#estv").onkeydown = e => { if (e.key === "Enter") go(); }; }
  app.querySelectorAll("[data-frac]").forEach(b => b.onclick = () => { // changer la mise après avoir choisi : le pari en cours prend la nouvelle somme
    betFrac = +b.dataset.frac; const B = S.bank, K = B && B.open && B.bet;
    betStake = Math.max(1, Math.floor((B ? B.bal + (B.bet ? B.bet.stake : 0) : 0) * betFrac));
    if (K && K.stake !== betStake) send({ t: "bet", kind: K.kind, stake: betStake, ...(K.kind === "maj" ? { side: K.side } : K.kind === "ans" ? { i: K.i } : { seat: K.seat }) });
    room(); });
  const bet = (b, o) => { sfx("pick"); send(b.classList.contains("sel") && S.bank && S.bank.bet && S.bank.bet.stake === betStake ? { t: "unbet" } : { t: "bet", stake: betStake, ...o }); };
  app.querySelectorAll("[data-bet]").forEach(b => b.onclick = () => bet(b, { kind: "maj", side: b.dataset.bet === "maj1" }));
  app.querySelectorAll("[data-beta]").forEach(b => b.onclick = () => bet(b, { kind: "ans", i: +b.dataset.beta }));
  app.querySelectorAll("[data-betp]").forEach(b => b.onclick = () => bet(b, { kind: b.dataset.kind || "player", seat: +b.dataset.betp }));
  app.querySelectorAll("[data-vote]").forEach(b => b.onpointerdown = () => { sfx("pick"); send({ t: "vote", cat: b.dataset.vote }); });
  app.querySelectorAll("[data-pickcat]").forEach(b => b.onpointerdown = () => { sfx("pick"); send({ t: "pickcat", cat: b.dataset.pickcat }); });
  app.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { const m = MODES.find(x => x[0] === b.dataset.mode); sfx("click"); send({ t: "opts", opts: { ...MODE_BASE, ...m[3] } }); send({ t: "levels", levels: m[0] === "blindjv" ? [2, 3] : [1, 2, 3] }); // difficulté progressive : les trois niveaux, sauf Anime & JV (pas de questions faciles par défaut)
    if (m[4]) send({ t: "cats", cats: m[4] }); else if (blindOnly()) send({ t: "cats", cats: S.allCats.map(c => c.name) }); });
  app.querySelectorAll("[data-team]").forEach(b => b.onclick = () => { sfx("click"); send({ t: "team", team: +b.dataset.team }); });
  app.querySelectorAll("[data-qm]").forEach(b => b.onclick = () => send({ t: "quick", i: +b.dataset.qm }));
  app.querySelectorAll("[data-e]").forEach(b => b.onclick = () => send({ t: "emote", e: b.dataset.e }));
  app.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { panel = panel === b.dataset.p ? "" : b.dataset.p; room(); });
  $("#quit").onclick = () => { ss.set("code", null); put("lastRoom", null); location.href = "/" + location.search; };
  if ($("#report")) $("#report").onclick = () => { const note = prompt("Qu’est-ce qui ne va pas ? (facultatif)") || ""; send({ t: "report", note }); };
  if ($("#tvm")) $("#tvm").onclick = toggleFull;
  if ($("#reload3d")) $("#reload3d").onclick = () => location.reload();
  bindPanel();
  fillTip(); tickClock(); fitStage();
}
// équipes : choix de l'équipe dans le hall (les spectateurs voient la répartition)
// modes de jeu : un clic règle tout d'un coup (on peut encore affiner dans Options)
const MODE_BASE = { think: 15, joker: true, bonusHeart: false, tf: false, teams: 0, marathon: false, progressive: true, images: false, tuneLong: false, pickMode: "off", tiebreak: true };
const MODES = [
  ["classique", "Classique", "Trois vies, le dernier debout gagne.", {}],
  ["marathon", "Marathon", "20 questions, le meilleur score gagne.", { marathon: true }],
  ["equipes", "Équipes", "Deux équipes qui votent leurs réponses.", { teams: 2, pickMode: "vote", marathon: true }],
  ["images", "Images", "Que des questions en images.", { images: true, think: 20 }],
  ["blindjv", "Anime & JV", "Musiques, questions et lieux d’animés et de jeux.", { tuneLong: true, joker: false }, ["Anime", "Jeux vidéo", "Blind test Jeux vidéo", "Blind test Animé"]],
];
const sameCats = c => !!(S && S.cats && S.cats.length === c.length && c.every(x => S.cats.includes(x)));
const blindOnly = () => MODES.some(m => m[4] && sameCats(m[4])); // un mode à thèmes imposés est actif
const modeOf = O => { for (const [id, , , d, cats] of MODES) { const b = { ...MODE_BASE, ...d }; if (cats ? !sameCats(cats) : blindOnly()) continue; if (Object.keys(b).every(k => (O[k] ?? MODE_BASE[k]) === b[k])) return id; } return null; };
function modePick() {
  if (!S.canSet || S.phase !== "lobby") return "";
  const cur = modeOf(S.opts || {});
  return `<div class="modes">${MODES.map(([id, name, desc]) => `<button class="mode${cur === id ? " on" : ""}" data-mode="${id}" title="${esc(desc)}"><b>${name}</b><small>${esc(desc)}</small></button>`).join("")}</div>`;
}
function teamPick() {
  if (!S.teams) return "";
  const mineS = S.mine >= 0 && S.seats[S.mine];
  return `<div class="teampick">${mineS ? "<span>Ton équipe :</span>" : "<span>Équipes :</span>"}${S.teams.map((t, k) => `<button class="tm${mineS && mineS.team === k ? " on" : ""}" data-team="${k}" style="--c:${t.col}"${mineS ? "" : " disabled"}>${esc(t.name)} <small>${t.n}</small></button>`).join("")}</div>`;
}
// règles du soir, affichées en coulisses avant la première question
const SHOW_RULES = false; // explications des règles masquées pour garder l’interface simple (mettre true pour les réafficher)
function rulesHTML() {
  if (!SHOW_RULES) return "";
  const O = S.opts || {}, li = [];
  li.push(O.marathon ? "Marathon : 20 questions, personne n’est éjecté. 10 points par bonne réponse, jusqu’à 5 de plus pour la vitesse." : "Trois cœurs chacun. Une erreur ou un silence coûte un cœur. À zéro, éjection.");
  if (!O.marathon) li.push("Finale : à deux, les questions sont plus dures et plus rapides. Si les deux tombent ensemble, une question d’estimation les départage.");
  if (!O.marathon) li.push("Éjecté ? Tu continues de jouer : 1 000 bucks pour parier sur les candidats encore en jeu. Atteins 5 000 bucks et tu remontes sur le plateau avec un cœur ; tu peux être repêché à nouveau, mais il faut chaque fois deux fois plus de bucks.");
  if (O.joker && !O.marathon) li.push("Joker : une fois dans l’émission, tu peux passer une question sans perdre de cœur.");
  if (O.bonusHeart && !O.marathon) li.push("Cœur bonus : trois bonnes réponses d’affilée te rendent un cœur (jamais plus de trois).");
  if (O.teams) li.push(O.marathon ? "Équipes : chacun vote, la réponse la plus votée de l’équipe compte pour tous. L’équipe marque une fois par question, avec son choix commun." : "Équipes : la dernière équipe qui a encore un candidat debout gagne.");
  if (O.tf) li.push("Une question sur quatre est un vrai ou faux éclair.");
  if (O.progressive) li.push("Les questions durcissent au fil de l’émission.");
  li.push("Le plus rapide à trouver chaque question est mis en lumière.");
  return `<ul class="rules">${li.map(x => `<li>${x}</li>`).join("")}</ul>`;
}
// roue des thèmes : elle tourne pendant l'annonce et s'arrête sur le thème tiré (reprise au bon endroit si l'écran est redessiné)
function wheelHTML() {
  if (!S.ann.wheel) return `<div class="mid ann"><p>Et maintenant…</p><div class="flip"><span>${esc(S.ann.cat)}</span></div></div>`; // thème choisi par les joueurs : pas de roue
  const W = S.ann.wheel && S.ann.wheel.length ? S.ann.wheel : [S.ann.cat], n = W.length, seg = 360 / n, idx = Math.max(0, W.indexOf(S.ann.cat));
  const cols = ["#e2611f", "#e7a72a", "#2f7d74", "#8c3b2a", "#6b8f3a", "#5a3d7a", "#c8372d", "#2c4a7a"];
  const end = 360 * 4 - (idx + 0.5) * seg, elapsed = Math.max(0, (S.ann.dur || 4200) - (S.ann.until - (Date.now() + off))) / 1000;
  const pt = a => [100 + 96 * Math.sin(a * Math.PI / 180), 100 - 96 * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(1)).join(",");
  // noms longs sur deux lignes, coupés à l'espace le plus proche du milieu
  const lines = t => { if (t.length <= 11 || !t.includes(" ")) return [t.length > 16 ? t.slice(0, 15) + "…" : t]; let best = -1; for (let i = 0; i < t.length; i++) if (t[i] === " " && (best < 0 || Math.abs(i - t.length / 2) < Math.abs(best - t.length / 2))) best = i; return [t.slice(0, best), t.slice(best + 1)]; };
  const slices = W.map((c, i) => { const a0 = i * seg, a1 = a0 + seg, mid = a0 + seg / 2;
    return `<path d="M100,100 L${pt(a0)} A96,96 0 ${seg > 180 ? 1 : 0} 1 ${pt(a1)} Z" fill="${n === 1 ? cols[0] : cols[i % cols.length]}" stroke="#3b2416" stroke-width="2"/>` +
      `<text transform="rotate(${mid > 180 ? mid + 90 : mid - 90} 100 100)" text-anchor="${mid > 180 ? "start" : "end"}" font-size="${n > 6 ? 11 : 13}" font-weight="700" fill="#f2e3c6" stroke="#3b2416" stroke-width="0.6" paint-order="stroke">${lines(c).map((l, k, a) => `<tspan x="${mid > 180 ? 10 : 190}" y="${100 + (a.length > 1 ? (k ? 9 : -2) : 4)}">${esc(l)}</tspan>`).join("")}</text>`; }).join("");
  return `<div class="mid ann"><div class="wheel" style="--end:${end}deg;animation-delay:-${elapsed}s"><svg viewBox="0 0 200 200" aria-hidden="true"><g class="spin" style="animation-delay:-${elapsed}s">${slices}<circle cx="100" cy="100" r="14" fill="#3b2416"/></g><polygon points="92,0 108,0 100,16" fill="#f2e3c6" stroke="#3b2416" stroke-width="2"/></svg></div>
    <div class="flip" style="animation-delay:${Math.max(0, 3.2 - elapsed)}s"><span>${esc(S.ann.cat)}</span></div></div>`;
}
function nextThemeHTML() {
  if (!S.catChoices || !S.catChoices.length || (S.pickMode !== "vote" && S.pickMode !== "random") || S.winners.length) return "";
  const mineS = S.mine >= 0 && S.seats[S.mine], alive = mineS && mineS.h > 0;
  if (S.pickMode === "vote") {
    const VT = S.voteTeam != null && S.teams ? S.teams[S.voteTeam] : null, canVote = alive && (!VT || mineS.team === S.voteTeam);
    const label = VT ? (canVote ? `Ton équipe (${esc(VT.name)}) choisit le prochain thème :` : `L’équipe <b style="color:${VT.col}">${esc(VT.name)}</b> choisit le prochain thème :`) : alive ? "Vote pour le prochain thème :" : "Le public vote pour le prochain thème :";
    return `<div class="nexttheme"><span>${label}</span>${S.catChoices.map((c, i) => `<button class="vt${S.myVote === c ? " on" : ""}" data-vote="${esc(c)}"${canVote ? "" : " disabled"}>${esc(c)} <b>${S.votes ? S.votes[i] : 0}</b></button>`).join("")}</div>`;
  }
  const P = S.picker; if (!P) return "";
  if (P.me) return `<div class="nexttheme me"><span>Le sort t’a désigné : choisis le prochain thème !</span>${S.catChoices.map(c => `<button class="vt${S.picked === c ? " on" : ""}" data-pickcat="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
  return `<div class="nexttheme"><span><b>${esc(P.name)}</b> choisit le prochain thème${S.picked ? " : <b>" + esc(S.picked) + "</b>" : "…"}</span></div>`;
}
// classement : chaque élément touché reçoit le numéro suivant ; « Valider » envoie l'ordre
function rankHTML(q, rev, can) {
  const mineOrder = S.myOrder || (rankSel.length ? rankSel : null);
  const pos = i => rev ? q.rankOrder.indexOf(i) : mineOrder ? mineOrder.indexOf(i) : -1;
  let h = `<p class="rank-help">${rev ? "Le bon ordre :" : S.myOrder ? "Ton ordre est envoyé." : "Touche les éléments dans l’ordre demandé."}</p><div class="opts rank">`;
  const items = rev ? q.rankOrder.map(i => [i, q.opts[i]]) : q.opts.map((o, i) => [i, o]);
  for (const [i, o] of items) {
    const p = pos(i), mineOk = rev && S.myOrder ? S.myOrder.indexOf(i) === q.rankOrder.indexOf(i) : null;
    h += `<button class="opt${p >= 0 ? " sel" : ""}${mineOk === true ? " good" : mineOk === false ? " bad" : ""}" data-rk="${i}"${can && !S.myOrder ? "" : " disabled"}><span class="l">${p >= 0 ? p + 1 : "·"}</span><span>${esc(o)}</span></button>`;
  }
  h += "</div>";
  if (!rev && can && !S.myOrder) h += `<div class="rank-ctl"><button class="btn ghost small" id="rkClear"${rankSel.length ? "" : " disabled"}>Effacer</button><button class="btn small" id="rkGo"${rankSel.length === 4 ? "" : " disabled"}>Valider</button></div>`;
  return h;
}
// départage de la finale : chacun des deux finalistes tape un nombre, le plus proche gagne
function estHTML() {
  const E = S.est;
  let h = `<div class="mid est"><h2>Question de départage</h2><p class="qtext">${esc(E.text)}</p>`;
  if (E.result) {
    h += `<p class="est-ans">Réponse : <b>${E.result.answer.toLocaleString("fr-CH")}${E.unit ? " " + esc(E.unit) : ""}</b></p><ul class="rules">${E.result.values.map(v => `<li>${esc(v.name)} : ${v.v == null ? "pas de réponse" : v.v.toLocaleString("fr-CH")}</li>`).join("")}</ul>`;
    if (E.fact) h += `<p class="fact">${esc(E.fact)}</p>`;
  } else if (E.mine && E.my == null) {
    h += `<div class="qrow"><div class="clock" id="clk"></div><div class="timer"><i id="tbar"></i></div></div><div class="est-in"><input class="field" id="estv" type="number" step="any" inputmode="decimal" placeholder="Ton estimation${E.unit ? " (" + esc(E.unit) + ")" : ""}"><button class="btn small" id="estGo">Valider</button></div>`;
  } else h += `<div class="qrow"><div class="clock" id="clk"></div><div class="timer"><i id="tbar"></i></div></div><p>${E.mine ? "Estimation envoyée : <b>" + E.my.toLocaleString("fr-CH") + "</b>. Le plus proche gagne la couronne !" : "Les deux finalistes sont tombés ensemble : le plus proche de la bonne réponse gagne !"}</p>`;
  return h + "</div>";
}
// paris des éliminés : 1 000 bucks au départ, une mise par question
function bankHTML() { const p = bankParts(); return p.top + p.bottom; }
function bankParts() {
  const B = S.bank; if (!B || S.isHost) return { top: "", bottom: "" }; // jamais sur l'écran du présentateur
  const fmt = n => n.toLocaleString("fr-CH");
  let h = `<div class="bank bank-top"><div class="bank-head"><b>Tes bucks : ${fmt(B.bal)}</b>${B.rescue ? " <small>(renfloué de 100)</small>" : ""}</div>`;
  if (S.repechage && !S.opts.marathon) h += B.bal >= (B.need || S.repechage) ? "<p class=\"bank-win\">Tu as de quoi être repêché : tu remontes sur le plateau à la prochaine question.</p>" : `<p><small>Atteins ${fmt(B.need || S.repechage)} bucks pour être repêché sur le plateau${B.need > S.repechage ? " (le seuil double à chaque repêchage)" : ""}.</small></p>`;
  if (B.last) h += B.last.refund ? "<p>Mise remboursée (le candidat a joué son joker).</p>" : B.last.win ? `<p class="bank-win">Gagné ! +${fmt(B.last.gain)} bucks</p>` : `<p class="bank-lose">Perdu : -${fmt(B.last.stake)} bucks</p>`;
  let bottom = "";
  const avail = B.bal + (B.bet ? B.bet.stake : 0), on = (k, v) => B.bet && B.bet.kind === k && (v === undefined || v) ? " sel" : ""; // le pari en cours reste surligné
  if (B.open && avail > 0) {
    const FR = [[0.25, "Le quart"], [0.5, "La moitié"], [1, "Tout"]], amt = f => Math.max(1, Math.floor(avail * f)); // la mise : une part de ce qu'on a
    betStake = amt(betFrac);
    h += `<div class="bank-stakes">Mise : ${FR.map(([f, l]) => `<button class="seg${betFrac === f ? " on" : ""}" data-frac="${f}">${l} <small>${fmt(amt(f))}</small></button>`).join("")}</div>`;
    const x = n => `<small>×${String(n).replace(".", ",")}</small>`;
    bottom += `<div class="opts bank-bets"><button class="opt bet-opt${on("maj", B.bet && B.bet.side)}" data-bet="maj1"><span>La majorité trouve</span>${x(B.maj.yes)}</button><button class="opt bet-opt${on("maj", B.bet && !B.bet.side)}" data-bet="maj0"><span>La majorité se trompe</span>${x(B.maj.no)}</button>`
      + B.players.map(p => `<button class="opt bet-opt${on(p.kind, B.bet && B.bet.seat === p.seat)}" data-betp="${p.seat}" data-kind="${p.kind}"><span>${esc(p.name)} ${p.kind === "eject" ? "est éjecté" : "trouve"}</span>${x(p.odds)}</button>`).join("") + "</div>";
  } else if (!B.open && !B.bet && S.phase !== "rev") h += "<p>Les paris rouvrent à la prochaine question.</p>";
  return { top: h + "</div>", bottom: bottom ? `<div class="bank bank-more">${bottom}</div>` : "" };
}
function challengeButtons() { // option « thème au choix » : 3 boutons de thème au lieu d'un seul
  if (S.pickMode === "host" && S.catChoices && S.catChoices.length) return `<div class="pick"><span>Lancer le challenge :</span>${S.catChoices.map((c, i) => `<button class="btn ctl${i ? " alt" : ""}" data-a="challenge" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
  // vote ou candidat tiré au sort : le présentateur voit sur le bouton quel thème sera posé
  if (S.catChoices && S.pickMode === "vote" && S.votes) {
    const n = S.votes.reduce((a, b) => a + b, 0), top = Math.max(...S.votes), lead = S.catChoices.filter((_, i) => S.votes[i] === top);
    const what = !n ? "thème au hasard" : lead.length > 1 ? "égalité, tirage au sort" : lead[0];
    return `<div class="pick"><span>${n}/${S.voters} vote${n > 1 ? "s" : ""}${n >= S.voters ? " · tout le monde a voté" : ""}</span><button class="btn ctl" data-a="challenge">Lancer : ${esc(what)}</button></div>`;
  }
  if (S.catChoices && S.pickMode === "random" && S.picker) {
    return `<div class="pick"><span>${S.picked ? esc(S.picker.name) + " a choisi" : esc(S.picker.name) + " choisit…"}</span><button class="btn ctl" data-a="challenge">Lancer : ${S.picked ? esc(S.picked) : "thème au hasard"}</button></div>`;
  }
  return '<button class="btn ctl" data-a="challenge">Lancer le challenge</button>';
}
// le générique défile tout seul ; on peut le faire défiler soi-même (molette, doigt), il reprend 5 s après
function rollCredits(el) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let pause = performance.now() + 1500, y = 0, last = 0;
  const hold = () => { pause = performance.now() + 5000; };
  for (const t of ["wheel", "touchstart", "pointerdown", "keydown"]) el.addEventListener(t, hold, { passive: true });
  el.addEventListener("scroll", () => { if (Math.abs(el.scrollTop - y) > 2) { hold(); y = el.scrollTop; } });
  const step = t => {
    if (!el.isConnected) return;
    const dt = last ? Math.min(100, t - last) : 0; last = t;
    if (t > pause) {
      y += dt * 0.04;
      if (y >= el.scrollHeight - el.clientHeight - 1) { y = 0; pause = t + 2500; } // arrivé en bas : on repart du début
      el.scrollTop = y;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function credits() {
  const nw = S.winners.length;
  const rows = S.ranking.map((r, i) => `<li><b>${i < nw ? 1 : i + 1}</b> ${esc(r.name)} <small>${r.score != null ? r.score + " pts" + (i < nw ? " · vainqueur" : "") : r.round == null ? (nw > 1 ? "co-roi du gradin" : "roi du gradin") : "éjecté à la question " + r.round}</small></li>`).join("");
  const tally = S.tally && S.tally.length > 1 ? `<h3>Classement de la soirée</h3><ol class="tally">${S.tally.map(t => `<li>${esc(t.name)} <small>${t.pts} pt${t.pts > 1 ? "s" : ""} · ${t.wins} victoire${t.wins > 1 ? "s" : ""}</small></li>`).join("")}</ol>` : "";
  const gamb = S.gamblers && S.gamblers.length ? `<h3>Roi du pari</h3><ol class="tally">${S.gamblers.map(g => `<li>${esc(g.name)} <small>${g.bal.toLocaleString("fr-CH")} bucks</small></li>`).join("")}</ol>` : "";
  const hist = S.history && S.history.length ? `<h3>Les questions de l’émission</h3><ol class="recap">${S.history.map(x => `<li><small>Q${x.round} · ${esc(x.cat)}${x.finale ? " · finale" : ""}</small><br>${esc(x.text)}<br><b>${esc(x.answer)}</b> <small>· ${x.est ? "départage à l’estimation" : x.ok + "/" + x.n + " ont trouvé"}${x.fastest ? " · le plus rapide : " + esc(x.fastest) : ""}${x.out.length ? " · éjecté" + (x.out.length > 1 ? "s" : "") + " : " + x.out.map(esc).join(", ") : ""}</small></li>`).join("")}</ol>` : "";
  return `<div class="credits"><div class="roll"><h3>Générique</h3><ol>${rows}</ol>${tally}${gamb}${hist}<p class="note">Présenté par ${esc(S.host.name)}</p></div></div>`;
}
function panelHTML(hostLobby, seated) {
  if (panel === "themes" && hostLobby) {
    const sel = new Set(S.cats), nq = S.poolSize != null ? S.poolSize : S.allCats.filter(c => sel.has(c.name)).reduce((a, c) => a + c.n, 0), lv = new Set(S.levels || [1, 2, 3]);
    return `<div class="sheet left" role="dialog" aria-label="Thèmes de l’émission"><div class="th-head"><b>Thèmes de l’émission</b><span>${nq} questions</span></div>
      <p class="lab">Questions</p><div class="segs"><button class="seg${S.opts.images ? "" : " on"}" data-img="0">Toutes</button><button class="seg${S.opts.images ? " on" : ""}" data-img="1">En images seulement</button></div>
      <p class="lab">Source</p><div class="segs"><button class="seg${S.opts.noOq ? "" : " on"}" data-oq="0">Toutes les questions</button><button class="seg${S.opts.noOq ? " on" : ""}" data-oq="1">Sans OpenQuizzDB</button></div>
      <p class="lab">Difficulté</p><div class="segs">${LEVELS.map(([v, l]) => `<button class="seg${lv.has(v) ? " on" : ""}" data-lv="${v}" aria-pressed="${lv.has(v)}">${l}</button>`).join("")}</div>
      <div class="th-quick"><button class="chip" data-q="all">Tout</button><button class="chip" data-q="ch">Spécial Suisse</button><button class="chip" data-q="pop">Divertissement</button><button class="chip" data-q="savoir">Savoir</button><button class="chip" data-q="nerd">Nerd</button></div>
      <div class="th-list">${S.allCats.map(c => `<label class="th${sel.has(c.name) ? " on" : ""}"><input type="checkbox" data-cat="${esc(c.name)}"${sel.has(c.name) ? " checked" : ""}> ${esc(c.name)} <small>${S.opts.noOq ? c.n - (c.oq || 0) : c.n}</small></label>`).join("")}</div></div>`;
  }
  if (panel === "opts" && hostLobby) {
    const O = S.opts, seg = (k, vals, unit) => vals.map(v => `<button class="seg${O[k] === v ? " on" : ""}" data-o="${k}" data-v="${v}">${v}${unit}</button>`).join("");
    const tog = (k, label, help) => `<label class="tog"><input type="checkbox" data-t="${k}"${O[k] ? " checked" : ""}><span><b>${label}</b><small>${help}</small></span></label>`;
    const teamSeg = [[0, "Sans"], [2, "2"], [3, "3"], [4, "4"]].map(([v, l]) => `<button class="seg${(O.teams || 0) === v ? " on" : ""}" data-o="teams" data-v="${v}">${l}</button>`).join("");
    const nb = S.seats.filter(s => s && s.bot).length, free = S.openSeats - S.count;
    return `<div class="sheet left" role="dialog" aria-label="Options de l’émission"><div class="th-head"><b>Options de l’émission</b><span></span></div>
      <p class="lab">Bots <small>· ${nb} sur le plateau</small></p><div class="emos"><button class="chip" data-b="5"${free ? "" : " disabled"}>+ 5 bots</button><button class="chip" data-b="20"${free ? "" : " disabled"}>+ 20 bots</button>
      <button class="chip" data-b="fill"${free ? "" : " disabled"}>Remplir (${free})</button><button class="chip" data-b="clear"${nb ? "" : " disabled"}>Retirer les bots</button></div>
      <p class="lab">Temps de réponse</p><div class="segs">${seg("think", [10, 15, 20], " s")}</div>
      <p class="lab">Rangées ouvertes</p><div class="segs">${seg("rows", [3, 5, 8], "")}</div>
      <p class="lab">Équipes <small>· chaque candidat choisit la sienne dans le hall</small></p><div class="segs">${teamSeg}</div>
      <p class="lab">Règles du soir</p>
      ${tog("joker", "Joker", "Une fois par émission, chaque candidat peut passer une question sans perdre de cœur.")}
      ${tog("bonusHeart", "Cœur bonus", "Trois bonnes réponses d’affilée rendent un cœur perdu (jamais plus de trois).")}
      ${tog("tf", "Manches vrai ou faux", "Une question sur quatre devient un vrai ou faux éclair (8 secondes).")}
      ${tog("progressive", "Difficulté progressive", "Questions faciles au début, difficiles quand il reste peu de candidats.")}
      ${tog("marathon", "Marathon", "Personne n’est éjecté : 20 questions, 10 points par bonne réponse et jusqu’à 5 de plus pour la vitesse.")}
      <p class="lab">Déroulé</p>
      ${S.autoHost ? "" : tog("auto", "Pilote automatique", "La question suivante se lance seule 13 s après la réponse.")}
      <p class="lab">Prochain thème <small>· 3 thèmes tirés au sort avant chaque question</small></p><div class="segs">${[["off", "Au hasard"], ...(S.autoHost ? [] : [["host", "Le présentateur"]]), ["vote", "Vote du public"], ["random", "Un candidat"]].map(([v, l]) => `<button class="seg${(O.pickMode || "off") === v ? " on" : ""}" data-pm="${v}">${l}</button>`).join("")}</div>
      <p class="note">${{ off: "La roue choisit seule.", host: "Tu choisis le thème parmi les 3 proposés.", vote: "Les candidats encore en lice votent ; le thème le plus voté gagne.", random: "Un candidat tiré au sort choisit le thème de la question suivante." }[O.pickMode || "off"]}</p>
      ${tog("tiebreak", "Départage", "Si tous les derniers tombent en même temps, ils repartent avec 1 cœur.")}
      ${tog("priv", "Salle privée", "Invisible dans la liste : on entre seulement avec le code ou le lien.")}</div>`;
  }
  if (panel === "invite" && (S.isHost || S.autoHost)) {
    const url = location.origin + "/s/" + S.code;
    return `<div class="sheet invite left" role="dialog" aria-label="Inviter"><div class="th-head"><b>Inviter des candidats</b><span>${esc(S.code)}</span></div>
      <div class="inv"><div id="qr" class="qr"></div><div><p class="url">${esc(url)}</p><button class="btn ghost small" id="copy">Copier le lien</button></div></div></div>`;
  }
  if (panel === "emotes" && seated) {
    return `<div class="sheet small-sheet" role="dialog" aria-label="Réactions"><div class="emos">${EMOTE_LIST.map(([e, l], i) => `<button class="chip" data-e="${e}">${l}${i < 9 ? ` <kbd>${i + 1}</kbd>` : ""}</button>`).join("")}</div>
      <p class="lab">Messages rapides</p><div class="emos quickmsg">${QUICK.map((t, i) => `<button class="chip" data-qm="${i}">${esc(t)}</button>`).join("")}</div></div>`;
  }
  if (panel === "decor" && GL) return `<div class="sheet left top small-sheet" role="dialog" aria-label="Décor"><div class="th-head"><b>Décor du plateau</b><span></span></div><div class="segs">${Object.entries(DECORS).map(([k, d]) => `<button class="seg${decor === k ? " on" : ""}" data-decor="${k}">${d.name}</button>`).join("")}</div></div>`;
  if (panel === "settings") {
    const v = A.volumes();
    return `<div class="sheet small-sheet" role="dialog" aria-label="Paramètres"><div class="th-head"><b>Paramètres</b></div>
      ${canFull ? `<button class="btn ghost small" id="tvm">${document.fullscreenElement || document.webkitFullscreenElement ? "Quitter le plein écran" : "Plein écran"}</button> ` : ""}<button class="btn ghost small" id="mute">${A.isMuted() ? "Activer le son" : "Couper le son"}</button>
      <label class="lab" for="vm">Musique${A.nowPlaying() ? ` <small>· ♪ ${esc(A.nowPlaying())}</small>` : ""}</label><input type="range" id="vm" min="0" max="1" step="0.05" value="${v.music}">
      <label class="lab" for="vs">Effets <button class="vt small-vt" id="sfxoff" type="button">${v.sfxOff ? "Remettre les effets" : "Couper les effets"}</button></label><input type="range" id="vs" min="0" max="1" step="0.05" value="${v.sfx}"${v.sfxOff ? " disabled" : ""}>
      <label class="lab" for="vb">Blind test (extraits et mélodies)</label><input type="range" id="vb" min="0" max="1" step="0.05" value="${v.blind}">
      <p class="lab">Taille du texte</p><div class="segs">${["Normal", "Grand", "Très grand"].map((l, i) => `<button class="seg${textSize === i ? " on" : ""}" data-ts="${i}">${l}</button>`).join("")}</div>
      ${GL ? `<p class="lab">Affichage</p><div class="segs">${[["high", "3D"], ["low", "3D légère (sans ombres)"]].map(([k, l]) => `<button class="seg${quality === k ? " on" : ""}" data-qu="${k}">${l}</button>`).join("")}</div>` : ""}
      <label class="tog"><input type="checkbox" id="cap"${captions ? " checked" : ""}><span><b>Sous-titres des sons</b></span></label>
      <p class="lab">Voix de Gégé</p><div class="segs">${[...(hasVoice() ? [["voice", "Présentateur"]] : []), ["babble", "Babillage"], ["off", "Aucune"]].map(([k, l]) => `<button class="seg${voiceNow() === k ? " on" : ""}" data-vm="${k}">${l}</button>`).join("")}</div></div>`;
  }
  return "";
}
function bindPanel() {
  const PRESET = {
    ch: ["Suisse", "Montagnes & Alpes", "Gastronomie", "Langue française", "Sport"],
    pop: ["Télévision", "Célébrités", "BD", "Cinéma & séries", "Musique", "Jeux vidéo", "Sport", "Culture générale", "Gastronomie"],
    nerd: ["Jeux vidéo", "Anime", "Sciences", "Espace", "Maths & logique", "Inventions", "Cinéma & séries", "Mythologie"],
    savoir: ["Drapeaux", "Cartes", "Monuments", "Géographie", "Histoire", "Sciences", "Espace", "Nature & animaux", "Corps humain", "Littérature", "Art", "Mythologie", "Maths & logique", "Inventions"],
  };
  const pushCats = c => { if (c.length) { sfx("click"); send({ t: "cats", cats: c }); } else showToast("Garde au moins un thème."); };
  app.querySelectorAll("[data-q]").forEach(b => b.onclick = () => pushCats(b.dataset.q === "all" ? S.allCats.map(c => c.name) : PRESET[b.dataset.q].filter(n => S.allCats.some(c => c.name === n))));
  app.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { // au moins un niveau reste coché
    const cur = new Set(S.levels || [1, 2, 3]), v = +b.dataset.lv; cur.has(v) ? cur.delete(v) : cur.add(v);
    if (!cur.size) return showToast("Garde au moins un niveau de difficulté.");
    sfx("click"); send({ t: "levels", levels: [...cur] });
  });
  app.querySelectorAll("[data-cat]").forEach(i => { if (i.type === "checkbox") i.onchange = () => pushCats([...app.querySelectorAll("input[data-cat]:checked")].map(x => x.dataset.cat)); });
  app.querySelectorAll("[data-o]").forEach(b => b.onclick = () => send({ t: "opts", opts: { [b.dataset.o]: +b.dataset.v } }));
  app.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { sfx("click"); send({ t: "bots", n: isNaN(+b.dataset.b) ? b.dataset.b : +b.dataset.b }); });
  app.querySelectorAll("[data-t]").forEach(i => i.onchange = () => send({ t: "opts", opts: { [i.dataset.t]: i.checked } }));
  app.querySelectorAll("[data-oq]").forEach(b => b.onclick = () => { sfx("click"); send({ t: "opts", opts: { noOq: b.dataset.oq === "1" } }); });
  app.querySelectorAll("[data-img]").forEach(b => b.onclick = () => { sfx("click"); send({ t: "opts", opts: { images: b.dataset.img === "1" } }); });
  app.querySelectorAll("[data-pm]").forEach(b => b.onclick = () => { sfx("click"); send({ t: "opts", opts: { pickMode: b.dataset.pm } }); });
  if ($("#qr")) drawQR(location.origin + "/s/" + S.code);
  if ($("#copy")) $("#copy").onclick = () => { navigator.clipboard && navigator.clipboard.writeText(location.origin + "/s/" + S.code).then(() => showToast("Lien copié !"), () => {}); };
  if ($("#mute")) $("#mute").onclick = () => { A.setMuted(!A.isMuted()); room(); };
  if ($("#vm")) $("#vm").oninput = e => A.setVolume("music", +e.target.value);
  if ($("#vs")) $("#vs").oninput = e => A.setVolume("sfx", +e.target.value);
  if ($("#vb")) $("#vb").oninput = e => A.setVolume("blind", +e.target.value);
  if ($("#sfxoff")) $("#sfxoff").onclick = () => { A.setSfxOff(!A.volumes().sfxOff); room(); };
  app.querySelectorAll("[data-ts]").forEach(b => b.onclick = () => { textSize = +b.dataset.ts; pref.set("textSize", textSize); document.documentElement.dataset.text = textSize; room(); });
  app.querySelectorAll("[data-decor]").forEach(b => b.onclick = () => { decor = b.dataset.decor; pref.set("decor", decor); if (stage) { stage.destroy(); stage = null; stageEl.hidden = true; } room(); });
  app.querySelectorAll("[data-qu]").forEach(b => b.onclick = () => { quality = b.dataset.qu; pref.set("quality", quality); if (stage) { stage.destroy(); stage = null; stageEl.hidden = true; } room(); });
  if ($("#cap")) $("#cap").onchange = e => { captions = e.target.checked; pref.set("captions", captions); };
  app.querySelectorAll("[data-vm]").forEach(b => b.onclick = () => { voiceMode = b.dataset.vm; pref.set("voiceMode", voiceMode); if ("speechSynthesis" in window) speechSynthesis.cancel(); room(); say("Bonsoir, c’est Gégé ! Ravi de vous retrouver !", 0, null, [lineClip("hello")]); });
}
const qrCache = new Map(); // le panneau est redessiné à chaque mise à jour : on garde le QR déjà calculé
async function drawQR(url) {
  const el0 = $("#qr"); if (qrCache.has(url)) { if (el0) el0.innerHTML = qrCache.get(url); return; }
  try {
    const { default: qrcode } = await import("/vendor/qr/qrcode.mjs");
    const q = qrcode(0, "M"); q.addData(url); q.make();
    qrCache.set(url, q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }));
    const el = $("#qr"); if (el) el.innerHTML = qrCache.get(url);
  } catch { const el = $("#qr"); if (el) el.textContent = "QR indisponible"; }
}
// plein écran (pour tout le monde) ; le bouton se met à jour aussi si on quitte avec la touche Échap
const canFull = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
function toggleFull() {
  const d = document, el = d.documentElement;
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  } catch {}
}
document.addEventListener("fullscreenchange", () => { if (screen === "room" && S) room(); });
function joker() {
  if (!S || S.phase !== "q" || !S.myJoker || Date.now() + off > S.q.deadline) return;
  sfx("pick"); pending = null; send({ t: "joker" }); // possible même après avoir répondu (on change d'avis)
}
function answer(i) {
  if (!S || S.phase !== "q") return; const mineS = S.mine >= 0 && S.seats[S.mine];
  if (!mineS || mineS.h <= 0 || mineS.skip || i >= S.q.opts.length || Date.now() + off > S.q.deadline) return;
  sfx("click"); send({ t: "answer", i }); pending = { round: S.round, i }; room();
}
// la salle se cadre sous l'écran de la question
function fitStage() { const tv = $(".tv"); if (stage && tv) stage.setInset(tv.getBoundingClientRect().bottom * 0.8); }
addEventListener("resize", fitStage);

// raccourcis clavier
document.addEventListener("keydown", e => {
  if (screen !== "room" || !S || e.target.closest("input,textarea")) return;
  const k = e.key.toLowerCase(), idx = "abcd".indexOf(k) >= 0 ? "abcd".indexOf(k) : "1234".indexOf(k);
  if (S.phase === "q" && S.q && S.q.kind === "tf" && (k === "v" || k === "f")) { answer(k === "v" ? 0 : 1); e.preventDefault(); return; }
  if (k === "j" && S.phase === "q") { joker(); e.preventDefault(); return; }
  if (idx >= 0 && S.phase === "q") { answer(idx); e.preventDefault(); return; }
  if (panel === "emotes" && /^[1-9]$/.test(k) && EMOTE_LIST[+k - 1]) { send({ t: "emote", e: EMOTE_LIST[+k - 1][0] }); e.preventDefault(); }
  if ((k === " " || k === "enter") && (S.isHost || S.isOwner)) { const b = app.querySelector(".dock .ctl:not(:disabled)"); if (b) { b.click(); e.preventDefault(); } }
  if (k === "escape" && panel) { panel = ""; room(); }
});

// minuteur : chiffres + barre, tic-tac sur les 5 dernières secondes, réponses grisées à zéro
function tickClock() {
  const nx = $("#nx"); if (nx && S && S.nextAt) nx.textContent = Math.max(0, Math.ceil((S.nextAt - (Date.now() + off)) / 1000));
  const cd = $("#cd"); if (cd && S && S.startAt) cd.textContent = Math.max(0, Math.ceil((S.startAt - (Date.now() + off)) / 1000));
  if (S && S.phase === "est" && S.est && !S.est.result) { // chrono du départage
    const rem = Math.max(0, S.est.deadline - (Date.now() + off)), c = $("#clk"), b = $("#tbar");
    if (c) c.textContent = Math.ceil(rem / 1000); if (b) b.style.transform = `scaleX(${rem / 20000})`; return;
  }
  if (!S || S.phase !== "q") return;
  const rem = Math.max(0, S.q.deadline - (Date.now() + off)), sec = Math.ceil(rem / 1000);
  const c = $("#clk"), b = $("#tbar");
  if (c) { c.textContent = sec; c.classList.toggle("hot", sec <= 5); }
  if (b) b.style.transform = `scaleX(${rem / S.think})`;
  if (sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; sfx("tick"); }
  if (rem <= 0) app.querySelectorAll(".opt").forEach(o => o.disabled = true);
}
setInterval(tickClock, 100);

boot();
