import { TRAITS, ORDER, count, randomSkin, defaultSkin, recolor, PALETTES, CROWN } from "./avatar.js";
import { createStage, createPreview, webglOK } from "./scene.js";
import * as A from "./audio.js";

const GAME = "Le Roi du Gradin"; // nom du jeu : à changer ici, dans server.js et dans le <title> d'index.html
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

let token = get("token"), me = null, ws = null, S = null, rooms = [], msg = "", want = ss.get("code"), down = false, screen = "";
let skin = (() => { try { return Object.assign(defaultSkin(), JSON.parse(get("skin")) || {}); } catch { return defaultSkin(); } })();
let stage = null, preview = null, tipSeat = -1, pinned = false, panel = "", lastTick = -1, toast = "", toastTimer = 0, off = 0;
let bubbles = [], adUntil = 0, adN = 0, openUntil = 0, prevPhase = "";
// réglages d'affichage, propres à l'appareil
let textSize = pref.get("textSize", 0), captions = pref.get("captions", false), quality = pref.get("quality", "high") === "low" ? "low" : "high";
const use3D = () => GL;
document.documentElement.dataset.text = textSize;

document.addEventListener("pointerdown", () => A.unlock(), { capture: true });
document.addEventListener("keydown", () => A.unlock(), { capture: true });

