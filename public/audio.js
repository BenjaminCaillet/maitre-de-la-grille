// Musique et bruitages synthétisés en direct (Web Audio) : aucun fichier, aucun droit d'auteur.
let ctx = null, master, musicBus, sfxBus, blindBus, timer = 0, mode = "off", step = 0, nextT = 0;
const store = (() => { try { return localStorage; } catch { return null; } })();
let muted = store ? store.getItem("muted") === "1" : false;
let musicVol = store && store.getItem("musicVol") ? +store.getItem("musicVol") : 0.5;
let sfxVol = store && store.getItem("sfxVol") ? +store.getItem("sfxVol") : 0.8;
let blindVol = store && store.getItem("blindVol") != null ? +store.getItem("blindVol") : 1; // extraits et mélodies du blind test, réglés à part des effets
let sfxOff = store ? store.getItem("sfxOff") === "1" : false; // effets coupés (applaudissements, jingles…), le blind test reste audible
let masterVol = store && store.getItem("masterVol") != null ? +store.getItem("masterVol") : 0.5; // volume général (curseur en haut à droite)

export function unlock() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : masterVol;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
  // réverbération de « studio télé » : réponse impulsionnelle générée (bruit qui décroît), un peu de son y est envoyé
  const verb = ctx.createConvolver(), len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.22; verb.connect(wet); wet.connect(master);
  duckNode = ctx.createGain(); duckNode.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.5; musicBus.connect(duckNode);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOff ? 0 : sfxVol; sfxBus.connect(master);
  blindBus = ctx.createGain(); blindBus.gain.value = blindVol; blindBus.connect(master);
  const mSend = ctx.createGain(); mSend.gain.value = 0.25; musicBus.connect(mSend); mSend.connect(verb);
  const sSend = ctx.createGain(); sSend.gain.value = 0.45; sfxBus.connect(sSend); sSend.connect(verb);
  if (mode !== "off") start(mode);
  if (crowdOn) crowd(true);
}
let duckNode = null, crowdOn = false, crowdNodes = null;
// « babillage » de Gégé : une syllabe chantée par groupe de lettres, timbre de marionnette, aucun vrai mot.
// Renvoie la durée (s). Volontairement court : la phrase complète est affichée dans sa bulle.
export function babble(text) {
  if (!ctx || muted) return 0;
  const syl = Math.min(26, Math.max(3, Math.round(text.replace(/[^\p{L}]/gu, "").length / 2.6)));
  const t0 = ctx.currentTime + 0.02, VOW = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840]]; // a, i, ou, è, o
  let t = t0;
  for (let i = 0; i < syl; i++) {
    const d = 0.065 + Math.random() * 0.04, end = i === syl - 1, f0 = 150 * Math.pow(2, ((Math.random() * 7 - 2) + (end ? -3 : 0)) / 12);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (end ? 0.85 : 1.04), t + d);
    const [a, b] = VOW[Math.floor(Math.random() * VOW.length)];
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f1.type = f2.type = "bandpass"; f1.frequency.value = a; f2.frequency.value = b; f1.Q.value = 6; f2.Q.value = 8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + d + 0.02);
    t += d + 0.015 + (Math.random() < 0.15 ? 0.08 : 0); // petites pauses, comme entre deux mots
  }
  duck(true); setTimeout(() => duck(false), (t - t0) * 1000 + 150);
  return t - t0;
}
// voix enregistrée de Gégé : enchaîne plusieurs clips MP3 (ex. révélation puis commentaire). Renvoie la durée totale (s).
const clipCache = new Map(); let voiceSrc = [], voiceGain = null;
async function loadClip(url) {
  if (!clipCache.has(url)) clipCache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(e => { clipCache.delete(url); throw e; }));
  return clipCache.get(url);
}
export function preloadClip(url) { if (ctx && url) loadClip(url).catch(() => {}); }
export async function voice(urls) {
  if (!ctx || muted || !urls.length) return 0;
  const bufs = await Promise.all(urls.map(loadClip));
  voiceSrc.forEach(s => { try { s.stop(); } catch {} }); voiceSrc = [];
  if (!voiceGain) { voiceGain = ctx.createGain(); voiceGain.connect(master); }
  voiceGain.gain.value = Math.min(1.4, sfxVol * 1.5); // la voix passe devant les effets
  let t = ctx.currentTime + 0.05;
  for (const b of bufs) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(voiceGain); s.start(t); voiceSrc.push(s); t += b.duration + 0.25; }
  const total = t - ctx.currentTime;
  duck(true); clearTimeout(voice.t); voice.t = setTimeout(() => duck(false), total * 1000);
  return total;
}
// la musique baisse pendant que le présentateur parle
export function duck(on) { if (duckNode) duckNode.gain.setTargetAtTime(on ? 0.3 : 1, ctx.currentTime, 0.12); }
// murmure du public : bruit filtré, en boucle, dont le volume ondule doucement
export function crowd(on) {
  crowdOn = on; if (!ctx) return;
  if (on && !crowdNodes) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 650; bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = 0;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
    src.connect(bp); bp.connect(g); g.connect(sfxBus); src.start(); lfo.start();
    g.gain.setTargetAtTime(0.035, ctx.currentTime, 0.8);
    crowdNodes = { src, lfo, g };
  } else if (!on && crowdNodes) {
    const n = crowdNodes; crowdNodes = null; n.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => { try { n.src.stop(); n.lfo.stop(); } catch {} }, 2500);
  }
}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; store && store.setItem("muted", m ? "1" : "0"); if (master) master.gain.setTargetAtTime(m ? 0 : masterVol, ctx.currentTime, 0.05); if (clipEl) clipEl.muted = m; }
export const masterVolume = () => masterVol;
export function setMaster(v) {
  masterVol = Math.max(0, Math.min(1, v)); store && store.setItem("masterVol", masterVol);
  if (master && !muted) master.gain.setTargetAtTime(masterVol, ctx.currentTime, 0.03);
  if (clipEl) clipEl.volume = Math.min(1, blindVol * masterVol * CLIP_GAIN);
}
export const volumes = () => ({ music: musicVol, sfx: sfxVol, blind: blindVol, sfxOff });
export function setSfxOff(off) { sfxOff = off; store && store.setItem("sfxOff", off ? "1" : "0"); if (sfxBus) sfxBus.gain.value = off ? 0 : sfxVol; }
export function setVolume(kind, v) {
  if (kind === "music") { musicVol = v; if (musicBus) musicBus.gain.value = v * 0.5; }
  else if (kind === "blind") { blindVol = v; if (blindBus) blindBus.gain.value = v; if (clipEl) clipEl.volume = Math.min(1, v * masterVol * CLIP_GAIN); }
  else { sfxVol = v; if (sfxBus) sfxBus.gain.value = sfxOff ? 0 : v; }
  store && store.setItem(kind === "music" ? "musicVol" : kind === "blind" ? "blindVol" : "sfxVol", v);
}

