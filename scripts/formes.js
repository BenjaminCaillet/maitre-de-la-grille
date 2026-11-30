// Produit questions/formes.js : la silhouette de chaque pays, dessinée en SVG à partir des cartes Natural Earth
// (domaine public, paquet npm world-atlas). À relancer seulement si on change la liste des pays.
//   node scripts/formes.js
const fs = require("fs"), path = require("path");
const topo = require("world-atlas/countries-50m.json"), { feature } = require("topojson-client");
const ALL = feature(topo, topo.objects.countries).features;

// [nom affiché, nom dans les données, niveau, 3 mauvaises réponses (formes ou voisins qui prêtent à confusion)]
const LIST = [
  ["L’Italie", "Italy", 1, ["La Grèce", "La Croatie", "Le Portugal"]],
  ["Le Chili", "Chile", 1, ["L’Argentine", "Le Pérou", "La Norvège"]],
  ["Le Japon", "Japan", 1, ["Les Philippines", "La Nouvelle-Zélande", "La Corée du Sud"]],
  ["L’Australie", "Australia", 1, ["La Nouvelle-Zélande", "L’Indonésie", "L’Afrique du Sud"]],
  ["Le Brésil", "Brazil", 2, ["L’Argentine", "La Colombie", "Le Pérou"]],
  ["Les États-Unis", "United States of America", 1, ["Le Canada", "Le Mexique", "L’Australie"]],
  ["La France", "France", 1, ["L’Espagne", "L’Allemagne", "La Pologne"]],
  ["L’Espagne", "Spain", 1, ["Le Portugal", "La France", "La Turquie"]],
  ["Le Royaume-Uni", "United Kingdom", 1, ["L’Irlande", "L’Islande", "Le Japon"]],
  ["L’Irlande", "Ireland", 2, ["L’Islande", "Le Royaume-Uni", "Le Sri Lanka"]],
  ["L’Islande", "Iceland", 2, ["L’Irlande", "La Norvège", "La Nouvelle-Zélande"]],
  ["La Norvège", "Norway", 2, ["La Suède", "La Finlande", "Le Chili"]],
  ["La Suède", "Sweden", 2, ["La Norvège", "La Finlande", "L’Italie"]],
  ["La Finlande", "Finland", 2, ["La Suède", "La Norvège", "L’Estonie"]],
  ["La Grèce", "Greece", 2, ["L’Italie", "La Croatie", "La Turquie"]],
  ["La Turquie", "Turkey", 2, ["L’Iran", "La Grèce", "L’Espagne"]],
  ["L’Égypte", "Egypt", 2, ["La Libye", "Le Soudan", "L’Arabie saoudite"]],
  ["Madagascar", "Madagascar", 1, ["Le Sri Lanka", "Cuba", "Le Japon"]],
  ["La Nouvelle-Zélande", "New Zealand", 1, ["Le Japon", "Le Royaume-Uni", "L’Islande"]],
  ["Le Mexique", "Mexico", 2, ["Les États-Unis", "La Colombie", "Cuba"]],
  ["L’Argentine", "Argentina", 2, ["Le Chili", "Le Brésil", "Le Pérou"]],
  ["Le Pérou", "Peru", 3, ["La Bolivie", "La Colombie", "L’Équateur"]],
  ["La Colombie", "Colombia", 3, ["Le Venezuela", "Le Pérou", "L’Équateur"]],
  ["L’Afrique du Sud", "South Africa", 2, ["La Namibie", "Le Botswana", "L’Australie"]],
  ["Le Nigeria", "Nigeria", 3, ["Le Ghana", "Le Cameroun", "Le Niger"]],
  ["L’Arabie saoudite", "Saudi Arabia", 2, ["L’Iran", "L’Égypte", "Le Yémen"]],
  ["L’Iran", "Iran", 3, ["La Turquie", "L’Afghanistan", "L’Arabie saoudite"]],
  ["La Chine", "China", 2, ["La Mongolie", "Le Kazakhstan", "L’Inde"]],
  ["La Mongolie", "Mongolia", 3, ["Le Kazakhstan", "La Chine", "La Turquie"]],
  ["Le Viêt Nam", "Vietnam", 2, ["La Thaïlande", "Le Chili", "Le Laos"]],
  ["L’Indonésie", "Indonesia", 2, ["Les Philippines", "La Malaisie", "Le Japon"]],
  ["Les Philippines", "Philippines", 2, ["L’Indonésie", "Le Japon", "La Nouvelle-Zélande"]],
  ["La Corée du Sud", "South Korea", 3, ["La Corée du Nord", "Le Japon", "Taïwan"]],
  ["Cuba", "Cuba", 2, ["La Jamaïque", "Haïti", "Le Sri Lanka"]],
  ["Le Sri Lanka", "Sri Lanka", 2, ["Madagascar", "Taïwan", "Cuba"]],
  ["Le Portugal", "Portugal", 2, ["L’Espagne", "Le Chili", "L’Irlande"]],
  ["L’Allemagne", "Germany", 2, ["La Pologne", "La France", "L’Autriche"]],
  ["La Pologne", "Poland", 3, ["L’Allemagne", "La Biélorussie", "La Tchéquie"]],
  ["La Suisse", "Switzerland", 1, ["L’Autriche", "La Belgique", "La Tchéquie"]],
  ["L’Autriche", "Austria", 3, ["La Suisse", "La Tchéquie", "La Hongrie"]],
  ["La Croatie", "Croatia", 3, ["La Slovénie", "La Bosnie-Herzégovine", "La Hongrie"]],
  ["La Thaïlande", "Thailand", 3, ["Le Viêt Nam", "La Malaisie", "Le Laos"]],
  ["Le Canada", "Canada", 1, ["Les États-Unis", "La Norvège", "La Finlande"]],
  ["Le Kazakhstan", "Kazakhstan", 3, ["La Mongolie", "L’Ouzbékistan", "L’Iran"]],
  ["Le Panama", "Panama", 3, ["Le Costa Rica", "Cuba", "Le Nicaragua"]],
];

