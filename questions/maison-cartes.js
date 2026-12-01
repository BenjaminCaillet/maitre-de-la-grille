// Thème « Cartes » : questions maison sans image, sur la forme et la position des pays. [niveau, question, bonne réponse, 3 mauvaises]
const Q = [
[3,"Quel pays possède l’exclave du Nakhitchevan, séparée du reste par l’Arménie ?","L’Azerbaïdjan",["La Géorgie","La Turquie","L’Iran"]],
[3,"Quel pays d’Afrique est presque entièrement enclavé dans le Sénégal ?","La Gambie",["La Guinée-Bissau","Le Cap-Vert","La Mauritanie"]],
[3,"Quels pays sont entièrement entourés par l’Italie ?","Saint-Marin et le Vatican",["Monaco et Malte","Le Vatican et Monaco","Saint-Marin et Andorre"]],
[3,"Quel petit pays de Bornéo est coupé en deux par la Malaisie ?","Brunei",["Le Timor oriental","Singapour","Les Philippines"]],
[3,"Quelle enclave russe se trouve entre la Pologne et la Lituanie ?","Kaliningrad",["Mourmansk","La Transnistrie","Le Donbass"]],
[3,"Quel pays d’Europe forme un croissant autour de la Bosnie-Herzégovine ?","La Croatie",["La Serbie","La Slovénie","Le Monténégro"]],
[2,"Quel pays d’Asie forme un grand triangle pointé vers le sud, entre deux mers ?","L’Inde",["Le Pakistan","Le Bangladesh","Le Sri Lanka"]],
[3,"Quel pays d’Asie a la forme d’un « S » le long de la mer de Chine ?","Le Viêt Nam",["Le Laos","La Thaïlande","Le Cambodge"]],
];
module.exports = Q.map(([lvl, q, a, w]) => ["Cartes", q, a, w, null, { lvl }]);
