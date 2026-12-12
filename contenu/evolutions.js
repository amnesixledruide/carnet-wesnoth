/* Avis rédigés (jugement, pas calcul). Clé : unité ; quand : dans quel cas prendre chaque évolution. */
(typeof window!=='undefined'?window:globalThis).AVIS={
'Drake Burner':{resume:'Puissance de feu pure ou chef de guerre.',quand:{
 'Fire Drake':'Tu as déjà un meneur, ou tu affrontes des ennemis sensibles au feu (morts-vivants, woses).',
 'Drake Flare':'Tu engages plusieurs dracans de niveau 1 : son commandement renforce tous ceux qui l’entourent.'},piege:'Le Dracan flamboyant ne sert à rien s’il combat seul : place-le au centre, pas en pointe.'},
'Drake Clasher':{resume:'Polyvalence des armes ou mur contre la cavalerie.',quand:{
 'Drake Thrasher':'Ennemis variés : il gagne une arme contondante, précieuse contre les squelettes.',
 'Drake Arbiter':'Ennemis qui viennent à toi, surtout montés : initiative et gros coups perforants en défense.'},piege:'Ni l’un ni l’autre ne vole. Ne compte pas sur eux pour suivre le reste de l’armée dracane.'},
'Dune Herbalist':{resume:'Meilleur soigneur ou combattant autonome.',quand:{
 'Dune Apothecary':'Presque toujours en campagne : soins +8, puis guérison du poison au niveau 3.',
 'Dune Alchemist':'Tu as déjà deux soigneurs et tu veux un harceleur qui empoisonne et se régénère.'},piege:'L’Alchimiste perd la capacité de soigner les autres et s’arrête au niveau 2.'},
'Dune Rider':{resume:'Vitesse, tir ou blindage.',quand:{
 'Dune Raider':'Raids nocturnes et prise de villages : 9 PM et arme de feu.',
 'Dune Horse Archer':'Harcèlement à distance d’ennemis sans tir.',
 'Dune Sunderer':'Il te faut un choc lourd de jour, et le terrain est dégagé.'},piege:'L’alignement dépend de la branche : chaotique pour le Pillard, liminal pour la Flèche, loyal pour le Cuirassier. Choisis selon l’heure à laquelle ton armée attaque.'},
'Dune Skirmisher':{resume:'Ralentir ou détourner l’attention.',quand:{
 'Dune Strider':'Contre de gros ennemis isolés : le ralentissement divise leurs dégâts par deux.',
 'Dune Falconer':'Tu encercles souvent : la diversion gêne la cible quand un allié est en face.'},piege:'Unités fragiles : elles se glissent derrière les lignes, elles ne les tiennent pas.'},
'Dune Soldier':{resume:'Dégâts, commandement ou défense.',quand:{
 'Dune Swordsman':'Cibles bien abritées : une de ses attaques touche à 60 % minimum.',
 'Dune Captain':'Aucun meneur dans l’armée et beaucoup de niveaux 1 à renforcer.',
 'Dune Spearguard':'Tu tiens une ligne, surtout contre la cavalerie ; son arme contondante aide contre les squelettes.'},piege:'Les trois craignent les armes contondantes.'},
'Dwarvish Fighter':{resume:'Tenir la ligne ou frapper juste. Ce choix n’existe que dans certaines campagnes.',quand:{
 'Dwarvish Steelclad':'Il doit encaisser longtemps en première ligne : 57 PV contre 40, et deux armes, hache et marteau. Plus de dégâts contre une cible défendue à 40 % ou moins.',
 'Dwarvish Runesmith':'Ennemis bien abrités (forêt, château, montagne) : 70 % de chance de toucher partout. Dès 50 % de défense, il fait plus de dégâts que le Cuirassier.'},piege:'Le Forgerune résiste mieux, mais il a 17 PV de moins et une seule arme, contondante. Prends-en un ou deux derrière des Cuirassiers, pas une ligne entière.'},
'Elvish Archer':{resume:'Souplesse en forêt ou tir d’élite.',quand:{
 'Elvish Ranger':'Cartes boisées : l’embuscade permet d’attendre l’ennemi sans être vu. Plus robuste.',
 'Elvish Marksman':'Cibles en château, montagne ou forêt : 60 % de chance de toucher au minimum en attaque.'},piege:'Le tir d’élite ne joue qu’en attaque. Laissé au contact, le Tireur d’élite s’effondre.'},
'Elvish Fighter':{resume:'Renforcer les autres ou frapper soi-même.',quand:{
 'Elvish Captain':'Ton premier à monter, si personne ne commande déjà : +25 % pour les niveaux 1 voisins.',
 'Elvish Hero':'Tu as déjà un meneur, ou ton armée compte surtout des niveaux 2 et plus.'},piege:'Deux Capitaines côte à côte ne cumulent pas leurs bonus.'},
'Elvish Shaman':{resume:'Soigner ou détruire.',quand:{
 'Elvish Druid':'Ta première chamane : soins +8 et guérison du poison changent une campagne.',
 'Elvish Sorceress':'La suivante : attaque magique arcanique, excellente contre les morts-vivants.'},piege:'Les deux restent fragiles. Protège-les des deux côtés.'},
'Goblin Spearman':{resume:'Ligne bon marché ou petit meneur.',quand:{
 'Goblin Impaler':'Contre la cavalerie : initiative et arme perforante.',
 'Goblin Rouser':'Ton armée contient beaucoup de niveaux 0, les seuls qu’il peut renforcer.'},piege:'Donner de l’XP à un gobelin en prive un Grognard orc, bien plus rentable.'},
'Wolf Rider':{resume:'Corps à corps ou gêneur.',quand:{
 'Goblin Knight':'Tu vises le Monteur de loup noir : 10 PM et poison au niveau 3.',
 'Goblin Pillager':'Besoin immédiat de ralentir ou de brûler des ennemis.'},piege:'Le Pillard gobelin s’arrête au niveau 2.'},
'Knight':{resume:'Polyvalence sacrée ou force brute.',quand:{
 'Paladin':'Ennemis morts-vivants, ou besoin d’un soin d’appoint mobile.',
 'Grand Knight':'Ennemis vivants et bien armés : plus de PV et de dégâts tranchants.'},piege:'Les deux craignent toujours les armes perforantes : piquiers et archers restent dangereux.'},
'Horseman':{resume:'Unité durable ou arme de choc.',quand:{
 'Knight':'Presque toujours en campagne : une épée pour les combats ordinaires et un niveau 3 derrière.',
 'Lancer':'Tu as besoin d’un exécuteur de mages et d’archers, et tu acceptes de le perdre.'},piege:'Le Lancier ne possède que la charge : chaque attaque double aussi les dégâts qu’il reçoit. Il s’arrête au niveau 2.'},
'Spearman':{resume:'Le choix le plus ouvert du jeu : il dépend de l’ennemi.',quand:{
 'Swordsman':'Contre orcs et elfes au corps à corps : résistances tranchante et contondante, arme tranchante.',
 'Pikeman':'Contre cavalerie, dracans et archers : 40 % de résistance perforante et initiative.',
 'Javelineer':'Il te manque du tir et tu veux garder une unité solide. S’arrête au niveau 2.'},piege:'Contre des squelettes, évite le Piquier et le Javeliniste : le perforant ne leur fait presque rien.'},
'Mage':{resume:'Le soigneur d’abord, la puissance ensuite.',quand:{
 'White Mage':'Ton premier mage, sauf exception : soins +8, guérison et arme arcanique contre les morts-vivants.',
 'Red Mage':'Tu as déjà assez de soigneurs : dégâts de feu élevés, neutre, donc utile la nuit.'},piege:'Faire monter un mage coûte de l’attention : 24 PV au départ. Donne-lui des coups fatals, pas des duels.'},
'Red Mage':{resume:'Puissance ou mobilité.',quand:{
 'Arch Mage':'Tu veux les plus gros dégâts, et un niveau 4 à terme.',
 'Silver Mage':'Grande carte avec de nombreux villages à toi : il s’y téléporte pour défendre ou surprendre.'},piege:'Sans villages contrôlés, la téléportation du Mage d’argent ne sert à rien.'},
'Ruffian':{resume:'Cogner ou courir.',quand:{
 'Thug':'Tu as besoin de dégâts contondants en ligne, la nuit.',
 'Footpad':'Tu as besoin d’un éclaireur qui esquive bien et tire un peu.'},piege:'La Petite frappe a des résistances négatives : sa survie dépend entièrement du terrain.'},
'Peasant':{resume:'Corps à corps ou tir.',quand:{
 'Spearman':'Il te manque une première ligne ; ses trois évolutions futures offrent plus de choix.',
 'Bowman':'Ta ligne tient, mais rien ne tire derrière.'},piege:'Un Paysan meurt vite : ne lui donne qu’un coup fatal sûr.'},
'Woodsman':{resume:'Soldat de jour ou chasseur de nuit.',quand:{
 'Bowman':'Ton armée est loyale et attaque de jour.',
 'Poacher':'Tu combats la nuit, en forêt ou en marais.'},piege:'Vérifie l’alignement du reste de l’armée : un soldat à contretemps perd 25 % de ses dégâts.'},
'Trapper':{resume:'Précision ou équilibre.',quand:{
 'Huntsman':'Cibles bien abritées : tir d’élite à 60 % minimum en attaque.',
 'Ranger':'Tu veux une unité plus mobile, capable aussi de se battre au contact.'},piege:'Les deux sont chaotiques : évite les engagements en plein jour.'},
'Merman Citizen':{resume:'Trois façons de tenir l’eau.',quand:{
 'Merman Brawler':'Ennemis sensibles au contondant ; son étourdissement annule une zone de contrôle.',
 'Merman Fighter':'Le choix solide : il mène au Triton ou à l’Hoplite.',
 'Merman Hunter':'Tu veux tirer depuis l’eau sur des unités engagées sur la rive.'},piege:'Le Bagarreur ondin n’évolue plus.'},
'Merman Hunter':{resume:'Dégâts ou contrôle.',quand:{
 'Merman Spearman':'Tu manques de dégâts à distance sur une carte d’eau.',
 'Merman Netcaster':'Un gros ennemi à neutraliser : le filet le ralentit et permet aux autres de frapper sans crainte.'},piege:'Attaque d’abord avec le Lanceur de filet, puis avec les autres. L’inverse gâche le ralentissement.'},
'Mermaid Initiate':{resume:'Soigner ou frapper depuis l’eau.',quand:{
 'Mermaid Priestess':'Aucun autre soigneur ne peut suivre ton groupe aquatique, ou l’ennemi est mort-vivant.',
 'Mermaid Enchantress':'Le soin est assuré : ses coups magiques sont puissants.'},piege:'Une seule prêtresse suffit souvent à tout un groupe d’ondins.'},
'Merman Warrior':{resume:'Attaquer ou tenir.',quand:{
 'Merman Triton':'Tu dois percer : deux armes et de gros dégâts.',
 'Merman Hoplite':'Tu dois bloquer un passage : résistances doublées en défense.'},piege:'L’Hoplite est plus lent et frappe peu : il a besoin de partenaires qui tuent.'},
'Fire Ant':{resume:'Robustesse ou barrage de feu.',quand:{
 'Firebane Ant':'Tu veux une unité de contact plus rapide.',
 'Firebomb Ant':'Tu veux de nombreuses frappes à distance.'},piege:'Les frappes en essaim diminuent avec les PV : garde la Bombe-de-feu en bonne santé.'},
'Naga Dirkfang':{resume:'Gros coups ou coups nombreux.',quand:{
 'Naga Ophidian':'Contre cavalerie et dracans : tir perforant.',
 'Naga Ringcaster':'Contre elfes et cibles peu blindées : tranchant, avec plus de frappes, donc plus régulier.'},piege:'Les nagas brillent dans l’eau et le marais ; ailleurs, ils restent fragiles.'},
'Saurian Augur':{resume:'Dégâts ou soins.',quand:{
 'Saurian Oracle':'Tu as déjà un vrai soigneur : il garde ses soins +4 et frappe plus fort.',
 'Saurian Soothsayer':'C’est ton seul soigneur : soins +8, guérison et 7 PM.'},piege:'Moins de 30 PV au niveau 2 : jamais en première ligne, dans aucun des deux cas.'},
'Troll Whelp':{resume:'Cogner ou lancer.',quand:{
 'Troll':'Le choix normal : ligne solide qui se régénère, avec un niveau 3 derrière.',
 'Troll Rocklobber':'Tu manques de tir : une seule grosse pierre par tour, utile pour achever.'},piege:'Le Lanceur de pierres s’arrête au niveau 2 et sa frappe unique est très aléatoire.'},
'Dark Sorcerer':{resume:'Combattre soi-même ou lever des cadavres.',quand:{
 'Lich':'Il combattra lui-même : drain, froid à 60 % de résistance, 6 PM.',
 'Necromancer':'Il frappera depuis l’arrière et créera des cadavres ambulants en achevant au corps à corps.'},piege:'La Liche craint le feu et l’arcane. Le Nécromancien n’a presque aucune résistance.'},
'Skeleton':{resume:'Durer ou tuer.',quand:{
 'Revenant':'Presque toujours : plus de PV et un niveau 3 redoutable, le Draug.',
 'Deathblade':'Tu veux vite un tueur rapide de cibles fragiles.'},piege:'La Mortelame s’arrête au niveau 2. Les deux s’écroulent face au feu, à l’arcane et au contondant.'},
'Revenant':{resume:'Frapper ou commander. Ce choix n’existe que dans certaines campagnes.',quand:{
 'Draug':'Tu veux le meilleur combattant : un peu plus de PV et de dégâts.',
 'Death Knight':'Plusieurs unités de niveau 1 ou 2 l’entourent : son commandement les renforce, et il gagne une arme à distance.'},piege:'Le Chevalier de la mort perd son intérêt s’il se bat seul. Deux commandants côte à côte ne se cumulent pas.'},
'Ghost':{resume:'Tenir par le drain ou assassiner.',quand:{
 'Wraith':'Il doit tenir seul un passage contre des armes ordinaires, en se soignant par le drain.',
 'Shadow':'Tu prépares des assassinats nocturnes, avec un allié de l’autre côté de la cible.'},piege:'Très peu de PV : une attaque magique arcanique ou de feu suffit à les mettre en danger.'}
};
