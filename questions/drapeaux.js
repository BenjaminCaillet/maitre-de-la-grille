// Questions « drapeaux » : chaque drapeau est dessiné par code (SVG), aucun fichier image.
// [catégorie, question, bonne réponse, [3 mauvaises], anecdote, { img, lvl }]
// Les mauvaises réponses sont choisies parmi des drapeaux qui se ressemblent (mêmes couleurs ou même dessin).
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">${body}</svg>`;
const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const V = (...c) => svg(60, 40, c.map((col, i) => R(i * 60 / c.length, 0, 60 / c.length + 0.2, 40, col)).join(""));
const H = (...c) => svg(60, 40, c.map((col, i) => R(0, i * 40 / c.length, 60, 40 / c.length + 0.2, col)).join(""));
function starPts(cx, cy, r, rot = -90) {
  const p = [];
  for (let i = 0; i < 10; i++) { const a = (rot + i * 36) * Math.PI / 180, rr = i % 2 ? r * 0.4 : r; p.push((cx + Math.cos(a) * rr).toFixed(2) + "," + (cy + Math.sin(a) * rr).toFixed(2)); }
  return p.join(" ");
}
const star = (cx, cy, r, c, rot) => `<polygon points="${starPts(cx, cy, r, rot)}" fill="${c}"/>`;
// croix nordique : bande verticale décalée vers la hampe
const nordic = (bg, cross, inner) => svg(60, 40, R(0, 0, 60, 40, bg) + R(16, 0, 10, 40, cross) + R(0, 15, 60, 10, cross) + (inner ? R(18.5, 0, 5, 40, inner) + R(0, 17.5, 60, 5, inner) : ""));