// bruitages + sous-titres optionnels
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
  const name = me ? me.name : get("name") || "", wins = me ? me.wins : 0;
  let signTxt = me ? me.sign : get("sign") || "";
  app.innerHTML = `<h1 class="logo">${GAME}</h1><div class="stripes"></div>
  <p class="tag">${editing ? "Retouche ton personnage." : "Choisis un pseudo, habille ton personnage, et installe-toi dans les gradins."}</p>
  <div class="panel"><h2>La loge</h2><div class="loge">
    <div><div class="preview" id="pv">${use3D() ? "<small>Glisse pour le faire tourner</small>" : ""}</div>
      ${use3D() ? '<button class="btn ghost small" id="photo" style="margin-top:8px">Photo souvenir</button>' : ""}
      ${wins ? `<p class="note">👑 ${wins} victoire${wins > 1 ? "s" : ""} : la couronne est débloquée.</p>` : '<p class="note">Gagne une émission pour débloquer la couronne.</p>'}</div>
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
  if (use3D()) { preview = createPreview($("#pv")); preview.setSkin(skin, signTxt); }
  const refresh = () => { traits(); preview && preview.setSkin(skin, signTxt); };
  const traits = () => {
    $("#traits").innerHTML = ORDER.map(k => {
      const T = TRAITS[k], v = skin[k], val = T.colors ? `<span class="swatch" style="background:${T.colors[v]}"></span>${v + 1}/${T.colors.length}` : esc(T.names[v]);
      return `<div class="trait"><b>${T.label}</b><button class="arr" data-k="${k}" data-d="-1" aria-label="${T.label} précédent">◀</button><span class="val">${val}</span><button class="arr" data-k="${k}" data-d="1" aria-label="${T.label} suivant">▶</button></div>`;
    }).join("");
    app.querySelectorAll(".arr").forEach(b => b.onclick = () => {
      const k = b.dataset.k, n = count(k), d = +b.dataset.d; skin[k] = (skin[k] + d + n) % n;
      if (k === "hat" && skin.hat === CROWN && !wins) skin.hat = (skin.hat + d + n) % n; // couronne réservée aux gagnants
      sfx("click"); refresh();
    });
  };
  traits();
  $("#rnd").onclick = () => { skin = randomSkin(wins); sfx("click"); refresh(); };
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
    if (m.toast) return showToast(m.toast);
    if (m.ad != null) { adN = m.ad; adUntil = Date.now() + 8000; sfx("start"); room(); setTimeout(() => S && room(), 8100); return; }
    if (m.reward) { token = m.reward; put("token", token); if (me) me.wins = (me.wins || 0) + 1; showToast("👑 Couronne débloquée ! Va dans la loge pour la porter."); return; }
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
function showToast(t) { toast = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast = ""; if (S) room(); else if (screen === "home") home(); }, 3800); if (S) room(); else if (screen === "home") home(); }

// ================= accueil =================
function home() {
  screen = "home"; leaveStage(); banner(); A.music("lobby");
  let h = `<h1 class="logo">${GAME}</h1><div class="stripes"></div><p class="tag">Trois cœurs. Quinze secondes. Un seul restera debout.</p>
  <div class="panel me"><span>Tu joues en tant que <b>${esc(me.name)}</b>${me.wins ? " 👑" : ""}</span><span><button class="linkish" id="edit">Modifier mon personnage</button> · <button class="linkish" id="out">Changer de joueur</button></span></div>
  <div class="panel"><h2>Lancer une émission</h2><div class="row2"><button class="btn" id="create">Je présente</button><button class="btn alt" id="createAuto">Partie automatique</button></div>
  <p class="note"><b>Je présente</b> : tu poses les questions et tu ne joues pas. <b>Partie automatique</b> : Gégé, le présentateur virtuel, anime l’émission et tu joues avec les autres.</p></div>
  <div class="panel"><h2>Rejoindre les gradins</h2>`;
  if (!rooms.length) h += '<p class="note">Aucun plateau public ouvert pour l’instant.</p>';
  rooms.forEach(r => { h += `<button class="room" data-code="${esc(r.code)}"><span><b>${esc(r.code)}</b> · ${esc(r.host)}<br><small>${r.phase === "lobby" ? "Places libres" : "Émission en cours"}</small></span><span>${r.count} candidat${r.count > 1 ? "s" : ""}</span></button>`; });
  h += `<label class="lab" for="code" style="margin-top:14px">Ou entre un code</label><div class="row2"><input class="field code" id="code" maxlength="4" autocomplete="off" placeholder="ABCD"><button class="btn alt" id="join" style="width:auto">Entrer</button></div></div>`;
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

// ================= plateau =================
function leaveStage() {
  document.body.classList.remove("inroom"); stageEl.hidden = true; tip.hidden = true;
  if (stage) { stage.destroy(); stage = null; }
}
function ensureStage() {
  document.body.classList.add("inroom");
  if (!use3D() || stage) return;
  stageEl.hidden = false;
  stage = createStage(stageEl, S.rows, {
    onSeat(i, touch) {
      if (!S) return; const s = S.seats[i];
      if (S.canSet && s && S.phase === "lobby" && i !== S.mine) { if (confirm(`Retirer ${s.name} du plateau ?`)) send({ t: "kick", seat: i }); return; }
      if (!s && S.phase === "lobby" && !S.isHost && i < S.openSeats) { sfx("sit"); send({ t: "sit", seat: i }); return; }
      if (i === S.mine && S.phase === "lobby") { send({ t: "stand" }); return; }
      if (s) { pinned = !(pinned && tipSeat === i); tipSeat = pinned ? i : -1; fillTip(); }
    },
    onHover(i) { if (pinned) return; tipSeat = i; fillTip(); },
    onFrame() { placeTip(); placeBubbles(); placeSay(); }, // bulles recalées à chaque image (suivent la caméra)
  }, { low: quality === "low" });
}
function fillTip() {
  const s = S && tipSeat >= 0 && S.seats[tipSeat];
  if (!s) { tip.hidden = true; return; }
  const hearts = S.phase === "lobby" ? "" : s.h > 0 ? ` <span class="h">${"♥".repeat(s.h)}</span>` : " · éliminé";
  tip.innerHTML = esc(s.name) + (s.bot ? ' <small>(bot)</small>' : "") + hearts + (S.canSet && S.phase === "lobby" && tipSeat !== S.mine ? '<br><small>clic : retirer</small>' : ""); tip.hidden = false; placeTip();
}
function placeTip() {
  if (tip.hidden || !stage || tipSeat < 0) return;
  const p = stage.headScreen(tipSeat); if (!p) { tip.hidden = true; return; }
  tip.style.left = Math.max(60, Math.min(innerWidth - 60, p.x)) + "px"; tip.style.top = p.y + "px";
}
// bulles de réaction au-dessus des têtes
const BUBBLE = { wave: "Coucou !", clap: "👏", dance: "♪ ♫", lol: "Haha !", ohno: "Oh non…", bravo: "Bravo !", think: "Hmm…", facepalm: "Aïe aïe aïe", cry: "Snif…", love: "♥ ♥ ♥", flex: "Trop facile !", yodel: "Yodelé-hiii !", salute: "Respect.", shrug: "Aucune idée…" };
const EMOTE_LIST = [["wave", "Salut"], ["clap", "Applaudir"], ["dance", "Danser"], ["lol", "Haha"], ["ohno", "Oh non"], ["bravo", "Bravo"], ["think", "Réfléchir"], ["facepalm", "Facepalm"], ["cry", "Pleurer"], ["love", "Cœurs"], ["flex", "Frimer"], ["yodel", "Yodler"], ["salute", "Saluer"], ["shrug", "Bof"]];
function bubble(seat, e) {
  const el = document.createElement("div"); el.className = "bubble"; el.textContent = BUBBLE[e] || "!"; document.body.appendChild(el);
  bubbles.push({ seat, el, until: Date.now() + 2200 }); placeBubbles();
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
// Voix enregistrée mise de côté (les voix de synthèse ne sonnaient pas assez naturel) : Gégé babille.
// Pour la réactiver un jour avec de vrais enregistrements : générer public/voice/ puis décommenter la ligne suivante.
// fetch("/voice/manifest.json").then(r => r.ok ? r.json() : null).then(m => { VM = m; }, () => {});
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
  if (p) { sayEl.classList.remove("fixed"); sayEl.style.left = Math.max(130, Math.min(innerWidth - 130, p.x)) + "px"; sayEl.style.top = p.y + "px"; }
  else sayEl.classList.add("fixed");
}
setInterval(placeSay, 200); // en 2D (pas d image 3D), on la recale quand même régulièrement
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
  if (prev.phase === "lobby" && S.phase === "wait") say(line("intro", "Bonsoir et bienvenue dans Le Roi du Gradin !"), 600, null, [lineClip("intro")]);
  if (prev.phase !== "ann" && S.phase === "ann") {
    const alive = S.seats.filter(s => s && s.h > 0).length, wasAlive = prev.seats.filter(s => s && s.h > 0).length;
    const finale = alive === 2 && (S.burnt || []).length > 0 && wasAlive !== 2; // annoncée une seule fois
    const ann = line("ann:" + S.ann.cat, `Et maintenant… ${S.ann.cat} !`);
    say(finale ? line("finale", "C’est la finale !") + " " + ann : ann, 300, null, [finale ? lineClip("finale") : null, lineClip("ann:" + S.ann.cat)]);
  }
  if (prev.phase !== "q" && S.phase === "q") {
    if (voiceNow() === "voice" && S.q.vq) say(S.q.text, 0, null, [qClip(S.q.vq)]); // Gégé lit la question (si enregistrée)
    else say(line("go", "À vous de jouer !"), 0, S.q.text, [lineClip("go")]);
  }
  if (prev.phase === "q" && S.phase === "rev") {
    const before = S.seats.filter(s => s && (s.h > 0 || s.lost)), ok = before.filter(s => !s.lost).length;
    const out = S.seats.filter(s => s && s.lost && s.h <= 0).map(s => s.name);
    const comment = S.tie ? "tie" : out.length ? (out.length > 1 ? "ejectMany" : "eject") : !ok ? "nobody" : ok === before.length ? "allGood" : "mixed";
    let t = "La bonne réponse était : " + S.q.opts[S.q.correct] + ". " + line(comment, "");
    if (out.length && !S.tie) t += " (" + nameList(out.slice(0, 4)) + (out.length > 4 ? "…" : "") + ")"; // les pseudos s'affichent, ils ne sont pas prononcés
    say(t, 500, null, [qClip(S.q.vr), lineClip(comment)]);
  }
  if (prev.phase !== "end" && S.phase === "end") {
    const w = S.winners.map(x => x.name);
    say((w.length > 1 ? line("tieEnd", "Égalité !") : line("winner", "Bravo !")) + " (" + nameList(w.slice(0, 4)) + ")", 800,
      null, [lineClip(w.length > 1 ? "tieEnd" : "winner"), S.autoHost ? lineClip("outro") : null]);
  }
}

// sons et musique selon les changements d'état
function react(prev, S) {
  A.music(S.phase === "q" ? "think" : S.phase === "end" ? "end" : "lobby");
  // (murmure de foule continu retiré : il sonnait comme des vagues)
  if (!prev || prev.code !== S.code) { if (S.autoHost && S.phase === "lobby") say(line("welcome", "Bienvenue sur le plateau !"), 1200, null, [lineClip("welcome")]); return; }
  speakFor(prev, S);
  const prevIds = new Set(prev.seats.filter(Boolean).map(s => s.id));
  if (S.phase === "lobby" && S.seats.some(s => s && !prevIds.has(s.id))) sfx("sit");
  if (prev.phase === "lobby" && S.phase === "wait") { openUntil = Date.now() + 5000; sfx("win"); setTimeout(() => sfx("applause"), 900); setTimeout(() => S && room(), 5100); }
  if (prev.phase !== "ann" && S.phase === "ann") sfx("announce");
  if (prev.phase !== "q" && S.phase === "q") sfx("start");
  if (prev.phase === "q" && S.phase === "rev") {
    const mine = S.mine >= 0 && S.seats[S.mine];
    if (mine) setTimeout(() => sfx(mine.lost ? "bad" : "good"), 400);
    if (S.seats.some(s => s && s.lost && s.h <= 0)) setTimeout(() => sfx("eject"), 1300);
    if (S.tie) showToast("Tout le monde est tombé en même temps : départage, chacun repart avec 1 cœur !");
  }
  if (prev.phase !== "end" && S.phase === "end") { sfx("win"); setTimeout(() => sfx("applause"), 400); }
  if (!prev.hostAway && S.hostAway) showToast("Le présentateur est absent : l’émission continue en pilote automatique.");
}

// réclames rétro (page de pub demandée par le présentateur)
const ADS = [
  ["Lessive Blancheur Totale", "Lave plus blanc que la neige du Jungfraujoch."],
  ["Fondue Express", "Prête en 3 minutes, comme grand-maman ne l’aurait jamais fait."],
  ["Natel Brique 3000", "Une semaine d’autonomie. Deux kilos de liberté."],
  ["Chocolat Gradin", "Le carré qui ne fond pas pendant les questions."],
  ["Laque Mulet Extra-Fort", "Tient même dans le foehn."],
  ["Moquette Orange Moelleuse", "Parce que votre salon mérite un plateau télé."],
  ["Coucou Suisse Connecté", "Il chante l’heure. Et vos notifications."],
  ["Pattes d’Eph Confort", "Plus larges en bas, plus classes en haut."],
];
function adHTML() {
  const [t, s] = ADS[adN % ADS.length];
  return `<div class="ad" role="dialog" aria-label="Page de publicité"><div class="ad-in"><small>Page de publicité</small><h2>${esc(t)}</h2><p>${esc(s)}</p><span class="ad-k">Disponible dans toutes les bonnes épiceries</span></div></div>`;
}
function meter(pct) { // applaudimètre à aiguille
  const a = -90 + pct * 1.8;
  return `<div class="meter" aria-label="Applaudimètre : ${pct} % de bonnes réponses"><svg viewBox="0 0 120 70" width="120" height="70"><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="#c8372d" stroke-width="10"/><path d="M10 62 A50 50 0 0 1 60 12" fill="none" stroke="#e7a72a" stroke-width="10"/><path d="M60 12 A50 50 0 0 1 110 62" fill="none" stroke="#7fae3c" stroke-width="10" stroke-dasharray="0"/><line x1="60" y1="62" x2="60" y2="20" stroke="#f2e3c6" stroke-width="4" stroke-linecap="round" style="transform-origin:60px 62px;transform:rotate(${a}deg);transition:transform 1.2s cubic-bezier(.3,1.6,.5,1)"/><circle cx="60" cy="62" r="6" fill="#f2e3c6"/></svg><b>${pct} %</b></div>`;
}

function room() {
  screen = "room"; ensureStage(); if (stage) stage.set(S); banner();
  const PH = { lobby: "Plateau ouvert", wait: "En coulisses", ann: "Annonce", q: "Question", rev: "Réponse", end: "Générique" };
  let h = `<div class="tv"><div class="screen"><div class="bar"><span>Présenté par <b style="letter-spacing:0">${esc(S.host.name)}</b></span><span>Salle <b>${esc(S.code)}</b></span><span>${PH[S.phase]}${S.round ? " · Q" + S.round : ""}</span></div>`;
  let ctl = "";
  const spect = !S.isHost && S.mine < 0, O = S.opts || {};
  if (S.phase === "lobby") {
    const themeLine = S.cats.length === S.catCount ? "Tous les thèmes" : "Thèmes : " + S.cats.map(esc).join(", ");
    const lvTxt = (S.levels || [1, 2, 3]).length < 3 ? "difficulté : " + S.levels.map(v => LEVELS[v - 1][1].toLowerCase()).join(" + ") : "";
    const extras = [lvTxt, O.think !== 15 && O.think + " s pour répondre", O.auto && "pilote automatique", O.tiebreak && "départage", O.pickCat && "thème au choix", O.rows < 8 && O.rows + " rangées", O.priv && "salle privée"].filter(Boolean);
    h += `<div class="mid"><h2>${S.count} candidat${S.count > 1 ? "s" : ""} installé${S.count > 1 ? "s" : ""}</h2><p>${S.autoHost ? (S.startAt ? 'L’émission commence dans <b id="cd">20</b> s' : "Gégé attend " + Math.max(0, S.min - S.count) + " candidat" + (S.min - S.count > 1 ? "s" : "") + " de plus pour commencer.") + (S.mine < 0 ? " Touche une chaise libre pour t’installer." : "") : S.isHost ? "Minimum " + S.min + " pour commencer l’émission." : S.mine >= 0 ? "Tu es installé. Touche ton siège pour le quitter." : "Touche une chaise libre dans les gradins pour t’installer."}</p><p class="themes-line">${themeLine}${extras.length ? " · " + extras.join(" · ") : ""}</p></div>`;
    if (S.isHost) ctl = `<button class="btn ctl" data-a="start"${S.count < S.min ? " disabled" : ""}>Commencer l’émission</button>`;
    if (S.isOwner && S.count >= S.min) ctl = '<button class="btn ctl" data-a="start">Commencer maintenant</button>';
  } else if (S.phase === "end") {
    const w = S.winners;
    h += `<div class="mid win"><h2>${w.length > 1 ? "Égalité !" : esc(w[0] ? w[0].name : "?") + " est le roi du gradin !"}</h2><p>${w.length > 1 ? w.map(x => esc(x.name)).join(", ") : "Dernier debout de l’émission."}${S.autoHost ? " Nouveau plateau dans quelques secondes." : ""}</p></div>`;
    if (S.isHost) ctl = '<button class="btn ctl" data-a="again">Nouvelle émission</button>';
  } else if (S.phase === "ann") {
    h += `<div class="mid ann"><p>Et maintenant…</p><div class="flip"><span>${esc(S.ann.cat)}</span></div></div>`;
  } else if (!S.q) {
    h += spect ? `<div class="mid"><h2>${S.out ? "Tu as été éjecté du plateau" : "Émission en cours"}</h2><p>${S.out ? "Reste pour voir qui sera le roi du gradin." : "Tu regardes en spectateur. Tu pourras t’installer à la prochaine émission."}</p></div>`
      : '<div class="mid"><h2>L’émission va commencer…</h2><p>Trois cœurs chacun. Une erreur ou un silence coûte un cœur. À zéro, éjection.</p></div>';
    if (S.isHost) ctl = challengeButtons();
  } else {
    const q = S.q, rev = S.phase === "rev", mineS = S.mine >= 0 && S.seats[S.mine], can = !rev && mineS && mineS.h > 0;
    const picks = [0, 0, 0, 0]; if (rev) S.seats.forEach(s => { if (s && s.pick >= 0) picks[s.pick]++; });
    const total = picks.reduce((a, b) => a + b, 0);
    h += `<span class="cat">${esc(q.cat)}</span>${q.lvl ? `<span class="lvl" title="Difficulté : ${LEVELS[q.lvl - 1][1].toLowerCase()}" aria-label="Difficulté : ${LEVELS[q.lvl - 1][1].toLowerCase()}">${"★".repeat(q.lvl)}${"☆".repeat(3 - q.lvl)}</span>` : ""}<div class="qtext">${esc(q.text)}</div>`;
    h += rev ? "" : '<div class="qrow"><div class="clock" id="clk">15</div><div class="timer"><i id="tbar"></i></div></div>';
    h += '<div class="opts">' + q.opts.map((o, i) => {
      let c = "opt", icon = ""; if (rev) { if (i === q.correct) { c += " good"; icon = '<span class="ic" aria-label="bonne réponse">✓</span>'; } else if (i === S.myChoice) { c += " bad"; icon = '<span class="ic" aria-label="ta réponse, fausse">✗</span>'; } } else if (i === S.myChoice) { c += " sel"; icon = '<span class="ic" aria-label="ton choix">●</span>'; }
      const stat = rev && total ? `<small>${Math.round(picks[i] * 100 / total)} %</small>` : "";
      return `<button class="${c}" data-i="${i}"${can ? "" : " disabled"}><span class="l">${"ABCD"[i]}</span><span>${esc(o)}</span>${icon}${stat}</button>`;
    }).join("") + "</div>";
    if (rev) {
      const before = S.seats.filter(s => s && (s.h > 0 || s.lost)), ok = before.filter(s => !s.lost).length;
      h += `<div class="after">${before.length ? meter(Math.round(ok * 100 / before.length)) : ""}<div>${q.fact ? `<p class="fact"><b>Le saviez-vous ?</b> ${esc(q.fact)}</p>` : ""}<button class="linkish report" id="report">Signaler une erreur dans cette question</button></div></div>`;
    }
    if (rev && S.isHost && !S.winners.length) ctl = challengeButtons();
  }
  h += "</div></div>";
  if (!use3D()) h += flat();
  const seated = S.mine >= 0;
  const hostLobby = S.canSet && S.phase === "lobby" && S.allCats;
  const chips = [
    hostLobby && `<button class="chip${panel === "themes" ? " on" : ""}" data-p="themes">Thèmes ${S.cats.length}/${S.allCats.length}</button>`,
    hostLobby && `<button class="chip${panel === "opts" ? " on" : ""}" data-p="opts">Options</button>`,
    hostLobby && `<button class="chip${panel === "bots" ? " on" : ""}" data-p="bots">Bots${S.seats.some(s => s && s.bot) ? " " + S.seats.filter(s => s && s.bot).length : ""}</button>`,
    (S.isHost || S.autoHost) && `<button class="chip${panel === "invite" ? " on" : ""}" data-p="invite">Inviter</button>`,
    S.isHost && (S.phase === "wait" || (S.phase === "rev" && !S.winners.length && !O.auto)) && '<button class="chip" id="adbtn">Page de pub</button>',
    canFull && `<button class="chip" id="tvm">${document.fullscreenElement || document.webkitFullscreenElement ? "Quitter le plein écran" : "Plein écran"}</button>`,
    seated && `<button class="chip${panel === "emotes" ? " on" : ""}" data-p="emotes">Réagir</button>`,
    `<button class="chip${panel === "settings" ? " on" : ""}" data-p="settings">Réglages</button>`,
    '<button class="chip" id="quit">Quitter</button>',
  ].filter(Boolean).join("");
  h += `<div class="dock">${ctl || "<span></span>"}<div class="side">${chips}</div></div>`;
  h += panelHTML(hostLobby, seated);
  if (S.hostAway && !S.isHost) h += '<div class="pill">Pilote automatique</div>';
  if (S.autoHost) h += '<div class="pill auto">Présentateur automatique</div>';
  if (toast) h += `<div class="toast" role="alert">${esc(toast)}</div>`;
  if (Date.now() < openUntil) h += `<div class="opening" aria-hidden="true"><div><small>Ce soir, en direct</small><h1>${GAME}</h1><p>${S.count} candidats · 3 cœurs · ${(O.think || 15)} secondes</p></div></div>`;
  if (Date.now() < adUntil) h += adHTML();
  if (S.phase === "end" && S.ranking) h += credits();
  app.innerHTML = h;
  app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { sfx("click"); send({ t: b.dataset.a, cat: b.dataset.cat }); });
  app.querySelectorAll(".opt:not(:disabled)").forEach(b => b.onclick = () => answer(+b.dataset.i));
  app.querySelectorAll("[data-e]").forEach(b => b.onclick = () => send({ t: "emote", e: b.dataset.e }));
  app.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { panel = panel === b.dataset.p ? "" : b.dataset.p; room(); });
  app.querySelectorAll(".flat .s").forEach(b => b.onclick = () => { const i = +b.dataset.s, s = S.seats[i]; if (S.canSet && s && S.phase === "lobby" && i !== S.mine) { if (confirm(`Retirer ${s.name} ?`)) send({ t: "kick", seat: i }); } else if (!s && S.phase === "lobby" && !S.isHost && i < S.openSeats) send({ t: "sit", seat: i }); else if (i === S.mine && S.phase === "lobby") send({ t: "stand" }); });
  $("#quit").onclick = () => { ss.set("code", null); location.href = "/" + location.search; };
  if ($("#report")) $("#report").onclick = () => { const note = prompt("Qu’est-ce qui ne va pas ? (facultatif)") || ""; send({ t: "report", note }); };
  if ($("#adbtn")) $("#adbtn").onclick = () => send({ t: "ad" });
  if ($("#tvm")) $("#tvm").onclick = toggleFull;
  bindPanel();
  fillTip(); tickClock(); fitStage();
}
function challengeButtons() { // option « thème au choix » : 3 boutons de thème au lieu d'un seul
  if (S.catChoices && S.catChoices.length) return `<div class="pick"><span>Lancer le challenge :</span>${S.catChoices.map((c, i) => `<button class="btn ctl${i ? " alt" : ""}" data-a="challenge" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
  return '<button class="btn ctl" data-a="challenge">Lancer le challenge</button>';
}
function credits() {
  const nw = S.winners.length;
  const rows = S.ranking.map((r, i) => `<li><b>${i < nw ? 1 : i + 1}</b> ${esc(r.name)} <small>${r.round == null ? (nw > 1 ? "co-roi du gradin" : "roi du gradin") : "éjecté à la question " + r.round}</small></li>`).join("");
  const tally = S.tally && S.tally.length > 1 ? `<h3>Classement de la soirée</h3><ol class="tally">${S.tally.map(t => `<li>${esc(t.name)} <small>${t.pts} pt${t.pts > 1 ? "s" : ""} · ${t.wins} victoire${t.wins > 1 ? "s" : ""}</small></li>`).join("")}</ol>` : "";
  return `<div class="credits"><div class="roll"><h3>Générique</h3><ol>${rows}</ol>${tally}<p class="note">Présenté par ${esc(S.host.name)}</p></div></div>`;
}
function panelHTML(hostLobby, seated) {
  if (panel === "themes" && hostLobby) {
    const sel = new Set(S.cats), nq = S.poolSize != null ? S.poolSize : S.allCats.filter(c => sel.has(c.name)).reduce((a, c) => a + c.n, 0), lv = new Set(S.levels || [1, 2, 3]);
    return `<div class="sheet" role="dialog" aria-label="Thèmes de l’émission"><div class="th-head"><b>Thèmes de l’émission</b><span>${nq} questions</span></div>
      <p class="lab">Difficulté</p><div class="segs">${LEVELS.map(([v, l]) => `<button class="seg${lv.has(v) ? " on" : ""}" data-lv="${v}" aria-pressed="${lv.has(v)}">${l}</button>`).join("")}</div>
      <div class="th-quick"><button class="chip" data-q="all">Tout</button><button class="chip" data-q="ch">Spécial Suisse</button><button class="chip" data-q="pop">Divertissement</button><button class="chip" data-q="savoir">Savoir</button></div>
      <div class="th-list">${S.allCats.map(c => `<label class="th${sel.has(c.name) ? " on" : ""}"><input type="checkbox" data-cat="${esc(c.name)}"${sel.has(c.name) ? " checked" : ""}> ${esc(c.name)} <small>${c.n}</small></label>`).join("")}</div>
      <p class="note">Il faut au moins un thème. Une question déjà posée ne revient pas de la soirée.</p></div>`;
  }
  if (panel === "opts" && hostLobby) {
    const O = S.opts, seg = (k, vals, unit) => vals.map(v => `<button class="seg${O[k] === v ? " on" : ""}" data-o="${k}" data-v="${v}">${v}${unit}</button>`).join("");
    const tog = (k, label, help) => `<label class="tog"><input type="checkbox" data-t="${k}"${O[k] ? " checked" : ""}><span><b>${label}</b><small>${help}</small></span></label>`;
    return `<div class="sheet" role="dialog" aria-label="Options de l’émission"><div class="th-head"><b>Options de l’émission</b><span>tout est désactivé par défaut</span></div>
      <p class="lab">Temps de réponse</p><div class="segs">${seg("think", [10, 15, 20], " s")}</div>
      <p class="lab">Rangées ouvertes</p><div class="segs">${seg("rows", [3, 5, 8], "")}</div>
      ${S.autoHost ? "" : tog("auto", "Pilote automatique", "La question suivante se lance seule 8 s après la réponse.")}
      ${S.autoHost ? "" : tog("pickCat", "Thème au choix", "Avant chaque question, tu choisis entre 3 thèmes tirés au sort.")}
      ${tog("tiebreak", "Départage", "Si tous les derniers tombent en même temps, ils repartent avec 1 cœur.")}
      ${tog("priv", "Salle privée", "Invisible dans la liste : on entre seulement avec le code ou le lien.")}</div>`;
  }
  if (panel === "bots" && hostLobby) {
    const nb = S.seats.filter(s => s && s.bot).length, free = S.openSeats - S.count;
    return `<div class="sheet small-sheet" role="dialog" aria-label="Bots"><div class="th-head"><b>Bots de test</b><span>${nb} bot${nb > 1 ? "s" : ""}</span></div>
      <p class="note">Pour essayer une salle pleine : les bots répondent avec un niveau variable et réagissent parfois. Ils ne comptent pas dans les statistiques.</p>
      <div class="emos"><button class="chip" data-b="5"${free ? "" : " disabled"}>+ 5 bots</button><button class="chip" data-b="20"${free ? "" : " disabled"}>+ 20 bots</button>
      <button class="chip" data-b="fill"${free ? "" : " disabled"}>Remplir (${free})</button><button class="chip" data-b="clear"${nb ? "" : " disabled"}>Retirer les bots</button></div></div>`;
  }
  if (panel === "invite" && (S.isHost || S.autoHost)) {
    const url = location.origin + "/s/" + S.code;
    return `<div class="sheet invite" role="dialog" aria-label="Inviter"><div class="th-head"><b>Inviter des candidats</b><span>${esc(S.code)}</span></div>
      <div class="inv"><div id="qr" class="qr"></div><div><p class="note">Scanne le code ou ouvre ce lien :</p><p class="url">${esc(url)}</p><button class="btn ghost small" id="copy">Copier le lien</button></div></div></div>`;
  }
  if (panel === "emotes" && seated) {
    return `<div class="sheet small-sheet" role="dialog" aria-label="Réactions"><div class="emos">${EMOTE_LIST.map(([e, l], i) => `<button class="chip" data-e="${e}">${l}${i < 9 ? ` <kbd>${i + 1}</kbd>` : ""}</button>`).join("")}</div><p class="note">Touches 1 à 9 quand le panneau est ouvert (hors question).</p></div>`;
  }
  if (panel === "settings") {
    const v = A.volumes();
    return `<div class="sheet small-sheet" role="dialog" aria-label="Réglages"><div class="th-head"><b>Réglages</b></div>
      <button class="btn ghost small" id="mute">${A.isMuted() ? "Activer le son" : "Couper le son"}</button>
      <label class="lab" for="vm">Musique${A.nowPlaying() ? ` <small>· ♪ ${esc(A.nowPlaying())}</small>` : ""}</label><input type="range" id="vm" min="0" max="1" step="0.05" value="${v.music}">
      <label class="lab" for="vs">Effets</label><input type="range" id="vs" min="0" max="1" step="0.05" value="${v.sfx}">
      <p class="lab">Taille du texte</p><div class="segs">${["Normal", "Grand", "Très grand"].map((l, i) => `<button class="seg${textSize === i ? " on" : ""}" data-ts="${i}">${l}</button>`).join("")}</div>
      ${GL ? `<p class="lab">Affichage</p><div class="segs">${[["high", "3D"], ["low", "3D légère (sans ombres)"]].map(([k, l]) => `<button class="seg${quality === k ? " on" : ""}" data-qu="${k}">${l}</button>`).join("")}</div>` : ""}
      <label class="tog"><input type="checkbox" id="cap"${captions ? " checked" : ""}><span><b>Sous-titres des sons</b></span></label>
      <p class="lab">Voix de Gégé</p><div class="segs">${[...(hasVoice() ? [["voice", "Présentateur"]] : []), ["babble", "Babillage"], ["off", "Aucune"]].map(([k, l]) => `<button class="seg${voiceNow() === k ? " on" : ""}" data-vm="${k}">${l}</button>`).join("")}</div>      <p class="note">Raccourcis : A, B, C, D (ou 1 à 4) pour répondre${S.isHost ? ", Espace pour l’action principale" : ""}.</p></div>`;
  }
  return "";
}
function bindPanel() {
  const PRESET = {
    ch: ["Suisse", "Montagnes & Alpes", "Gastronomie", "Langue française", "Sport"],
    pop: ["Cinéma & séries", "Musique", "Jeux vidéo", "Sport", "Culture générale", "Gastronomie"],
    savoir: ["Géographie", "Histoire", "Sciences", "Espace", "Nature & animaux", "Corps humain", "Littérature", "Art", "Mythologie", "Maths & logique", "Inventions"],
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
  if ($("#qr")) drawQR(location.origin + "/s/" + S.code);
  if ($("#copy")) $("#copy").onclick = () => { navigator.clipboard && navigator.clipboard.writeText(location.origin + "/s/" + S.code).then(() => showToast("Lien copié !"), () => {}); };
  if ($("#mute")) $("#mute").onclick = () => { A.setMuted(!A.isMuted()); room(); };
  if ($("#vm")) $("#vm").oninput = e => A.setVolume("music", +e.target.value);
  if ($("#vs")) $("#vs").oninput = e => A.setVolume("sfx", +e.target.value);
  app.querySelectorAll("[data-ts]").forEach(b => b.onclick = () => { textSize = +b.dataset.ts; pref.set("textSize", textSize); document.documentElement.dataset.text = textSize; room(); });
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
function answer(i) {
  if (!S || S.phase !== "q") return; const mineS = S.mine >= 0 && S.seats[S.mine];
  if (!mineS || mineS.h <= 0 || Date.now() + off > S.q.deadline) return;
  sfx("click"); send({ t: "answer", i });
}
function flat() { // affichage 2D (sans WebGL, ou choisi dans les réglages)
  let h = '<div class="flat" aria-label="Gradins">', k = 0; const burnt = new Set(S.burnt || []);
  S.rows.forEach(n => { h += '<div class="r">'; for (let c = 0; c < n; c++, k++) { const s = S.seats[k], closed = k >= S.openSeats; h += s ? `<button class="s${k === S.mine ? " me" : ""}" data-s="${k}" title="${esc(s.name + (S.phase === "lobby" ? "" : " · " + "♥".repeat(Math.max(0, s.h))))}">${esc(s.name[0])}</button>` : `<button class="s free${burnt.has(k) ? " burnt" : ""}${closed ? " closed" : ""}" data-s="${k}" aria-label="Siège libre"${closed ? " disabled" : ""}></button>`; } h += "</div>"; });
  return h + "</div>";
}
// la salle se cadre sous l'écran de la question
function fitStage() { const tv = $(".tv"); if (stage && tv) stage.setInset(tv.getBoundingClientRect().bottom * 0.8); }
addEventListener("resize", fitStage);

// raccourcis clavier
document.addEventListener("keydown", e => {
  if (screen !== "room" || !S || e.target.closest("input,textarea")) return;
  const k = e.key.toLowerCase(), idx = "abcd".indexOf(k) >= 0 ? "abcd".indexOf(k) : "1234".indexOf(k);
  if (idx >= 0 && S.phase === "q") { answer(idx); e.preventDefault(); return; }
  if (panel === "emotes" && /^[1-9]$/.test(k) && EMOTE_LIST[+k - 1]) { send({ t: "emote", e: EMOTE_LIST[+k - 1][0] }); e.preventDefault(); }
  if ((k === " " || k === "enter") && (S.isHost || S.isOwner)) { const b = app.querySelector(".dock .ctl:not(:disabled)"); if (b) { b.click(); e.preventDefault(); } }
  if (k === "escape" && panel) { panel = ""; room(); }
});

// minuteur : chiffres + barre, tic-tac sur les 5 dernières secondes, réponses grisées à zéro
function tickClock() {
  const cd = $("#cd"); if (cd && S && S.startAt) cd.textContent = Math.max(0, Math.ceil((S.startAt - (Date.now() + off)) / 1000));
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
