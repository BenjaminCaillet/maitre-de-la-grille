// Convertit les quiz téléchargés depuis OpenQuizzDB (https://www.openquizzdb.org, licence CC BY-SA 4.0)
// en questions pour le jeu : questions/openquizzdb.js.
//   node scripts/openquizzdb.js <dossier contenant index.json et raw/*.json>
// Les catégories d'OpenQuizzDB sont regroupées dans celles du jeu, avec quelques nouvelles (BD, Télévision…).
const fs = require("fs"), path = require("path");
const src = process.argv[2]; if (!src) { console.error("usage : node scripts/openquizzdb.js <dossier>"); process.exit(1); }
const index = JSON.parse(fs.readFileSync(path.join(src, "index.json"), "utf8"));
const CAT = {
  ANIMAUX: "Nature & animaux", NATURE: "Nature & animaux", ARCHEOLOGIE: "Histoire", HISTOIRE: "Histoire",
  ARTS: "Art", BD: "BD", CELEBRITES: "Célébrités", CINEMA: "Cinéma & séries", TELEVISION: "Télévision",
  CULTURE: "Culture générale", QUOTIDIEN: "Vie quotidienne", LOISIRS: "Loisirs", GASTRONOMIE: "Gastronomie",
  GEOGRAPHIE: "Géographie", MONDE: "Géographie", TOURISME: "Géographie",
  INFORMATIQUE: "Informatique & web", INTERNET: "Informatique & web", WEB: "Informatique & web",
  LITTERATURE: "Littérature", MUSIQUE: "Musique", SCIENCES: "Sciences", SPORTS: "Sport",
  ORTHOQUIZZ: "Langue française", MOTSCROISES: "Langue française", ALPHAQUIZZ: "Culture générale",
  DEFI: "Maths & logique", // QUADRIQUIZZ écarté : format de devinette qui ne marche pas en 4 réponses
};
// questions repérées comme fausses ou douteuses (à compléter au fil des parties)
const BAD = ["Quelle était la profession de Barack Obama avant de devenir président ?"];
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
const existing = new Set(require("../questions").filter(q => !(q[5] && q[5].oq)).map(q => norm(q[1]))); // sans les questions déjà importées
const out = [], seen = new Set(); let skipped = 0;
for (const q of index) {
  const cat = CAT[q.cat]; if (!cat) continue; // pas de catégorie « adultes »
  const file = path.join(src, "raw", q.id + ".json"); if (!fs.existsSync(file)) continue;
  const j = JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
  for (const it of j.quizz || []) {
    const text = String(it.question || "").trim(), ans = String(it.réponse || "").trim(), props = (it.propositions || []).map(x => String(x).trim());
    const wrong = props.filter(p => p !== ans);
    // contrôles : une seule bonne réponse parmi 4 propositions distinctes, textes raisonnables, pas de doublon
    const ok = text.length > 10 && text.length < 160 && props.length === 4 && props.includes(ans) && wrong.length === 3 && new Set(props.map(norm)).size === 4
      && props.every(p => p.length > 0 && p.length < 60) && !BAD.includes(text) && !seen.has(norm(text)) && !existing.has(norm(text));
    if (!ok) { skipped++; continue; }
    seen.add(norm(text));
    const fact = it.anecdote && String(it.anecdote).length < 260 ? String(it.anecdote).trim() : null;
    out.push([cat, text, ans, wrong, fact, { credit: "Question : OpenQuizzDB, " + (j["rédacteur"] || "auteur inconnu") + " (CC BY-SA 4.0)", oq: q.id }]);
  }
}
fs.writeFileSync(path.join(__dirname, "..", "questions", "openquizzdb.js"),
  "// Questions issues d'OpenQuizzDB (https://www.openquizzdb.org), licence CC BY-SA 4.0. Généré par scripts/openquizzdb.js.\nmodule.exports = " + JSON.stringify(out) + ";\n");
const c = {}; out.forEach(q => c[q[0]] = (c[q[0]] || 0) + 1);
console.log(out.length + " questions gardées, " + skipped + " écartées"); console.log(c);
