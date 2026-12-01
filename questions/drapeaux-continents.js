// Drapeaux, question « continent » : réutilise les drapeaux dessinés, seulement pour les pays peu connus (sinon trop facile).
// Un même drapeau ne sort jamais deux fois dans une émission (server.js, TWINS par image).
const EU = "Europe", AF = "Afrique", AS = "Asie", AN = "Amérique du Nord", AM = "Amérique du Sud", OC = "Océanie";
const K = {
  "La Côte d’Ivoire": AF, "Le Mali": AF, "La Guinée": AF, "La Lituanie": EU, "L’Estonie": EU, "La Bolivie": AM, "Le Gabon": AF,
  "La Sierra Leone": AF, "Le Yémen": AS, "Le Bangladesh": AS, "Les Palaos": OC, "La Lettonie": EU, "Le Bénin": AF, "Le Laos": AS, "La Somalie": AF,
  "Le Niger": AF, "Le Costa Rica": AN, "Le Botswana": AF, "La Gambie": AF, "Le Soudan": AF, "Le Koweït": AS, "Le Congo": AF, "Les Seychelles": AF,
  "Le Guyana": AM, "Bahreïn": AS, "Les Maldives": AS, "La Birmanie": AS, "Le Togo": AF, "Le Liberia": AF, "Le Honduras": AN,
  "La Namibie": AF, "Le Rwanda": AF, "Djibouti": AF, "Maurice": AF, "Le Burkina Faso": AF, "La Guinée-Bissau": AF, "Le Tchad": AF,
  "L’Ouzbékistan": AS, "Le Timor oriental": AS, "La Macédoine du Nord": EU, "La Bosnie-Herzégovine": EU, "Sainte-Lucie": AN,
  "Le Suriname": AM, "La Mauritanie": AF, "La Centrafrique": AF, "Le Burundi": AF, "Le Soudan du Sud": AF, "Le Cap-Vert": AF, "Les Comores": AF,
  "Sao Tomé-et-Principe": AF, "Le Malawi": AF, "La Micronésie": OC, "Nauru": OC, "Les Samoa": OC, "Les Tonga": OC, "Saint-Vincent-et-les-Grenadines": AN,
  "Les îles Marshall": OC, "Le Qatar": AS, "La Jordanie": AS, "La Tanzanie": AF, "Les Bahamas": AN, "Le Ghana": AF, "Le Sénégal": AF, "Le Cameroun": AF,
  "Le Luxembourg": EU, "La Bulgarie": EU, "La Hongrie": EU, "La Serbie": EU, "Le Panama": AN, "La République dominicaine": AN, "Haïti": AN, "Monaco": EU,
};
// mauvaises réponses : les continents qu’on confond le plus souvent avec le bon
const WRONG = { [EU]: [AS, AF, AN], [AF]: [AS, AM, OC], [AS]: [AF, EU, OC], [AN]: [AM, AF, OC], [AM]: [AN, AF, AS], [OC]: [AS, AN, AF] };
const FLAGS = require("./drapeaux").concat(require("./drapeaux2"));
module.exports = FLAGS.filter(q => K[q[5].label]).map(q => ["Drapeaux", "Sur quel continent se trouve le pays de ce drapeau ?", K[q[5].label], WRONG[K[q[5].label]], null, { img: q[5].img, lvl: 3, label: q[5].label }]);
