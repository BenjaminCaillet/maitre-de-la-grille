// Répliques de Gégé, le présentateur automatique. Elles sont lues par une voix de synthèse neuronale
// et enregistrées une fois pour toutes (scripts/voice-gen.js). Plusieurs variantes par moment, tirées au hasard.
// Pas de pseudo dans les phrases : on ne les connaît pas à l'avance (ils s'affichent dans la bulle de Gégé).
const LINES = {
  welcome: [
    "Bienvenue sur le plateau ! Installez-vous, on commence dès que la salle est prête.",
    "Bonsoir bonsoir ! Prenez place dans les gradins, l’émission va bientôt commencer.",
    "Ah, voilà du monde ! Installez-vous confortablement.",
  ],
  countdown: [
    "Plus que vingt secondes avant le début de l’émission !",
    "Attention, on démarre dans vingt secondes ! Derniers retardataires, dépêchez-vous !",
  ],
  intro: [
    "Mesdames et messieurs, bonsoir et bienvenue dans Le Roi du Gradin ! Trois cœurs chacun, quinze secondes par question. Un seul restera debout !",
    "Bonsoir à tous et bienvenue dans Le Roi du Gradin ! Les règles sont simples : une erreur, un cœur en moins. À zéro, c’est l’éjection !",
    "Bienvenue, bienvenue ! Ce soir, un seul d’entre vous repartira avec la couronne. Que le meilleur gagne !",
  ],
  go: [
    "À vous de jouer !",
    "Le chrono tourne !",
    "Réfléchissez bien…",
    "C’est parti !",
  ],
  allGood: [
    "Sans faute pour tout le monde, bravo !",
    "Tout le monde a trouvé ! Impressionnant !",
    "Quel public ! Cent pour cent de bonnes réponses !",
  ],
  nobody: [
    "Aïe aïe aïe, personne n’a trouvé !",
    "Oh là là, celle-là a piégé tout le monde !",
    "Personne ! Elle était coriace, celle-là.",
  ],
  mixed: [
    "Bien joué pour ceux qui ont trouvé !",
    "Certains ont eu le nez fin !",
    "Les gradins sont partagés !",
  ],
  eject: [
    "Et un candidat quitte le plateau !",
    "Éjection ! Merci d’avoir joué !",
    "Ça fait mal… un candidat nous quitte !",
  ],
  ejectMany: [
    "Plusieurs candidats quittent le plateau d’un coup !",
    "Hécatombe dans les gradins ! Plusieurs éjections !",
  ],
  tie: [
    "Égalité parfaite ! On repart avec un cœur chacun !",
    "Tout le monde tombe en même temps ? Pas question ! Un cœur chacun, et on continue !",
  ],
  finale: [
    "Plus que deux candidats… c’est la grande finale !",
    "Nous voici en finale ! Que le meilleur gagne !",
  ],
  winner: [
    "Et voici notre roi du gradin ! Bravo, bravo !",
    "Mesdames et messieurs, applaudissez notre grand gagnant !",
    "Il n’en reste qu’un ! Félicitations au roi du gradin !",
  ],
  tieEnd: [
    "Incroyable, une égalité ! La couronne sera partagée !",
    "Deux rois pour un seul gradin ! Bravo à nos gagnants !",
  ],
  outro: [
    "C’était Le Roi du Gradin ! À tout de suite pour une nouvelle émission !",
    "Merci à tous ! On remet ça dans quelques instants !",
  ],
  hello: ["Bonsoir, c’est Gégé ! Ravi de vous retrouver !"],
};

// annonce du thème : une réplique par thème (et deux tournures différentes)
function announceLines(categories) {
  const o = {};
  for (const c of categories) {
    const spoken = c.replace(/&/g, "et");
    o["ann:" + c] = [`Et maintenant… ${spoken} !`, `Thème suivant : ${spoken} !`];
  }
  return o;
}

// phrase de révélation propre à chaque question
const revealText = answer => `La bonne réponse était : ${answer} !`;

module.exports = { LINES, announceLines, revealText };
