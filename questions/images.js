// Questions en images : la liste (et les crédits) est dans scripts/images.js, les fichiers dans public/img/q/.
// 6e élément : { photo, focus [x %, y %] du détail montré pendant la question, zoom, crédit, niveau }
const LIST = require("../scripts/images");
module.exports = LIST.map(([slug, , cat, q, answer, wrong, lvl, focus, zoom, note]) => {
  const i = note.indexOf("Photo :"), fact = (i < 0 ? note : note.slice(0, i)).trim() || null, credit = i < 0 ? null : note.slice(i).trim();
  return [cat, q, answer, wrong, fact, { photo: "/img/q/" + slug + ".jpg", focus, zoom, credit, lvl, label: answer }];
});
