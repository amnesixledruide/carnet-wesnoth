/* Glossaire : [français, anglais, sens, lien facultatif]. Le français est celui affiché par le jeu.
   jargon:true = mot de joueurs, absent du jeu. Capacités, traits, terrains et unités viennent directement des données. */
(function(r){
const W=r.WESNOTH,K=W.constantes,L=i=>'#/apprendre/'+i;
r.GLOSSAIRE=[
{titre:'Règles et unités',mots:[
 ['Alignement','Alignment','Loyal, neutre, chaotique ou liminal : dit à quelle heure l’unité frappe plus fort.',L('jour-nuit')],
 ['Avancement','Advancement','Montée de niveau. L’unité évolue et récupère tous ses PV.','#/evolution'],
 ['Capacités','Abilities','Pouvoirs permanents d’une unité, comme les soins ou le commandement.'],
 ['Chef','Leader','Unité qui recrute depuis un donjon. Sa mort fait souvent perdre le scénario.'],
 ['Défense','Defense','Chance d’éviter un coup, selon la case occupée.',L('terrain-defense')],
 ['Niveau','Level','Puissance de l’unité. Fixe aussi son entretien et l’XP qu’elle rapporte.'],
 ['PV','HP','Points de vie (hitpoints).'],
 ['PM','MP','Points de mouvement (movement points).'],
 ['XP','XP','Points d’expérience.',L('repartir-xp')],
 ['Résistances','Resistances','Part des dégâts retirée selon leur type. Négative, c’est une faiblesse.',L('degats-resistances')],
 ['Spécificités des attaques','Weapon Specials','Pouvoirs liés à une arme, comme la magie ou le poison.'],
 ['Traits','Traits','Petits bonus ou malus, en général tirés au hasard au recrutement.',L('traits')],
 ['Zone de contrôle','Zone of control (ZoC)','Les six cases autour d’une unité, où l’ennemi doit s’arrêter.',L('zones-controle')]]},
{titre:'Combat',mots:[
 ['Corps à corps','Melee','Attaque de contact. L’ennemi riposte avec une arme de contact.',L('choix-arme')],
 ['À distance','Ranged','Tir ou magie, toujours depuis une case voisine. L’ennemi riposte avec une arme à distance.',L('choix-arme')],
 ['Calcul des dégâts','Damage Calculations','Fenêtre du jeu qui détaille les chances avant une attaque.','#/combat'],
 ['Empoisonné','Poisoned',`Perd ${K.poison_amount} PV par tour, sans descendre sous 1 PV.`,L('soigneurs')],
 ['Ralenti','Slowed','Dégâts et déplacement réduits de moitié.',L('ordre-attaques')],
 ['Pétrifié','Petrified','Changé en pierre : ne bouge plus, n’attaque plus et ne peut plus être attaqué.']]},
{titre:'Or et campagne',mots:[
 ['Bonus de fin anticipée','Early finish bonus','Or gagné en terminant avant le dernier tour.',L('objectifs-temps')],
 ['Entretien','Upkeep','Or payé à chaque tour selon le niveau des unités.',L('or-villages')],
 ['Or conservé','Retained gold','Part de ton or qui passe au scénario suivant.',L('objectifs-temps')],
 ['Rappeler','Recall',`Faire revenir un vétéran d’un scénario précédent, pour ${K.recall_cost} or en général.`,L('recruter-rappeler')],
 ['Recruter','Recruit','Acheter une unité neuve depuis le donjon.',L('recruter-rappeler')],
 ['Revenu','Income','Or reçu à chaque tour, entretien déduit.','#/calculs']]},
{titre:'Carte et menus',mots:[
 ['Afficher les déplacements ennemis','Show Enemy Moves','Colore toutes les cases que l’ennemi peut atteindre (Ctrl+V).'],
 ['Meilleurs déplacements ennemis','Best Possible Enemy Moves','Même vue, comme si tes unités n’étaient pas là (Ctrl+B).'],
 ['Brouillard de guerre','Fog of war','Cache les unités ennemies hors de vue, mais pas le terrain.'],
 ['Voile','Shroud','Cache aussi le terrain, jusqu’à ce que tu l’explores.'],
 ['Différer les mises à jour du voile','Delay Shroud Updates','Garde la possibilité d’annuler un déplacement qui découvre la carte.'],
 ['Description de l’unité','Unit Description','Fiche complète en jeu, avec la défense par terrain.','#/unites'],
 ['Donjon','Keep','Case où le chef doit se tenir pour recruter.'],
 ['Château','Castle','Cases autour du donjon, où arrivent les recrues.'],
 ['Village','Village','Rapporte de l’or, paie de l’entretien et soigne 8 PV.',L('or-villages')],
 ['Objectifs','Objectives','Conditions de victoire et de défaite du scénario.',L('objectifs-temps')]]},
{titre:'Mots de joueurs',jargon:true,mots:[
 ['Nourrir','Feed','Donner volontairement les coups fatals à une unité pour la faire monter.',L('repartir-xp')],
 ['Écran','Screen','Unités placées pour protéger celles de derrière.',L('zones-controle')],
 ['Appât','Bait','Unité solide avancée pour attirer les attaques.',L('lire-ia')],
 ['Coup fatal','Kill, last hit','Coup qui tue. Il rapporte huit fois plus d’XP qu’un simple combat.',L('repartir-xp')],
 ['Bonus après le niveau maximum','AMLA','After Maximum Level Advancement. En général 3 PV de plus et un soin complet.',L('repartir-xp')],
 ['Jet de dés, hasard','RNG','Random Number Generator : le tirage qui décide si un coup touche.',L('gerer-risque')]]}];
const maj=s=>s[0].toUpperCase()+s.slice(1),court=d=>d.split('\n').map(x=>x.trim()).filter(Boolean)[0]||'';
const registre=o=>Object.values(o).map(x=>[maj(x.nom),x.en,court(x.desc)]);
r.GLOSSAIRE.push(
 {titre:'Capacités des unités',mots:registre(W.capacites)},{titre:'Spécificités des attaques',mots:registre(W.speciales)},
 {titre:'Traits',mots:Object.entries(W.traits).map(([,t])=>[maj(t.nom),t.en,court(t.desc)])},
 {titre:'Types de dégâts et alignements',mots:[...Object.entries(W.types).map(([k,n])=>[maj(n),k,'Type de dégâts.']),...Object.entries(W.alignements).map(([k,n])=>[maj(n),k,
   {lawful:'+25 % de dégâts le jour, −25 % la nuit.',chaotic:'+25 % de dégâts la nuit, −25 % le jour.',neutral:'L’heure n’a aucun effet.',liminal:'+25 % de dégâts à l’aube et au crépuscule.'}[k]])]},
 {titre:'Heures',mots:W.heures.map(h=>[h.nom,h.en,h.bonus>0?'Jour.':h.bonus<0?'Nuit.':'Ni jour ni nuit.'])},
 {titre:'Terrains',mots:Object.entries(W.terrains).map(([k,t])=>[t.nom,t.en,{flat:'Le jeu écrit « Plat » ou « Prairie ».',unwalkable:'Le jeu écrit « Impraticable » ou « Abîme ». Réservé aux unités volantes.',fungus:'Le jeu écrit aussi « Forêt de champignons ».'}[k]||''])},
 {titre:'Factions',mots:Object.entries(W.factions).map(([k,f])=>[f.nom,f.en,'','#/strategies/armee/'+encodeURIComponent(k)])});
r.GLOSSAIRE.forEach(g=>g.mots.sort((a,b)=>a[0].localeCompare(b[0],'fr')));
})(typeof window!=='undefined'?window:globalThis);
