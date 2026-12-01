// Blind test « Jeux vidéo » et « Animé » : extraits officiels de 30 s fournis par Deezer (voir scripts/deezer.js).
// Le jeu ne stocke aucun son : il demande à Deezer un lien d'écoute frais au moment de la question (/api/extrait/:id).
const DATA = require("./extraits-data");
const CAT = { jv: "Blind test Jeux vidéo", an: "Blind test Animé" };
const ASK = { jv: "De quel jeu vient cette musique ?", an: "De quel animé vient cette musique ?" };
const FAM = {};
for (const [fam, answer] of DATA) (FAM[fam] = FAM[fam] || []).push(answer);
module.exports = DATA.map(([fam, answer, id, lvl, fact], i) => {
  const pool = FAM[fam].filter(x => x !== answer), wrong = [];
  for (let k = 0; wrong.length < 3; k++) { const w = pool[(i * 7 + k * 11) % pool.length]; if (!wrong.includes(w)) wrong.push(w); }
  return [CAT[fam], ASK[fam], answer, wrong, fact || null, { audio: id, lvl, credit: "Extrait musical de 30 s : Deezer" }];
});