// ---------- briques sonores ----------
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function tone(t, note, dur, { type = "sine", vol = 0.2, bus = musicBus, cutoff = 0, attack = 0.005, glide = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz(note), t);
  if (glide) o.frequency.exponentialRampToValueAtTime(hz(note + glide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff; f.Q.value = 6; o.connect(f); node = f; }
  node.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(t, dur, { vol = 0.2, hp = 6000, bus = musicBus, bp = 0 } = {}) {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = bp ? "bandpass" : "highpass"; f.frequency.value = bp || hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.02);
}
function kick(t, vol = 0.6) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.3); }

// ---------- musique : un petit orchestre seventies, plusieurs morceaux qui tournent ----------
// Chaque morceau = tempo + grille d'accords + styles (basse, batterie, accompagnement, mélodie).
// Tout est joué en direct par les instruments synthétiques ci-dessus : aucun fichier, aucun droit d'auteur.
const N = { // accords (notes MIDI)
  Dm7: [62, 65, 69, 72], G7: [55, 59, 62, 65], Cmaj7: [60, 64, 67, 71], A7: [57, 61, 64, 67],
  Am7: [57, 60, 64, 67], D7: [62, 66, 69, 72], Gmaj7: [55, 59, 62, 66], E7: [56, 59, 62, 64],
  Fmaj7: [57, 60, 64, 65], Em7: [55, 59, 62, 64], Bbmaj7: [58, 62, 65, 69], Gm7: [55, 58, 62, 65], C7: [60, 64, 67, 70],
  C: [60, 64, 67, 72], F: [60, 65, 69, 72], G: [59, 62, 67, 71], Am: [57, 60, 64, 69],
};
const root = ch => { const r = ch[0] % 12; return 36 + (r < 4 ? r + 12 : r); }; // fondamentale grave de l'accord (entre 40 et 51)
const rootOf = { Dm7: 38, G7: 43, Cmaj7: 36, A7: 45, Am7: 45, D7: 38, Gmaj7: 43, E7: 40, Fmaj7: 41, Em7: 40, Bbmaj7: 46, Gm7: 43, C7: 36, C: 36, F: 41, G: 43, Am: 45 };
// petit hasard reproductible : la même mesure d'un même morceau donne la même mélodie (des phrases qui reviennent, comme une vraie chanson)
const seeded = (a, b) => { let x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

const TRACKS = {
  lobby: [
    { name: "Funk du plateau", bpm: 104, prog: ["Dm7", "G7", "Cmaj7", "A7"], bass: "funk", drums: "funk", comp: "clav", lead: "riff" },
    { name: "Disco des gradins", bpm: 118, prog: ["Am7", "D7", "Gmaj7", "Cmaj7", "Am7", "D7", "E7", "E7"], bass: "disco", drums: "disco", comp: "strings", lead: "melody" },
    { name: "Lounge moustache", bpm: 90, prog: ["Fmaj7", "Em7", "Dm7", "G7"], bass: "bossa", drums: "bossa", comp: "epiano", lead: "soft" },
    { name: "Soul du samedi soir", bpm: 96, prog: ["Bbmaj7", "Am7", "Gm7", "C7"], bass: "groove", drums: "backbeat", comp: "organ", lead: null },
    { name: "Fanfare alpine", bpm: 112, prog: ["C", "F", "G", "C", "Am", "F", "G", "C"], bass: "oompah", drums: "march", comp: "brass", lead: "yodel" },
    { name: "Jazz du vestiaire", bpm: 120, prog: ["Dm7", "G7", "Cmaj7", "Am7", "Dm7", "G7", "Em7", "A7"], bass: "walk", drums: "swing", comp: "epiano", lead: "soft" },
    { name: "Synthé de minuit", bpm: 108, prog: ["Am", "F", "C", "G"], bass: "disco", drums: "disco", comp: "strings", lead: "arp" },
    { name: "Galop des candidats", bpm: 138, prog: ["C", "Am", "F", "G"], bass: "oompah", drums: "gallop", comp: "brass", lead: "melody" },
    { name: "Reggae des coulisses", bpm: 78, prog: ["Am7", "D7", "Am7", "Em7"], bass: "groove", drums: "onedrop", comp: "skank", lead: "soft" },
  ],
  think: [
    { name: "Pulsation", bpm: 120, think: "pulse" },
    { name: "Horloge", bpm: 100, think: "clock" },
    { name: "Cordes à suspense", bpm: 132, think: "strings" },
    { name: "Tambours de la jungle", bpm: 116, think: "toms" },
    { name: "Arpège électrique", bpm: 126, think: "arp" },
  ],
  end: [
    { name: "Générique de fin", bpm: 116, prog: ["C", "F", "G", "C", "Am", "F", "G", "C"], bass: "oompah", drums: "march", comp: "brass", lead: "melody" },
    { name: "Boule à facettes", bpm: 122, prog: ["Fmaj7", "Em7", "Am7", "D7", "Gm7", "C7", "Fmaj7", "Fmaj7"], bass: "disco", drums: "disco", comp: "strings", lead: "arp" },
  ],
};
const BARS_PER_TRACK = 16; // environ 40 s, puis on passe au morceau suivant

// --- instruments d'accompagnement ---
function comp(kind, t, s, ch, spb) {
  switch (kind) {
    case "clav": if (s === 2 || s === 7 || s === 11 || s === 14) ch.forEach(n => tone(t, n, 0.12, { type: "square", vol: 0.018, cutoff: 2200 })); break;
    case "strings": if (s === 0) ch.forEach(n => tone(t, n - 12, spb * 16, { type: "sawtooth", vol: 0.018, cutoff: 1600, attack: 0.35 })); break;
    case "epiano": if (s === 0 || s === 6 || s === 10) ch.forEach(n => tone(t, n, 0.9, { type: "triangle", vol: 0.03, attack: 0.008 })); break;
    case "organ": if (s === 0 || s === 8) ch.forEach(n => { tone(t, n, spb * 7, { type: "square", vol: 0.012, cutoff: 1300, attack: 0.02 }); tone(t, n + 12, spb * 7, { type: "sine", vol: 0.015, attack: 0.02 }); }); break;
    case "skank": if (s === 4 || s === 12) ch.forEach(n => tone(t, n, 0.1, { type: "square", vol: 0.02, cutoff: 1800 })); break; // contretemps reggae
    case "brass": if (s === 0 || s === 6 || s === 10) ch.forEach(n => tone(t, n, s === 0 ? 0.35 : 0.18, { type: "sawtooth", vol: 0.022, cutoff: 1900, attack: 0.03 })); break;
  }
}
function bass(kind, t, s, r, spb) {
  const B = (n, d, v = 0.16) => tone(t, n, d, { type: "sawtooth", vol: v, cutoff: 520 });
  switch (kind) {
    case "funk": { const p = [0, null, 12, null, 0, 0, null, 7, null, 0, null, 10, null, 12, 10, 7][s]; if (p !== null) B(r + p, 0.2); break; }
    case "disco": if (s % 2 === 0) B(r + (s % 4 === 2 ? 12 : 0), 0.16, 0.14); break;
    case "bossa": if (s === 0 || s === 6) B(r, 0.5, 0.15); else if (s === 8 || s === 14) B(r + 7, 0.4, 0.13); break;
    case "groove": { const p = [0, null, null, 0, null, null, 7, null, 10, null, 12, null, null, 7, null, 5][s]; if (p !== null) B(r + p, 0.22); break; }
    case "walk": if (s % 4 === 0) B(r + [0, 4, 7, 10][s / 4], spb * 3.5, 0.14); break; // basse qui marche, façon jazz
    case "oompah": if (s === 0 || s === 8) B(r, 0.25, 0.17); else if (s === 4 || s === 12) B(r + 7, 0.2, 0.13); break;
  }
}
function drums(kind, t, s, fill) {
  if (fill && s >= 12) { tone(t, 50 - (s - 12) * 3, 0.18, { type: "sine", vol: 0.25, glide: -10 }); noise(t, 0.08, { vol: 0.1, bp: 1500 }); return; } // roulement de toms en fin de phrase
  const hat = v => noise(t, 0.035, { vol: v }), snare = v => noise(t, 0.13, { vol: v, bp: 1800 });
  switch (kind) {
    case "funk": if (s === 0 || s === 10) kick(t, 0.5); if (s === 4 || s === 12) snare(0.12); if (s % 2 === 0) hat(s % 4 === 2 ? 0.07 : 0.035); break;
    case "disco": if (s % 4 === 0) kick(t, 0.5); if (s === 4 || s === 12) snare(0.11); if (s % 4 === 2) noise(t, 0.12, { vol: 0.06 }); break; // charleston ouvert sur le contretemps
    case "bossa": if (s === 0 || s === 8) kick(t, 0.32); if ([3, 6, 10, 13].includes(s)) noise(t, 0.03, { vol: 0.07, bp: 3200 }); hat(0.02); break;
    case "backbeat": if (s === 0 || s === 7 || s === 10) kick(t, 0.45); if (s === 4 || s === 12) snare(0.13); if (s % 2 === 0) hat(0.04); break;
    case "swing": if ([0, 4, 7, 8, 12, 15].includes(s)) noise(t, 0.09, { vol: 0.035, hp: 7000 }); if (s === 4 || s === 12) noise(t, 0.03, { vol: 0.05 }); if (s === 0) kick(t, 0.25); break; // cymbale ride ternaire
    case "gallop": if (s === 0 || s === 8) kick(t, 0.45); if (s === 4 || s === 12) snare(0.1); if (s % 4 !== 1) hat(0.04); break;
    case "onedrop": if (s === 8) { kick(t, 0.5); noise(t, 0.05, { vol: 0.09, bp: 2600 }); } if (s % 2 === 0) hat(0.025); break;
    case "march": if (s === 0 || s === 8) kick(t, 0.4); if (s % 4 === 2) snare(0.08); if (s === 14 || s === 15) snare(0.05); break;
  }
}
function lead(kind, t, s, bar, ch, id) {
  if (!kind) return;
  const r = seeded(id, (bar % 8) * 16 + s), scale = [0, 2, 4, 7, 9, 12, 14, 16];
  switch (kind) {
    case "riff": if (bar % 4 === 3 && s >= 12 && s % 2 === 0) tone(t, 74 + (s - 12), 0.12, { type: "square", vol: 0.03, cutoff: 2400 }); break;
    case "melody": if ([0, 3, 6, 8, 11, 14].includes(s) && r < 0.55 && bar % 4 !== 3) tone(t, ch[Math.floor(r * 7) % ch.length] + 12, 0.22, { type: "square", vol: 0.022, cutoff: 2600 }); break;
    case "soft": if ([0, 6, 10].includes(s) && r < 0.4) tone(t, ch[Math.floor(r * 10) % ch.length] + 12, 0.5, { type: "sine", vol: 0.035, attack: 0.02 }); break;
    case "arp": if (s % 2 === 0 && bar % 4 !== 3) tone(t, ch[(s / 2) % ch.length] + 12, 0.14, { type: "sine", vol: 0.028, attack: 0.005 }); break; // arpège montant
    case "yodel": if (s % 2 === 0 && r < 0.6 && bar % 2 === 1) { const n = 72 + scale[Math.floor(r * 13) % scale.length]; tone(t, n, 0.16, { type: "sine", vol: 0.05, glide: s % 4 === 0 ? 5 : 0 }); } break; // petits sauts d'octave façon tyrolienne
  }
}
function thinkPlay(kind, t, s, bar) {
  switch (kind) {
    case "pulse": {
      const r = [38, 38, 39, 40][bar % 4]; // la tension monte d'un demi-ton
      if (s % 2 === 0) tone(t, r + (s % 4 === 2 ? 12 : 0), 0.14, { type: "sawtooth", vol: 0.14, cutoff: 420 + bar * 30 });
      if (s % 4 === 0) kick(t, 0.45); noise(t, 0.025, { vol: 0.05 });
      if (s === 0) tone(t, r + 36, 0.9, { type: "sine", vol: 0.03, attack: 0.3 });
      break;
    }
    case "clock": {
      tone(t, s % 2 ? 91 : 96, 0.03, { type: "square", vol: 0.03 }); // tic-tac
      if (s === 0 || s === 3) kick(t, s ? 0.3 : 0.45);                  // battement de cœur
      const r = [40, 40, 41, 41, 43, 43, 44, 44][bar % 8];
      if (s === 0) tone(t, r, 1.6, { type: "sawtooth", vol: 0.08, cutoff: 300, attack: 0.2 });
      if (s % 2 === 0) tone(t, r + 24 + [0, 3, 7, 12][(s / 2) % 4], 0.1, { type: "sine", vol: 0.025 });
      break;
    }
    case "toms": {
      if (s % 4 === 0 || s === 14) tone(t, [45, 43, 41, 40][(s / 4 | 0) % 4], 0.22, { type: "sine", vol: 0.28, glide: -8 });
      if (s % 2 === 1) noise(t, 0.02, { vol: 0.03, bp: 4000 });
      if (s === 0 && bar % 2 === 0) tone(t, 33 + (bar % 8 >= 4 ? 1 : 0), 3, { type: "sawtooth", vol: 0.06, cutoff: 260, attack: 0.4 });
      break;
    }
    case "arp": {
      const r = [45, 45, 46, 47][bar % 4];
      tone(t, r + 12 + [0, 3, 7, 12, 15, 12, 7, 3][s % 8], 0.1, { type: "square", vol: 0.02, cutoff: 1200 + (bar % 4) * 250 });
      if (s % 4 === 0) kick(t, 0.35);
      break;
    }
    case "strings": {
      const r = 38 + (bar % 4);
      if (s % 2 === 0) { tone(t, r + 12 + (s % 4 ? 0 : 12), 0.09, { type: "square", vol: 0.03, cutoff: 900 + (bar % 4) * 300 }); }
      if (s === 0) { tone(t, 33, 0.5, { type: "sine", vol: 0.3, glide: -7 }); noise(t, 0.3, { vol: 0.05, bp: 200 }); } // timbale
      if (s === 8) tone(t, r, 0.4, { type: "sawtooth", vol: 0.1, cutoff: 350 });
      break;
    }
  }
}

let bar = 0, track = null, trackBars = 0, anchor = 0; // anchor : instant du premier temps du morceau en cours
const lastPick = {};
function pickTrack(m) {
  const list = TRACKS[m]; if (!list) return null;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === lastPick[m]) i = (i + 1) % list.length; // jamais deux fois le même d'affilée
  lastPick[m] = i; return list[i];
}
function scheduler() {
  if (!track || !ctx) return;
  const spb = 60 / track.bpm / 4;
  while (nextT < ctx.currentTime + 0.12) {
    const t = nextT, s = step, id = TRACKS[mode] ? TRACKS[mode].indexOf(track) + 1 : 1;
    if (track.think) thinkPlay(track.think, t, s, bar);
    else {
      const name = track.prog[bar % track.prog.length], ch = N[name], r = rootOf[name] || root(ch);
      const fill = bar % 8 === 7 || (trackBars === BARS_PER_TRACK - 1 && mode !== "end");
      drums(track.drums, t, s, fill); bass(track.bass, t, s, r, spb); comp(track.comp, t, s, ch, spb); lead(track.lead, t, s, bar, ch, id);
    }
    nextT += spb; step = (step + 1) % 16;
    if (!step) {
      bar++; trackBars++;
      if (trackBars >= BARS_PER_TRACK && !track.think && TRACKS[mode] && TRACKS[mode].length > 1) { track = pickTrack(mode); bar = 0; trackBars = 0; anchor = nextT; } // morceau suivant
    }
  }
}
function start(m) {
  if (!ctx) return; clearInterval(timer); step = 0; bar = 0; trackBars = 0; nextT = ctx.currentTime + 0.05; anchor = nextT;
  track = pickTrack(m);
  timer = setInterval(scheduler, 25);
}
// temps de la musique (pour le mur d'ampoules) : numéro du temps et avancée dans le temps (0 à 1)
export function beat() {
  if (!ctx || !track || mode === "off" || muted) return null;
  const spb = 60 / track.bpm, x = Math.max(0, ctx.currentTime - anchor) / spb;
  return { n: Math.floor(x), f: x % 1 };
}
export const nowPlaying = () => track && mode !== "off" ? track.name : null;
export function music(m) {
  if (m === mode) return; mode = m;
  if (!ctx) return;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  if (m === "off") { clearInterval(timer); track = null; return; }
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime); musicBus.gain.exponentialRampToValueAtTime(Math.max(0.0001, musicVol * 0.5), ctx.currentTime + 0.4);
  start(m);
}

