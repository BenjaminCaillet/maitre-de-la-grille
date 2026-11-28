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
  musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.5; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
  if (mode !== "off") start(mode);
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
    case "applause": for (let i = 0; i < 40; i++) noise(t + Math.random() * 1.6, 0.05, { ...o, vol: 0.06 + Math.random() * 0.06, bp: 1500 + Math.random() * 2500 }); break;
    case "emote": tone(t, 88, 0.08, { ...o, type: "sine", vol: 0.06 }); break;
  }
}
