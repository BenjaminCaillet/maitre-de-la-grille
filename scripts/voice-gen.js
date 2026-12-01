// Génère la voix de Gégé avec Azure Speech (voix neuronale suisse romande) et range les MP3 dans public/voice/.
//
//   node scripts/voice-gen.js --dry            compte les caractères, n'envoie rien
//   node scripts/voice-gen.js --only=lines     seulement les répliques d'animateur (~120 fichiers, quelques minutes)
//   node scripts/voice-gen.js                  tout (répliques + chaque question + chaque révélation)
//
// Variables (.env) : AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (ex. switzerlandnorth), AZURE_VOICE (défaut fr-CH-FabriceNeural)
// Incrémental : un fichier déjà présent n'est jamais redemandé. On peut interrompre et relancer sans perte.
require("dotenv").config();
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const QS = require("../questions");
const { LINES, announceLines, revealText } = require("../voice-lines");

const KEY = process.env.AZURE_SPEECH_KEY, REGION = process.env.AZURE_SPEECH_REGION || "switzerlandnorth";
const VOICE = process.env.AZURE_VOICE || "fr-CH-FabriceNeural";
const DRY = process.argv.includes("--dry"), ONLY = (process.argv.find(a => a.startsWith("--only=")) || "").slice(7);
const OUT = path.join(__dirname, "..", "public", "voice");
// même calcul d'identifiant que server.js : le nom du fichier dépend du texte prononcé et de la voix
const vid = t => crypto.createHash("sha1").update(VOICE + "|" + t).digest("hex").slice(0, 12);
const esc = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// ton d'animateur télé : un peu plus rapide et plus haut que la voix normale
const ssml = t => `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${VOICE.slice(0, 5)}"><voice name="${VOICE}"><prosody rate="+7%" pitch="+4%">${esc(t)}</prosody></voice></speak>`;

// liste de tout ce qu'il faut dire
const cats = [...new Set(QS.map(q => q[0]))];
const allLines = { ...LINES, ...announceLines(cats) };
const jobs = [];
for (const [key, variants] of Object.entries(allLines)) for (const t of variants) jobs.push({ kind: "l", key, text: t });
if (ONLY !== "lines") for (const q of QS) { jobs.push({ kind: "q", text: q[1] }); jobs.push({ kind: "q", text: revealText(q[2]) }); }
jobs.forEach(j => { j.id = vid(j.text); j.file = path.join(OUT, j.kind, j.id + ".mp3"); });

const todo = jobs.filter(j => !fs.existsSync(j.file));
const chars = todo.reduce((a, j) => a + j.text.length, 0);
console.log(`Voix : ${VOICE} (${REGION}) — ${jobs.length} phrases, ${todo.length} à générer, ${chars} caractères.`);
console.log(`Niveau gratuit Azure : 500 000 caractères par mois, 20 demandes par minute → environ ${Math.ceil(todo.length / 19)} minutes.`);

function writeManifest() {
  const lines = {};
  for (const j of jobs) if (j.kind === "l" && fs.existsSync(j.file)) (lines[j.key] = lines[j.key] || []).push(j.id);
  const q = jobs.filter(j => j.kind === "q" && fs.existsSync(j.file)).map(j => j.id);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ voice: VOICE, lines, q }));
  return { lines: Object.keys(lines).length, q: q.length };
}

async function synth(j) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const r = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "les-paris-sont-ouverts-voice" },
      body: ssml(j.text),
    });
    if (r.ok) { fs.mkdirSync(path.dirname(j.file), { recursive: true }); fs.writeFileSync(j.file, Buffer.from(await r.arrayBuffer())); return; }
    if (r.status === 401 || r.status === 403) throw new Error("Clé ou région refusée (" + r.status + "). Vérifie AZURE_SPEECH_KEY et AZURE_SPEECH_REGION.");
    if (r.status === 400) throw new Error("Voix ou texte refusé (400) pour : " + j.text);
    const wait = r.status === 429 ? 15000 * attempt : 4000 * attempt; // trop de demandes : on patiente de plus en plus
    console.log(`  … ${r.status}, nouvel essai dans ${wait / 1000} s`);
    await new Promise(res => setTimeout(res, wait));
  }
  throw new Error("Échec répété pour : " + j.text);
}

(async () => {
  if (DRY) { console.log("Mode à blanc : rien n'est envoyé."); return; }
  if (!KEY) { console.error("AZURE_SPEECH_KEY manquant dans .env"); process.exit(1); }
  let done = 0;
  for (const j of todo) {
    const t0 = Date.now();
    await synth(j);
    done++;
    if (done % 20 === 0 || done === todo.length) { const m = writeManifest(); console.log(`${done}/${todo.length} — manifeste : ${m.lines} répliques, ${m.q} questions/révélations`); }
    const elapsed = Date.now() - t0; if (elapsed < 3200) await new Promise(res => setTimeout(res, 3200 - elapsed)); // ≤ 19 demandes / minute
  }
  const m = writeManifest();
  console.log(`Terminé. ${m.lines} répliques, ${m.q} fichiers de questions.`);
})().catch(e => { writeManifest(); console.error("Arrêt :", e.message); process.exit(1); });
