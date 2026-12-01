// Thème « Célébrités » : questions maison, 4e lot vers 400 (nationalités et villes natales). [niveau, question, bonne réponse, 3 mauvaises]
const Q = [
[2,"De quel pays vient le chanteur Bob Marley ?","La Jamaïque",["Cuba","Haïti","Les Bahamas"]],
[2,"De quel pays vient la chanteuse Céline Dion ?","Le Canada",["La France","La Belgique","La Suisse"]],
[2,"De quel pays vient le groupe U2 ?","L’Irlande",["L’Écosse","L’Angleterre","Le pays de Galles"]],
[3,"De quel pays vient le chanteur Bad Bunny ?","Porto Rico",["Le Mexique","La Colombie","Cuba"]],
[3,"De quel pays vient le chanteur J Balvin ?","La Colombie",["Porto Rico","Le Mexique","Le Venezuela"]],
[3,"De quel pays vient l’acteur Russell Crowe, né à Wellington ?","La Nouvelle-Zélande",["L’Australie","Le Royaume-Uni","Le Canada"]],
[3,"De quel pays vient l’acteur Ryan Reynolds ?","Le Canada",["Les États-Unis","L’Australie","L’Irlande"]],
[3,"De quel pays vient l’acteur Liam Neeson ?","L’Irlande du Nord (Royaume-Uni)",["L’Écosse","Le pays de Galles","Les États-Unis"]],
[3,"De quel pays vient l’actrice Catherine Zeta-Jones ?","Le pays de Galles",["L’Écosse","L’Irlande","L’Espagne"]],
[3,"De quel pays vient l’acteur Anthony Hopkins ?","Le pays de Galles",["L’Écosse","L’Angleterre","L’Irlande"]],
[3,"De quel pays vient l’actrice Charlize Theron ?","L’Afrique du Sud",["L’Australie","Les Pays-Bas","La Namibie"]],
[3,"De quel pays vient l’acteur Jean-Claude Van Damme ?","La Belgique",["La France","Les Pays-Bas","La Suisse"]],
[3,"De quel pays vient l’actrice Gal Gadot ?","Israël",["Le Liban","La Grèce","L’Égypte"]],
[3,"De quel pays vient l’acteur Omar Sharif ?","L’Égypte",["Le Liban","Le Maroc","La Jordanie"]],
[3,"De quel pays vient le réalisateur Peter Jackson ?","La Nouvelle-Zélande",["L’Australie","Le Royaume-Uni","Le Canada"]],
[3,"De quel pays vient la chanteuse Gloria Estefan ?","Cuba",["Porto Rico","Le Mexique","La Colombie"]],
[3,"De quel pays vient le chanteur Youssou N’Dour ?","Le Sénégal",["Le Mali","La Côte d’Ivoire","Le Cameroun"]],
[3,"De quel pays vient la chanteuse Angélique Kidjo ?","Le Bénin",["Le Togo","Le Ghana","Le Nigeria"]],
[3,"De quel pays vient le chanteur Fela Kuti, père de l’afrobeat ?","Le Nigeria",["Le Ghana","Le Cameroun","Le Bénin"]],
[3,"De quel pays vient la chanteuse Miriam Makeba, « Mama Africa » ?","L’Afrique du Sud",["Le Kenya","Le Zimbabwe","La Tanzanie"]],
];
module.exports = Q.map(([lvl, q, a, w]) => ["Célébrités", q, a, w, null, { lvl }]);
