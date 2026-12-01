// Produit TEXTES-NARRATEUR.txt : toutes les répliques de Gégé à faire enregistrer par une vraie voix,
// avec le nom de fichier à donner à chaque enregistrement. À relancer si voice-lines.js change.
//   node scripts/narrator-script.js
const fs = require("fs"), path = require("path");
const QS = require("../questions");
const { LINES, announceLines } = require("../voice-lines");

const slug = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/&/g, "et").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const WHEN = {
  welcome: "Quand des candidats arrivent dans la salle d’attente. Ton accueillant, détendu.",
  countdown: "Quand assez de joueurs sont installés : l’émission démarre dans 20 secondes. Ton pressant, enjoué.",
  intro: "Ouverture de l’émission, sur la musique du générique. LE moment showman : grand sourire, énergie maximale.",
  go: "Juste quand la question apparaît. Court, dynamique.",
  allGood: "Tous les candidats ont trouvé la bonne réponse. Admiratif.",
  nobody: "Personne n’a trouvé. Faussement dramatique, amusé.",
  mixed: "Certains ont trouvé, d’autres non. Neutre, encourageant.",
  eject: "Un candidat perd son dernier cœur et quitte le plateau. Mi-dramatique, mi-rigolo.",
  ejectMany: "Plusieurs candidats éjectés d’un coup. Dramatique.",
  tie: "Tout le monde tombe en même temps, on repart avec un cœur. Surpris, relance le suspense.",
  finale: "Il ne reste que deux candidats. Suspense, voix qui monte.",
  departage: "Les deux finalistes tombent ensemble : question d’estimation, le plus proche gagne. Tendu, malicieux.",
  repechage: "Des éliminés ont gagné assez de bucks en pariant et remontent sur le plateau. Coup de théâtre, ébahi.",
  winner: "Annonce du gagnant. Explosion de joie, comme à la télé.",
  tieEnd: "Fin de l’émission sur une égalité. Joyeux, étonné.",
  outro: "Après le générique de fin, avant une nouvelle émission. Chaleureux.",
  tf: "Avant une question vrai ou faux (manche éclair). Rapide, enjoué.",
  fastest: "Après une question : on salue le plus rapide à avoir bien répondu. Admiratif.",
  teamWin: "Mode équipes : la dernière équipe debout gagne. Fier, collectif.",
  marathonEnd: "Mode marathon : fin des 20 questions, on annonce le classement aux points. Haletant.",
  hello: "Petite phrase de présentation (sert de test dans les réglages). Sympathique.",
};

const TITLE = { welcome: "ACCUEIL", countdown: "COMPTE À REBOURS", intro: "OUVERTURE DE L’ÉMISSION", go: "DÉBUT DE QUESTION", allGood: "TOUT LE MONDE A JUSTE",
  nobody: "PERSONNE N’A TROUVÉ", mixed: "RÉPONSES PARTAGÉES", eject: "UNE ÉJECTION", ejectMany: "PLUSIEURS ÉJECTIONS", tie: "DÉPARTAGE",
  finale: "FINALE", departage: "DÉPARTAGE DE LA FINALE", repechage: "REPÊCHAGE DES PARIEURS", winner: "LE GAGNANT", tieEnd: "ÉGALITÉ FINALE", outro: "FIN D’ÉMISSION", tf: "VRAI OU FAUX", fastest: "LE PLUS RAPIDE", teamWin: "VICTOIRE D’ÉQUIPE", marathonEnd: "FIN DU MARATHON", hello: "PRÉSENTATION" };
const cats = [...new Set(QS.map(q => q[0]))];
const ann = announceLines(cats);
const out = [];
const line = s => out.push(s);
let total = 0;

line("LES PARIS SONT OUVERTS — Textes du présentateur (Gégé)");
line("=".repeat(60));
line("");
line("COMMENT ENREGISTRER");
line("- Un fichier par réplique, nommé exactement comme indiqué entre crochets (ex. intro-1.mp3).");
line("  Formats acceptés : .mp3, .m4a, .wav ou .ogg. Le micro d’un téléphone suffit.");
line("- Une pièce calme, sans écho (un salon avec des rideaux, ou dans une voiture à l’arrêt).");
line("- Téléphone à 20-30 cm de la bouche, toujours à la même distance.");
line("- Un petit silence (moins d’une seconde) avant et après la phrase, pas plus.");
line("- Ton : animateur de jeu télé des années 70, souriant, énergique, qui en fait un peu trop.");
line("  On doit « entendre le sourire ». Mieux vaut trop d’enthousiasme que pas assez.");
line("- Plusieurs variantes d’une même situation : les dire un peu différemment, le jeu les tire au hasard.");
line("- Ne jamais dire de pseudo : on ne les connaît pas à l’avance (ils s’affichent à l’écran).");
line("- Si une phrase ne passe pas bien à l’oral, l’adapter librement en gardant le sens.");
line("");

line("1. RÉPLIQUES DE L’ÉMISSION");
line("-".repeat(60));
for (const [key, variants] of Object.entries(LINES)) {
  line("");
  line(`▸ ${TITLE[key] || key.toUpperCase()} — ${WHEN[key] || ""}`);
  variants.forEach((t, i) => { line(`  [${slug(key)}-${i + 1}]  ${t}`); total++; });
}

line("");
line("");
line("2. ANNONCES DES THÈMES (avant chaque question)");
line("-".repeat(60));
line("Ton : présentation enjouée, avec un petit suspense sur « Et maintenant… ».");
for (const [key, variants] of Object.entries(ann)) {
  const cat = key.slice(4);
  line("");
  line(`▸ ${cat}`);
  variants.forEach((t, i) => { line(`  [ann-${slug(cat)}-${i + 1}]  ${t}`); total++; });
}

line("");
line("");
line("3. FACULTATIF : LES QUESTIONS");
line("-".repeat(60));
line(`Il y a ${QS.length} questions (et autant de « La bonne réponse était… »). C’est beaucoup trop pour un enregistrement`);
line("d’amis : elles restent simplement affichées à l’écran. Les répliques ci-dessus suffisent pour l’ambiance.");
line("");
line(`TOTAL : ${total} répliques à enregistrer (environ 15 à 20 minutes au micro, pauses comprises).`);

const file = path.join(__dirname, "..", "TEXTES-NARRATEUR.txt");
fs.writeFileSync(file, "﻿" + out.join("\r\n") + "\r\n"); // UTF-8 avec BOM + fins de ligne Windows : s'ouvre bien dans le Bloc-notes
console.log(`${total} répliques → ${file}`);