const F = [
  // [pays, svg, niveau, [3 mauvaises], anecdote]
  ["La France", V("#0055a4", "#ffffff", "#ef4135"), 1, ["L’Italie", "Les Pays-Bas", "La Russie"]],
  ["L’Italie", V("#009246", "#ffffff", "#ce2b37"), 1, ["L’Irlande", "Le Mexique", "La Hongrie"]],
  ["L’Irlande", V("#169b62", "#ffffff", "#ff883e"), 2, ["La Côte d’Ivoire", "L’Italie", "L’Inde"], "Le drapeau de la Côte d’Ivoire utilise les mêmes couleurs, mais dans l’ordre inverse : orange côté hampe."],
  ["La Côte d’Ivoire", V("#f77f00", "#ffffff", "#009e60"), 3, ["L’Irlande", "Le Niger", "L’Inde"], "Celui de l’Irlande a les mêmes couleurs dans l’autre sens : vert côté hampe."],
  ["La Belgique", V("#000000", "#fdda24", "#ef3340"), 1, ["L’Allemagne", "La Roumanie", "Le Mali"], "Mêmes couleurs que l’Allemagne, mais en bandes verticales."],
  ["La Roumanie", V("#002b7f", "#fcd116", "#ce1126"), 2, ["Le Tchad", "La Moldavie", "La Belgique"], "Le drapeau du Tchad est presque identique : seul son bleu est un peu plus foncé."],
  ["Le Mali", V("#14b53a", "#fcd116", "#ce1126"), 3, ["La Guinée", "Le Sénégal", "Le Cameroun"]],
  ["La Guinée", V("#ce1126", "#fcd116", "#009460"), 3, ["Le Mali", "Le Ghana", "Le Sénégal"], "C’est le drapeau du Mali… à l’envers."],
  ["Le Nigeria", V("#008751", "#ffffff", "#008751"), 2, ["Le Pakistan", "L’Algérie", "La Zambie"]],
  ["Le Pérou", V("#d91023", "#ffffff", "#d91023"), 2, ["Le Canada", "L’Autriche", "Le Chili"]],
  ["L’Allemagne", H("#000000", "#dd0000", "#ffce00"), 1, ["La Belgique", "L’Autriche", "La Lituanie"]],
  ["Les Pays-Bas", H("#ae1c28", "#ffffff", "#21468b"), 1, ["Le Luxembourg", "La France", "La Croatie"], "Le Luxembourg a presque le même, avec un bleu ciel et un format plus allongé."],
  ["La Russie", H("#ffffff", "#0039a6", "#d52b1e"), 1, ["La Slovénie", "La Serbie", "Les Pays-Bas"]],
  ["Le Luxembourg", H("#ed2939", "#ffffff", "#00a1de"), 3, ["Les Pays-Bas", "La Croatie", "Le Paraguay"], "Il se distingue de celui des Pays-Bas par son bleu ciel."],
  ["L’Autriche", H("#ed2939", "#ffffff", "#ed2939"), 1, ["La Lettonie", "Le Pérou", "La Pologne"], "Un des plus anciens drapeaux du monde : la légende le fait remonter au XIIe siècle."],
  ["La Hongrie", H("#ce2939", "#ffffff", "#477050"), 2, ["L’Italie", "La Bulgarie", "L’Iran"]],
  ["La Bulgarie", H("#ffffff", "#00966e", "#d62612"), 2, ["La Hongrie", "La Lituanie", "La Russie"]],
  ["La Lituanie", H("#fdb913", "#006a44", "#c1272d"), 3, ["La Bolivie", "Le Ghana", "L’Éthiopie"]],
  ["L’Estonie", H("#0072ce", "#000000", "#ffffff"), 3, ["La Lettonie", "La Finlande", "La Lituanie"]],
  ["L’Arménie", H("#d90012", "#0033a0", "#f2a800"), 3, ["La Colombie", "La Roumanie", "La Moldavie"]],
  ["La Bolivie", H("#d52b1e", "#f9e300", "#007934"), 3, ["La Lituanie", "Le Ghana", "Le Mali"]],
  ["Le Gabon", H("#009e60", "#fcd116", "#3a75c4"), 3, ["La Sierra Leone", "Le Rwanda", "La Tanzanie"]],
  ["La Sierra Leone", H("#1eb53a", "#ffffff", "#0072c6"), 3, ["Le Gabon", "Le Nigeria", "Le Botswana"]],
  ["Le Yémen", H("#ce1126", "#ffffff", "#000000"), 3, ["L’Égypte", "La Syrie", "L’Irak"], "L’Égypte, la Syrie et l’Irak ajoutent un emblème ou des étoiles sur la bande blanche."],
  ["La Pologne", H("#ffffff", "#dc143c"), 1, ["L’Indonésie", "Monaco", "L’Autriche"], "Ceux de l’Indonésie et de Monaco ont les mêmes couleurs, mais le rouge en haut."],
  ["L’Ukraine", H("#0057b7", "#ffd700"), 1, ["La Suède", "Le Kazakhstan", "La Roumanie"], "Le bleu évoque le ciel, le jaune les champs de blé."],
  ["L’Indonésie", H("#ce1126", "#ffffff"), 2, ["La Pologne", "Singapour", "L’Autriche"], "Monaco a exactement le même dessin : seules les proportions changent."],
  ["La Colombie", svg(60, 40, R(0, 0, 60, 20, "#fcd116") + R(0, 20, 60, 10, "#003893") + R(0, 30, 60, 10, "#ce1126")), 2, ["L’Équateur", "Le Venezuela", "L’Arménie"], "L’Équateur a le même dessin, avec un blason au centre."],
  ["Le Japon", svg(60, 40, R(0, 0, 60, 40, "#ffffff") + '<circle cx="30" cy="20" r="12" fill="#bc002d"/>'), 1, ["La Corée du Sud", "Le Bangladesh", "Le Laos"]],
  ["Le Bangladesh", svg(60, 40, R(0, 0, 60, 40, "#006a4e") + '<circle cx="27" cy="20" r="12" fill="#f42a41"/>'), 2, ["Le Japon", "Le Pakistan", "Les Palaos"], "Le disque rouge est un peu décalé vers la hampe : quand le drapeau flotte, il paraît centré."],
  ["Les Palaos", svg(60, 40, R(0, 0, 60, 40, "#4aadd6") + '<circle cx="26" cy="20" r="11" fill="#ffde00"/>'), 3, ["Le Bangladesh", "Le Japon", "Les Fidji"], "Le disque jaune représente la pleine lune sur l’océan Pacifique."],
  ["La Suisse", svg(40, 40, R(0, 0, 40, 40, "#da291c") + R(16.5, 8, 7, 24, "#ffffff") + R(8, 16.5, 24, 7, "#ffffff")), 1, ["Le Danemark", "Les Tonga", "L’Autriche"], "Avec le Vatican, c’est le seul drapeau de pays carré."],
  ["Le Danemark", nordic("#c8102e", "#ffffff"), 1, ["La Suisse", "La Norvège", "L’Autriche"], "Le Dannebrog serait le plus ancien drapeau national encore utilisé."],
  ["La Suède", nordic("#006aa7", "#fecc00"), 1, ["La Finlande", "L’Ukraine", "La Norvège"]],
  ["La Norvège", nordic("#ba0c2f", "#ffffff", "#00205b"), 2, ["L’Islande", "Le Danemark", "La Finlande"], "L’Islande a le même dessin, couleurs inversées : fond bleu et croix rouge."],
  ["La Finlande", nordic("#ffffff", "#002f6c"), 2, ["La Suède", "L’Islande", "L’Estonie"]],
  ["L’Islande", nordic("#02529c", "#ffffff", "#dc1e35"), 3, ["La Norvège", "La Finlande", "Les Îles Féroé"]],
  ["La Grèce", svg(54, 36, Array.from({ length: 9 }, (_, i) => R(0, i * 4, 54, 4.1, i % 2 ? "#ffffff" : "#0d5eaf")).join("") + R(0, 0, 20, 20, "#0d5eaf") + R(8, 0, 4, 20, "#ffffff") + R(0, 8, 20, 4, "#ffffff")), 2, ["L’Uruguay", "Chypre", "Israël"], "Ses neuf bandes rappelleraient les neuf syllabes de la devise « Liberté ou la mort » en grec."],
  ["La Thaïlande", svg(60, 40, R(0, 0, 60, 40, "#a51931") + R(0, 6.67, 60, 26.66, "#f4f5f8") + R(0, 13.33, 60, 13.34, "#2d2a4a")), 2, ["Le Costa Rica", "Le Laos", "Le Cambodge"]],
  ["La Lettonie", svg(60, 30, R(0, 0, 60, 30, "#9e3039") + R(0, 12, 60, 6, "#ffffff")), 3, ["L’Autriche", "Le Liban", "L’Estonie"], "Son rouge brun très particulier est souvent appelé « rouge letton »."],
  ["La Tchéquie", svg(60, 40, R(0, 0, 60, 20, "#ffffff") + R(0, 20, 60, 20, "#d7141a") + '<polygon points="0,0 30,20 0,40" fill="#11457e"/>'), 2, ["La Slovaquie", "Les Philippines", "La Pologne"]],
  ["La Jamaïque", svg(60, 30, R(0, 0, 60, 30, "#009b3a") + '<polygon points="0,0 30,15 0,30" fill="#000000"/><polygon points="60,0 30,15 60,30" fill="#000000"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fed100" stroke-width="5"/>'), 2, ["La Tanzanie", "L’Afrique du Sud", "Le Brésil"], "C’est le seul drapeau national sans rouge, blanc ni bleu."],
  ["Le Bénin", svg(60, 40, R(0, 0, 60, 20, "#fcd116") + R(0, 20, 60, 20, "#e8112d") + R(0, 0, 24, 40, "#008751")), 3, ["Madagascar", "Le Togo", "Le Sénégal"]],
  ["Madagascar", svg(60, 40, R(0, 0, 60, 20, "#fc3d32") + R(0, 20, 60, 20, "#007e3a") + R(0, 0, 20, 40, "#ffffff")), 3, ["Le Bénin", "Les Maldives", "Les Comores"]],
  ["Les Émirats arabes unis", svg(60, 30, R(0, 0, 60, 10, "#00732f") + R(0, 10, 60, 10, "#ffffff") + R(0, 20, 60, 10, "#000000") + R(0, 0, 15, 30, "#ff0000")), 3, ["Le Koweït", "La Jordanie", "Le Soudan"]],
  ["Le Brésil", svg(60, 42, R(0, 0, 60, 42, "#009c3b") + '<polygon points="30,5 55,21 30,37 5,21" fill="#ffdf00"/><circle cx="30" cy="21" r="9" fill="#002776"/>'), 1, ["Le Portugal", "La Jamaïque", "L’Argentine"], "Le ciel étoilé du disque bleu est celui de Rio de Janeiro le matin du 15 novembre 1889."],
  ["Le Laos", svg(60, 40, R(0, 0, 60, 40, "#ce1126") + R(0, 10, 60, 20, "#002868") + '<circle cx="30" cy="20" r="8" fill="#ffffff"/>'), 3, ["La Thaïlande", "Le Japon", "Le Cambodge"]],
  ["Le Chili", svg(60, 40, R(0, 0, 60, 20, "#ffffff") + R(0, 20, 60, 20, "#d52b1e") + R(0, 0, 20, 20, "#0039a6") + star(10, 10, 5, "#ffffff")), 2, ["La Tchéquie", "Cuba", "Porto Rico"], "Il ressemble beaucoup au drapeau de l’État américain du Texas."],
  ["Le Viêt Nam", svg(60, 40, R(0, 0, 60, 40, "#da251d") + star(30, 20, 12, "#ffff00")), 2, ["La Chine", "Le Maroc", "La Turquie"]],
  ["La Somalie", svg(60, 40, R(0, 0, 60, 40, "#4189dd") + star(30, 20, 11, "#ffffff")), 3, ["Le Viêt Nam", "Les Palaos", "Le Kosovo"]],
  ["Le Maroc", svg(60, 40, R(0, 0, 60, 40, "#c1272d") + `<polygon points="${starPts(30, 20, 11)}" fill="none" stroke="#006233" stroke-width="1.6"/>`), 2, ["La Turquie", "Le Viêt Nam", "La Tunisie"]],
  ["La Turquie", svg(60, 40, R(0, 0, 60, 40, "#e30a17") + '<circle cx="21" cy="20" r="10" fill="#ffffff"/><circle cx="23.5" cy="20" r="8" fill="#e30a17"/>' + star(32, 20, 4.2, "#ffffff", -18)), 1, ["La Tunisie", "Le Maroc", "Le Pakistan"]],
  ["La Tunisie", svg(60, 40, R(0, 0, 60, 40, "#e70013") + '<circle cx="30" cy="20" r="10" fill="#ffffff"/><circle cx="31" cy="20" r="7" fill="#e70013"/><circle cx="33" cy="20" r="5.6" fill="#ffffff"/>' + star(31.5, 20, 4.2, "#e70013", -18)), 2, ["La Turquie", "L’Algérie", "Le Maroc"]],
];

const ASK = ["À quel pays appartient ce drapeau ?", "Quel pays hisse ce drapeau ?", "De quel pays est ce drapeau ?", "Ce drapeau flotte sur quel pays ?"];
module.exports = F.map(([pays, img, lvl, wrong, fact], i) => ["Drapeaux", ASK[i % ASK.length], pays, wrong, fact || null, { img, lvl, label: pays }]);
