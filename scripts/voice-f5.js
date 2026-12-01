// Voix de Gégé générée en local avec F5-TTS (clonage de ta propre voix), sans service en ligne.
//
//   node scripts/voice-f5.js export [--all]   écrit la liste des phrases à dire dans public/voice/jobs.json
//                                             (par défaut : les répliques d'animateur ; --all ajoute chaque question et révélation)
//   (puis le script Python scripts/voice-f5.py génère les MP3 dans public/voice/l/ et public/voice/q/)
//   node scripts/voice-f5.js manifest         recense les MP3 présents dans public/voice/manifest.json (lu par le jeu)
//
// Le nom de voix entre dans l'identifiant de chaque fichier (même calcul que server.js) : changer de voix = nouveaux fichiers.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const QS = require("../questions");
const { LINES, announceLines, revealText } = require("../voice-lines");
const VOICE = process.env.GEGE_VOICE || "cb-gege"; // nom de la voix (Chatterbox) : il entre dans le nom de chaque fichier
const OUT = path.join(__dirname, "..", "public", "voice");
const vid = t => crypto.createHash("sha1").update(VOICE + "|" + t).digest("hex").slice(0, 12);

const cats = [...new Set(QS.map(q => q[0]))];
const allLines = { ...LINES, ...announceLines(cats) };
const jobs = [];
for (const [key, variants] of Object.entries(allLines)) for (const t of variants) jobs.push({ kind: "l", key, text: t });
if (process.argv.includes("--all")) {
  const seen = new Set();
  for (const q of QS) for (const t of [q[1], revealText(q[2])]) if (!seen.has(t)) { seen.add(t); jobs.push({ kind: "q", text: t }); }
}
jobs.forEach(j => { j.id = vid(j.text); j.file = path.join(OUT, j.kind, j.id + ".mp3"); });

const cmd = process.argv[2];
if (cmd === "export") {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "jobs.json"), JSON.stringify(jobs.map(({ kind, key, text, id, file }) => ({ kind, key, text, id, file }))));
  const todo = jobs.filter(j => !fs.existsSync(j.file));
  console.log(`Voix « ${VOICE} » : ${jobs.length} phrases, ${todo.length} à générer → public/voice/jobs.json`);
} else if (cmd === "manifest") {
  // le manifeste recense TOUTES les répliques et questions présentes (même si l'export n'en listait qu'une partie)
  const all = [];
  for (const [key, variants] of Object.entries(allLines)) for (const t of variants) all.push({ kind: "l", key, id: vid(t) });
  for (const q of QS) for (const t of [q[1], revealText(q[2])]) all.push({ kind: "q", id: vid(t) });
  const has = j => fs.existsSync(path.join(OUT, j.kind, j.id + ".mp3"));
  const lines = {};
  for (const j of all) if (j.kind === "l" && has(j)) (lines[j.key] = lines[j.key] || []).push(j.id);
  const q = [...new Set(all.filter(j => j.kind === "q" && has(j)).map(j => j.id))];
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ voice: VOICE, lines, q }));
  console.log(`Manifeste : ${Object.keys(lines).length} répliques (${Object.values(lines).flat().length} fichiers), ${q.length} questions/révélations.`);
} else {
  console.log("Usage : node scripts/voice-f5.js export [--all] | manifest");
}
