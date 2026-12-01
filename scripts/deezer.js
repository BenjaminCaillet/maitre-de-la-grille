// Trouve sur Deezer l'extrait officiel (30 s) de chaque musique de jeu vidéo / d'animé et écrit questions/extraits.js.
// node scripts/deezer.js            → cherche, affiche ce qui a été trouvé et écrit le fichier
// Seuls les identifiants Deezer sont gardés : le jeu demande un lien d'écoute frais à chaque question (les liens expirent).
const fs = require("fs"), path = require("path");
// [famille, réponse, recherche Deezer, mot qui doit apparaître dans le titre ou l'artiste trouvé, niveau, anecdote]
const L = [
// ---------- jeux vidéo ----------
["jv", "Super Mario Bros.", "Super Mario Bros. Main Theme Koji Kondo", "mario", 1],
["jv", "The Legend of Zelda", "The Legend of Zelda main theme", "zelda", 1],
["jv", "Pokémon Rouge et Bleu", "Pokemon Red Blue Title Screen", "title", 1],
["jv", "Sonic the Hedgehog", "Green Hill Zone Sonic", "green hill", 1],
["jv", "Final Fantasy VII", "One-Winged Angel Final Fantasy VII", "angel", 2],
["jv", "Street Fighter II", "Guile's Theme Street Fighter", "guile", 2],
["jv", "Minecraft", "C418 Sweden", "sweden", 1],
["jv", "Halo", "Halo Theme Mjolnir Mix", "halo", 2],
["jv", "The Elder Scrolls V: Skyrim", "Dragonborn Skyrim Jeremy Soule", "dragonborn", 2],
["jv", "Undertale", "Megalovania Toby Fox", "megalovania", 2],
["jv", "Donkey Kong Country", "Aquatic Ambience Donkey Kong Country", "aquatic", 3],
["jv", "Castlevania", "Vampire Killer Castlevania", "vampire killer", 3],
["jv", "Mega Man 2", "Dr. Wily Stage 1 Mega Man 2", "wily", 3],
["jv", "Chrono Trigger", "Chrono Trigger main theme", "chrono", 3],
["jv", "Portal", "Still Alive Portal Jonathan Coulton", "still alive", 2],
["jv", "Assassin's Creed II", "Ezio's Family Jesper Kyd", "ezio", 2],
["jv", "The Witcher 3", "Geralt of Rivia Witcher 3", "geralt", 2],
["jv", "Doom", "At Doom's Gate", "doom", 3],
["jv", "Mortal Kombat", "Techno Syndrome Mortal Kombat", "mortal kombat", 2],
["jv", "Super Mario 64", "Bob-omb Battlefield Super Mario 64", "bob-omb", 2],
["jv", "Zelda: Ocarina of Time", "Song of Storms Ocarina of Time", "storms", 2],
["jv", "Metal Gear Solid", "Metal Gear Solid Main Theme", "metal gear", 3],
["jv", "Final Fantasy X", "To Zanarkand Final Fantasy X", "zanarkand", 3],
["jv", "Wii Sports", "Wii Sports Theme", "wii sports", 1],
["jv", "La chaîne Boutique Wii", "Wii Shop Channel", "shop", 2],
["jv", "Cuphead", "Floral Fury Cuphead", "floral", 3],
["jv", "Persona 5", "Last Surprise Persona 5", "last surprise", 3],
["jv", "Civilization IV", "Baba Yetu Christopher Tin", "baba yetu", 3],
["jv", "Les Sims", "The Sims Buy Mode", "sims", 2],
["jv", "Crash Bandicoot", "Crash Bandicoot main theme", "crash", 2],
["jv", "Kirby", "Green Greens Kirby", "green greens", 3],
["jv", "F-Zero", "Big Blue F-Zero", "big blue", 3],
["jv", "Super Mario Galaxy", "Gusty Garden Galaxy", "gusty", 3],
["jv", "Super Mario Odyssey", "Jump Up, Super Star! Super Mario Odyssey", "jump up", 2],
["jv", "Mario Kart", "Rainbow Road Mario Kart", "rainbow road", 2],
["jv", "Animal Crossing: New Horizons", "Animal Crossing New Horizons main theme", "animal crossing", 2],
["jv", "Tetris (version Game Boy)", "Tetris Type A Game Boy", "tetris", 1],
["jv", "Sonic Adventure", "Open Your Heart Crush 40", "open your heart", 3],
["jv", "Hollow Knight", "Hollow Knight Christopher Larkin", "hollow knight", 3],
["jv", "Celeste", "Resurrections Celeste Lena Raine", "resurrections", 3],
["jv", "Kingdom Hearts", "Dearly Beloved Kingdom Hearts", "dearly beloved", 2],
["jv", "Dark Souls", "Gwyn Lord of Cinder Dark Souls", "gwyn", 3],
["jv", "Overwatch", "Overwatch main theme", "overwatch", 2],
["jv", "League of Legends", "Legends Never Die League of Legends", "legends never die", 2],
["jv", "Halo 3", "Finish the Fight Halo 3", "finish the fight", 3],
["jv", "Super Smash Bros. Brawl", "Super Smash Bros Brawl Main Theme", "brawl", 2],
["jv", "Zelda: Breath of the Wild", "Breath of the Wild main theme", "breath of the wild", 2],
["jv", "Spyro the Dragon", "Spyro Dark Hollow", "spyro", 3],
["jv", "Rayman", "Rayman Band Land", "rayman", 3],
["jv", "Katamari Damacy", "Katamari on the Rocks", "katamari", 3],
// ---------- animés ----------
["an", "Dragon Ball Z", "Cha-La Head-Cha-La Kageyama", "cha", 1],
["an", "Dragon Ball", "Makafushigi Adventure", "makafushigi", 2],
["an", "One Piece", "We Are! One Piece Kitadani", "we are", 1],
["an", "Naruto Shippuden", "Blue Bird Ikimonogakari", "blue bird", 1],
["an", "L'Attaque des Titans", "Guren no Yumiya Linked Horizon", "guren", 1],
["an", "Death Note", "The World Nightmare Death Note", "world", 2],
["an", "Fullmetal Alchemist: Brotherhood", "Again YUI Fullmetal", "again", 2],
["an", "Neon Genesis Evangelion", "A Cruel Angel's Thesis", "angel", 1],
["an", "Cowboy Bebop", "Tank! Seatbelts", "tank", 2],
["an", "Sailor Moon", "Moonlight Densetsu", "moonlight", 2],
["an", "Demon Slayer", "Gurenge LiSA", "gurenge", 1],
["an", "Jujutsu Kaisen", "Kaikai Kitan Eve", "kaikai", 1],
["an", "My Hero Academia", "The Day Porno Graffitti", "the day", 2],
["an", "Tokyo Ghoul", "Unravel TK from Ling Tosite Sigure", "unravel", 1],
["an", "Sword Art Online", "Crossing Field LiSA", "crossing field", 2],
["an", "Hunter x Hunter (2011)", "Departure! Masatoshi Ono", "departure", 2],
["an", "Bleach", "Asterisk Orange Range", "asterisk", 2],
["an", "One Punch Man", "The Hero!! JAM Project", "hero", 2],
["an", "Le Voyage de Chihiro", "One Summer's Day Joe Hisaishi", "summer", 2],
["an", "Mon voisin Totoro", "Tonari no Totoro Azumi Inoue", "totoro", 1],
["an", "Princesse Mononoké", "Princess Mononoke Joe Hisaishi theme", "mononoke", 2],
["an", "Le Château ambulant", "Merry-Go-Round of Life Joe Hisaishi", "merry", 2],
["an", "Les Chevaliers du Zodiaque", "Pegasus Fantasy", "pegasus", 2],
["an", "Nicky Larson (City Hunter)", "Get Wild TM Network", "get wild", 3],
["an", "Code Geass", "Colors FLOW Code Geass", "colors", 3],
["an", "Steins;Gate", "Hacking to the Gate Kanako Ito", "hacking", 3],
["an", "Your Name", "Zenzenzense RADWIMPS", "zenzen", 2],
["an", "Spy x Family", "Mixed Nuts Official HIGE DANdism", "mixed nuts", 2],
["an", "Chainsaw Man", "Kick Back Kenshi Yonezu", "kick back", 2],
["an", "JoJo's Bizarre Adventure", "Giorno's Theme Il vento d'oro", "vento", 2],
["an", "Haikyu!!", "Imagination SPYAIR", "imagination", 3],
["an", "Fairy Tail", "Fairy Tail Main Theme Yasuharu Takanashi", "fairy tail", 3],
["an", "Black Clover", "Black Rover Vickeblanka", "black rover", 3],
["an", "Oshi no Ko", "Idol YOASOBI", "idol", 2],
["an", "Frieren", "Yuusha YOASOBI", "yuusha", 3],
["an", "Lupin III", "Theme from Lupin III Yuji Ohno", "lupin", 2],
["an", "Détective Conan", "Detective Conan Main Theme", "conan", 2],
["an", "Digimon Adventure", "Butter-Fly Kouji Wada", "butter", 2],
["an", "Card Captor Sakura", "Catch You Catch Me", "catch you", 3],
["an", "Inuyasha", "Change the World V6 Inuyasha", "change the world", 3],
["an", "Ghost in the Shell", "Making of Cyborg Kenji Kawai", "cyborg", 3],
["an", "Akira", "Kaneda Geinoh Yamashirogumi", "kaneda", 3],
["an", "Mob Psycho 100", "99 MOB CHOIR", "99", 3],
["an", "Vinland Saga", "Mukanjyo Survive Said The Prophet", "mukanjyo", 3],
["an", "Dr. Stone", "Good Morning World BURNOUT SYNDROMES", "good morning world", 3],
["an", "Pokémon (la série)", "Pokemon Theme Jason Paige", "pok", 1],
["an", "Naruto", "Haruka Kanata Asian Kung-Fu Generation", "haruka", 2],
["an", "Your Lie in April", "Hikaru Nara Goose house", "hikaru", 3],
["an", "Goldorak", "Goldorak générique", "goldorak", 2],
["an", "Albator", "Albator générique Eric Charden", "albator", 3],
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = [], miss = [];
  for (const [fam, answer, q, must, lvl, fact] of L) {
    let hit = null;
    try {
      const j = await (await fetch("https://api.deezer.com/search?limit=10&q=" + encodeURIComponent(q))).json();
      hit = (j.data || []).find(t => t.readable && t.preview && (t.title + " " + t.artist.name + " " + t.album.title).toLowerCase().includes(must));
    } catch (e) { }
    if (hit) { out.push([fam, answer, hit.id, lvl, fact || null]); console.log("ok  ", answer.padEnd(34), "→", hit.title, "—", hit.artist.name); }
    else { miss.push(answer); console.log("RATÉ", answer); }
    await sleep(150);
  }
  const file = "// Extraits officiels de 30 s fournis par Deezer (généré par scripts/deezer.js). [famille, réponse, id Deezer, niveau, anecdote]\nmodule.exports = [\n" + out.map(x => JSON.stringify(x)).join(",\n") + "\n];\n";
  fs.writeFileSync(path.join(__dirname, "..", "questions", "extraits-data.js"), file);
  console.log(out.length, "trouvés,", miss.length, "ratés :", miss.join(", "));
})();