const area = ring => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]); return Math.abs(a / 2); };
const bbox = pts => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
// territoires à écarter pour garder une silhouette reconnaissable (Alaska et Hawaï, Svalbard)
const CLIP = { "United States of America": ([x, y]) => x > -130 && y < 50, "Norway": ([, y]) => y < 72 };
function shape(f) {
  let polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const clip = CLIP[f.properties.name]; if (clip) polys = polys.filter(p => { const b = bbox(p[0]); return clip([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); });
  const P = polys.map(p => ({ p, a: area(p[0]), b: bbox(p[0]) })).sort((a, b) => b.a - a.a);
  const main = P[0], mb = main.b, cx = (mb[0] + mb[2]) / 2, cy = (mb[1] + mb[3]) / 2, diag = Math.hypot(mb[2] - mb[0], mb[3] - mb[1]);
  // on garde le territoire principal et les îles proches (pas les territoires d'outre-mer lointains)
  const keep = P.filter(x => x.a > main.a * 0.004 && Math.hypot((x.b[0] + x.b[2]) / 2 - cx, (x.b[1] + x.b[3]) / 2 - cy) < Math.max(diag * 1.2, 6));
  const pts = keep.flatMap(x => x.p[0]), [x0, y0, x1, y1] = bbox(pts), k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
  const W = (x1 - x0) * k, H = y1 - y0, S = 180 / Math.max(W, H), ox = 100 - (W * S) / 2, oy = 100 - (H * S) / 2;
  const pr = ([x, y]) => [((x - x0) * k * S + ox).toFixed(1), ((y1 - y) * S + oy).toFixed(1)];
  let d = "";
  for (const x of keep) for (const ring of x.p) {
    // simplification : on saute les points à moins de 1,3 unité du précédent (invisible à l'écran, fichier 5 à 10 fois plus léger)
    let seg = "", lx = 1e9, ly = 1e9, n = 0;
    for (const pt of ring) { const [a, b] = pr(pt).map(Number); if (Math.hypot(a - lx, b - ly) < 1.3) continue; seg += (seg ? "L" : "M") + a.toFixed(0) + "," + b.toFixed(0); lx = a; ly = b; n++; }
    if (n >= 3) d += seg + "Z";
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><rect width="200" height="200" fill="#14302c"/><path d="${d}" fill="#f2e3c6" stroke="#e7a72a" stroke-width="1.2" stroke-linejoin="round" fill-rule="evenodd"/></svg>`;
}
const ASK = ["Quel pays a cette forme ?", "À quel pays appartient cette silhouette ?", "Quel pays reconnaît-on à ce contour ?"];
const out = LIST.map(([fr, en, lvl, wrong], i) => {
  const f = ALL.find(x => x.properties.name === en); if (!f) throw new Error("introuvable : " + en);
  return ["Cartes", ASK[i % ASK.length], fr, wrong, null, { img: shape(f), lvl, label: fr }];
});
fs.writeFileSync(path.join(__dirname, "..", "questions", "formes.js"),
  "// Généré par scripts/formes.js (cartes Natural Earth, domaine public). Ne pas modifier à la main.\nmodule.exports = " + JSON.stringify(out) + ";\n");
console.log(out.length + " formes de pays, " + Math.round(fs.statSync(path.join(__dirname, "..", "questions", "formes.js")).size / 1024) + " Ko");