// ---------- blind test : joue une mélodie écrite en notes ----------
// format : "tempo|C5:1 D5:0.5 R:0.5 …" (note + octave, # pour dièse, b pour bémol, R = silence ; durée en temps)
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(n) { const m = n.match(/^([A-G])([#b]?)(-?\d)$/); if (!m) return null; return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); }
// extrait officiel (blind test jeux vidéo / animés) : un simple lecteur audio, au volume des effets
const CLIP_GAIN = 0.35; // les extraits Deezer sont mixés très fort (musique du commerce) : on les ramène au niveau des sons du jeu
let clipEl = null;
export function playClip(url) {
  stopClip(); if (muted) return;
  clipEl = new Audio(url); clipEl.volume = Math.min(1, blindVol * masterVol * CLIP_GAIN); duck(true);
  clipEl.onended = () => duck(false); clipEl.play().catch(() => duck(false));
}
export function stopClip() { if (clipEl) { clipEl.pause(); clipEl = null; duck(false); } }
let tuneStop = 0;
export function tune(str) {
  if (!ctx || muted) return 0;
  const [bpm, notes] = str.split("|"), beat = 60 / (+bpm || 100);
  const my = ++tuneStop; let t = ctx.currentTime + 0.08;
  for (const tok of notes.trim().split(/\s+/)) {
    const [n, d] = tok.split(":"), dur = (+d || 1) * beat;
    if (tuneStop !== my) break;
    if (n !== "R") { const m = midi(n); if (m != null) {
      tone(t, m, dur * 0.95, { bus: blindBus, type: "triangle", vol: 0.22, attack: 0.01 });
      tone(t, m + 12, dur * 0.6, { bus: blindBus, type: "sine", vol: 0.05, attack: 0.01 }); } }
    t += dur;
  }
  duck(true); setTimeout(() => duck(false), (t - ctx.currentTime) * 1000);
  return t - ctx.currentTime;
}

// ---------- jingle d'annonce, propre à chaque thème ----------
const JINGLE = {
  "Sport": "fanfare", "Histoire": "fanfare", "Mythologie": "fanfare",
  "Musique": "disco", "Cinéma & séries": "disco",
  "Jeux vidéo": "chip", "Jeux vidéo en images": "chip", "Maths & logique": "chip", "Inventions": "chip",
  "Espace": "space", "Sciences": "space", "Corps humain": "space",
  "Nature & animaux": "nature", "Géographie": "nature", "Montagnes & Alpes": "alpine", "Suisse": "alpine",
};
export function jingle(cat) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + 0.02, o = { bus: sfxBus }, style = JINGLE[cat] || "harp";
  let hsh = 0; for (const ch of String(cat)) hsh = (hsh * 31 + ch.charCodeAt(0)) % 997;
  const tr = [0, 2, 5, -3, 7][hsh % 5]; // chaque thème a sa tonalité
  switch (style) {
    case "fanfare": // trompettes : appel en triolets puis accord tenu
      [[0, 0.11], [0, 0.11], [0, 0.11], [7, 0.3], [4, 0.11], [7, 0.6]].reduce((at, [n, d]) => { tone(t + at, 67 + n + tr, d * 1.2, { ...o, type: "sawtooth", vol: 0.05, cutoff: 2400, attack: 0.015 }); return at + d; }, 0);
      [55, 59, 62].forEach(n => tone(t + 0.85, n + tr, 0.9, { ...o, type: "sawtooth", vol: 0.03, cutoff: 1600, attack: 0.03 }));
      noise(t + 0.85, 0.6, { ...o, vol: 0.06, hp: 5000 }); kickSfx(t + 0.85); break;
    case "disco": // basse en octaves, charleston, glissando de cordes
      for (let i = 0; i < 8; i++) { tone(t + i * 0.11, 40 + tr + (i % 2 ? 12 : 0), 0.1, { ...o, type: "sawtooth", vol: 0.12, cutoff: 600 }); noise(t + i * 0.11 + 0.055, 0.05, { ...o, vol: 0.05 }); }
      [72, 76, 79, 84].forEach((n, i) => tone(t + 0.5 + i * 0.05, n + tr, 0.6, { ...o, type: "sawtooth", vol: 0.025, cutoff: 3000, attack: 0.05 }));
      kickSfx(t); kickSfx(t + 0.44); break;
    case "chip": // arpège 8 bits très rapide
      [0, 4, 7, 12, 16, 19, 24, 19, 24, 28].forEach((n, i) => tone(t + i * 0.06, 60 + n + tr, 0.07, { ...o, type: "square", vol: 0.045 }));
      tone(t + 0.62, 84 + tr, 0.3, { ...o, type: "square", vol: 0.04, glide: 12 }); break;
    case "space": // glissade montante et scintillements
      tone(t, 48 + tr, 1.1, { ...o, type: "sine", vol: 0.12, glide: 24, attack: 0.2 });
      for (let i = 0; i < 9; i++) tone(t + 0.3 + i * 0.07, 84 + tr + (i * 5) % 12, 0.25, { ...o, type: "sine", vol: 0.03 }); break;
    case "nature": // flûte et petits trilles d'oiseau
      [0, 2, 4, 7, 9, 7, 12].forEach((n, i) => tone(t + i * 0.1, 72 + n + tr, 0.18, { ...o, type: "sine", vol: 0.07, attack: 0.02 }));
      for (let i = 0; i < 6; i++) tone(t + 0.75 + i * 0.04, 96 + (i % 2) * 3, 0.04, { ...o, type: "sine", vol: 0.03 }); break;
    case "alpine": // cloche de vache et saut d'octave façon yodel
      [0, 0.3, 0.45].forEach(at => { tone(t + at, 81, 0.35, { ...o, type: "square", vol: 0.03, cutoff: 1800 }); tone(t + at, 86, 0.3, { ...o, type: "square", vol: 0.02, cutoff: 1800 }); });
      [[67, 0.6], [79, 0.72], [76, 0.84], [72, 0.96]].forEach(([n, at]) => tone(t + at, n + tr, 0.2, { ...o, type: "sine", vol: 0.07, glide: 1 })); break;
    default: sfx("announce");
  }
}
function kickSfx(t) { const k = ctx.createOscillator(), g = ctx.createGain(); k.frequency.setValueAtTime(130, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); k.connect(g); g.connect(sfxBus); k.start(t); k.stop(t + 0.3); }

// ---------- bruitages ----------
export function sfx(name) {
  if (!ctx || muted) return; const t = ctx.currentTime + 0.01, o = { bus: sfxBus };
  switch (name) {
    case "click": tone(t, 84, 0.06, { ...o, type: "square", vol: 0.08, cutoff: 3000 }); break;
    case "pick": tone(t, 72, 0.08, { ...o, type: "square", vol: 0.1, cutoff: 2500 }); tone(t + 0.06, 79, 0.12, { ...o, type: "square", vol: 0.1, cutoff: 2500 }); break;
    case "sit": noise(t, 0.18, { ...o, vol: 0.25, bp: 700 }); tone(t, 50, 0.25, { ...o, type: "sawtooth", vol: 0.06, cutoff: 600, glide: -5 }); break;
    case "tick": tone(t, 96, 0.03, { ...o, type: "square", vol: 0.06 }); break;
    case "good": [72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.07, n, 0.3, { ...o, type: "triangle", vol: 0.16 })); break;
    case "bad": tone(t, 40, 0.5, { ...o, type: "sawtooth", vol: 0.18, cutoff: 900 }); tone(t, 41, 0.5, { ...o, type: "sawtooth", vol: 0.18, cutoff: 900 }); break;
    case "eject": tone(t, 84, 0.7, { ...o, type: "square", vol: 0.08, cutoff: 3000, glide: -36 }); noise(t + 0.1, 0.6, { ...o, vol: 0.15, bp: 1200 }); break;
    case "reveal": noise(t, 0.4, { ...o, vol: 0.12, bp: 400 }); tone(t, 60, 0.4, { ...o, type: "triangle", vol: 0.12 }); tone(t + 0.15, 67, 0.5, { ...o, type: "triangle", vol: 0.12 }); break;
    case "start": [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => tone(t + i * 0.11, n, 0.25, { ...o, type: "square", vol: 0.07, cutoff: 2800 })); break;
    case "win": [[60, 64, 67], [62, 65, 69], [64, 67, 72], [65, 69, 72, 77]].forEach((ch, i) => ch.forEach(n => tone(t + i * 0.22, n, i === 3 ? 1.2 : 0.25, { ...o, type: "sawtooth", vol: 0.05, cutoff: 2600 }))); noise(t + 0.66, 1.5, { ...o, vol: 0.06, bp: 3000 }); break;
    case "applause": { // une foule : beaucoup de claquements courts, qui montent puis retombent sur 3 s
      for (let i = 0; i < 160; i++) { const u = Math.random(), at = u * 3, env = Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u * 0.5); noise(t + at, 0.03 + Math.random() * 0.03, { ...o, vol: 0.03 + env * 0.09 * Math.random(), bp: 1100 + Math.random() * 2600 }); }
      noise(t, 3, { ...o, vol: 0.05, bp: 1800 }); break; // souffle de fond de la foule
    }
    case "announce": { // annonce du thème : glissade de harpe qui monte, puis accord de cuivres (façon jeu télé)
      const harp = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
      harp.forEach((n, i) => { tone(t + i * 0.045, n, 0.6, { ...o, type: "triangle", vol: 0.06 }); tone(t + i * 0.045, n + 12, 0.25, { ...o, type: "sine", vol: 0.02 }); });
      const hit = t + harp.length * 0.045 + 0.05;
      [60, 64, 67, 72].forEach(n => tone(hit, n, 0.9, { ...o, type: "sawtooth", vol: 0.04, cutoff: 1900, attack: 0.02 })); // accord de do majeur
      tone(hit, 48, 0.9, { ...o, type: "triangle", vol: 0.12 });
      break;
    }
    case "emote": tone(t, 88, 0.08, { ...o, type: "sine", vol: 0.06 }); break;
    case "pop": { const d = 0.25 + Math.random() * 0.5; noise(t + d, 0.25, { ...o, vol: 0.12, bp: 400 + Math.random() * 300 }); for (let i = 0; i < 6; i++) noise(t + d + 0.15 + Math.random() * 0.5, 0.02, { ...o, vol: 0.04, hp: 5000 }); break; } // feu d'artifice : détonation et crépitements
  }
}
