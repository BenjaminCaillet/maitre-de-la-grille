// Musique et bruitages synthétisés en direct (Web Audio) : aucun fichier, aucun droit d'auteur.
let ctx = null, master, musicBus, sfxBus, timer = 0, mode = "off", step = 0, nextT = 0;
const store = (() => { try { return localStorage; } catch { return null; } })();
let muted = store ? store.getItem("muted") === "1" : false;
let musicVol = store && store.getItem("musicVol") ? +store.getItem("musicVol") : 0.5;
let sfxVol = store && store.getItem("sfxVol") ? +store.getItem("sfxVol") : 0.8;

export function unlock() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
  // réverbération de « studio télé » : réponse impulsionnelle générée (bruit qui décroît), un peu de son y est envoyé
  const verb = ctx.createConvolver(), len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.22; verb.connect(wet); wet.connect(master);
  duckNode = ctx.createGain(); duckNode.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.5; musicBus.connect(duckNode);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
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
export function setMuted(m) { muted = m; store && store.setItem("muted", m ? "1" : "0"); if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05); }
export const volumes = () => ({ music: musicVol, sfx: sfxVol });
export function setVolume(kind, v) {
  if (kind === "music") { musicVol = v; if (musicBus) musicBus.gain.value = v * 0.5; } else { sfxVol = v; if (sfxBus) sfxBus.gain.value = v; }
  store && store.setItem(kind === "music" ? "musicVol" : "sfxVol", v);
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

// ---------- musique : boucles de 16 pas ----------
// Attente : groove funk (Dm7 – G7 – Cmaj7 – A7), basse syncopée, piano électrique, charleston.
const CHORDS = [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [57, 61, 64, 67]];
const BASS = [[38, 0, 50, 0, 38, 38, 0, 45, 0, 38, 0, 48, 0, 50, 48, 45], [43, 0, 55, 0, 43, 43, 0, 50, 0, 43, 0, 53, 0, 55, 53, 50], [36, 0, 48, 0, 36, 36, 0, 43, 0, 36, 0, 47, 0, 48, 47, 43], [33, 0, 45, 0, 33, 33, 0, 40, 0, 33, 0, 44, 0, 45, 44, 40]];
const SONGS = {
  lobby: { bpm: 104, play(t, s, bar) {
    const b = BASS[bar % 4][s]; if (b) tone(t, b, 0.22, { type: "sawtooth", vol: 0.16, cutoff: 500 });
    if (s === 0 || s === 10) kick(t, 0.5);
    if (s === 4 || s === 12) noise(t, 0.12, { vol: 0.12, bp: 1800 });
    if (s % 2 === 0) noise(t, 0.04, { vol: s % 4 === 2 ? 0.07 : 0.035 });
    if (s === 2 || s === 7 || s === 11) CHORDS[bar % 4].forEach(n => tone(t, n, 0.3, { type: "triangle", vol: 0.035, attack: 0.01 }));
    if (bar % 4 === 3 && s >= 12 && s % 2 === 0) tone(t, 74 + (s - 12), 0.12, { type: "square", vol: 0.03, cutoff: 2400 });
  } },
  think: { bpm: 120, play(t, s, bar) {
    const root = [38, 38, 39, 40][bar % 4]; // la tension monte d'un demi-ton
    if (s % 2 === 0) tone(t, root + (s % 4 === 2 ? 12 : 0), 0.14, { type: "sawtooth", vol: 0.14, cutoff: 420 + bar * 30 });
    if (s % 4 === 0) kick(t, 0.45);
    noise(t, 0.025, { vol: 0.05 });
    if (s === 0) tone(t, root + 36, 0.9, { type: "sine", vol: 0.03, attack: 0.3 });
  } },
};
let bar = 0;
function scheduler() {
  const song = SONGS[mode]; if (!song || !ctx) return;
  const spb = 60 / song.bpm / 4;
  while (nextT < ctx.currentTime + 0.12) { song.play(nextT, step, bar); nextT += spb; step = (step + 1) % 16; if (!step) bar++; }
}
function start(m) {
  if (!ctx) return; clearInterval(timer); step = 0; bar = 0; nextT = ctx.currentTime + 0.05;
  timer = setInterval(scheduler, 25);
}
export function music(m) {
  if (m === mode) return; mode = m;
  if (!ctx) return;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  if (m === "off") { clearInterval(timer); return; }
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime); musicBus.gain.exponentialRampToValueAtTime(Math.max(0.0001, musicVol * 0.5), ctx.currentTime + 0.4);
  start(m);
}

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
    case "drumroll": { // roulement qui accélère et monte, puis coup de cymbale
      let at = 0, gap = 0.09;
      while (at < 1.9) { noise(t + at, 0.06, { ...o, vol: 0.05 + (at / 1.9) * 0.14, bp: 1900 }); at += gap; gap = Math.max(0.028, gap * 0.94); }
      noise(t + 2, 1.2, { ...o, vol: 0.12, hp: 5000 }); tone(t + 2, 43, 0.4, { ...o, type: "sine", vol: 0.3, glide: -12 }); break;
    }
    case "emote": tone(t, 88, 0.08, { ...o, type: "sine", vol: 0.06 }); break;
  }
}
