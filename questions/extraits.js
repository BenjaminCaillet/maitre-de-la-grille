// Blind test « Jeux vidéo », « Animé » et extraits classiques du thème « Blind test » : extraits officiels de 30 s fournis par Deezer (voir scripts/deezer.js).
// Le jeu ne stocke aucun son : il demande à Deezer un lien d'écoute frais au moment de la question (/api/extrait/:id).
const DATA = require("./extraits-data");
const CAT = { jv: "Blind test Jeux vidéo", an: "Blind test Animé", cl: "Blind test" }; // cl : enregistrements de musique classique
const ASK = { jv: "De quel jeu vient cette musique ?", an: "De quel animé vient cette musique ?", cl: "Quel est ce morceau ?" };
// une même série ne doit jamais fournir à la fois la bonne et une mauvaise réponse (« Zelda » contre « Zelda (Gerudo Valley) »)
const SERIES = ["mario", "zelda", "pokémon", "sonic", "final fantasy", "kingdom hearts", "halo", "minecraft", "kirby", "donkey kong", "street fighter", "elder scrolls", "skyrim",
  "animal crossing", "metroid", "smash bros", "splatoon", "persona", "undertale", "celeste", "hollow knight", "stardew", "chrono", "league of legends", "arcane", "overwatch", "mass effect",
  "bioshock", "red dead", "grand theft auto", "the witcher", "portal", "cuphead", "spyro", "crash", "tetris", "assassin", "metal gear", "fallout", "diablo", "starcraft", "warcraft",
  "naruto", "boruto", "one piece", "dragon ball", "bleach", "attaque des titans", "demon slayer", "jujutsu", "my hero", "hunter x hunter", "fullmetal", "death note", "sword art", "jojo",
  "haikyu", "evangelion", "cowboy bebop", "your name", "chihiro", "totoro", "mononoké", "château", "lupin", "spy x family", "mob psycho", "black clover", "kaguya", "toradora", "steins",
  "code geass", "assassination classroom", "fairy tail", "dr. stone", "blue lock", "tokyo", "sailor moon", "chevaliers du zodiaque", "saint seiya", "goldorak", "akira", "your lie in april",
  "one punch", "chainsaw", "oshi no ko", "frieren", "nicky larson", "city hunter", "détective conan", "detective conan", "yu-gi-oh", "digimon", "card captor", "inuyasha", "hamtaro",
  // lot 4 (vers 400 extraits par blind test)
  "castlevania", "mega man", "doom", "wii", "civilization", "sims", "dark souls", "the last of us", "god of war", "uncharted", "star fox", "silent hill", "resident evil",
  "plants vs", "clash", "xenoblade", "dragon quest", "nier", "call of duty", "battlefield", "half-life", "cyberpunk", "hades", "deltarune", "elden ring", "life is strange",
  "clair obscur", "rayman", "fire emblem", "earthbound", "mother 3", "gundam", "olive et tom", "captain tsubasa", "cat's eye", "ghost in the shell", "vinland", "haruhi",
  "darling in the franxx", "re:zero", "fire force", "promised neverland", "kiki", "suzume", "enfants du temps", "kuroko", "yuri!!!", "gurren", "kill la kill", "angel beats",
  "clannad", "violet evergarden", "porco rosso", "overlord", "noragami", "erased", "akame", "kenshin", "initial d", "berserk", "slam dunk", "fate/",
  // classique : œuvres dont plusieurs extraits existent
  "casse-noisette", "quatre saisons", "carmen", "les planètes", "lac des cygnes", "carnaval des animaux",
  "peer gynt", "don giovanni", "noces de figaro", "requiem (mozart)", "madame butterfly", "tableaux d’une exposition", "samson et dalila", "faust", "roméo et juliette"];
// noms différents d'une même série (titre japonais et titre français…)
const SAME = { "saint seiya": "chevaliers du zodiaque", "city hunter": "nicky larson", "detective conan": "détective conan", "skyrim": "elder scrolls", "mother 3": "earthbound", "captain tsubasa": "olive et tom" };
const series = t => { const l = t.toLowerCase(), k = SERIES.find(s => l.includes(s)) || l; return SAME[k] || k; };
const short = t => t.replace(/\s*\([^)]*\)\s*$/, ""); // seulement le nom du jeu ou de l'animé, sans le détail entre parenthèses
const FAM = {};
for (const [fam, answer] of DATA) (FAM[fam] = FAM[fam] || []).push(answer);
module.exports = DATA.map(([fam, answer, id, lvl, fact], i) => {
  const mine = series(answer), pool = FAM[fam].filter(x => x !== answer && series(x) !== mine), wrong = [];
  for (let k = 0; wrong.length < 3; k++) { const w = pool[(i * 7 + k * 11) % pool.length]; if (!wrong.some(x => short(x) === short(w) || series(x) === series(w))) wrong.push(w); }
  return [CAT[fam], ASK[fam], short(answer), wrong.map(short), fact || null, { audio: id, lvl, credit: "Extrait musical de 30 s : Deezer" }];
});
