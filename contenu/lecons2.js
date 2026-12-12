/* Suite des leçons : même règle que lecons.js, tout chiffre de combat est calculé à l'affichage.
   Les affirmations (« plus que », « toujours ») sont contrôlées dans tests/contenu.test.js. */
(function(r){
const W=r.WESNOTH,C=r.Combat,U=W.unites,K=W.constantes,n=i=>U[i].nom;
const pc=x=>(x>0&&x<.005?'<1':x<1&&x>.995?'>99':Math.round(x*100))+' %',v1=x=>x.toFixed(1).replace('.',',');
const c=(i,o)=>C.creer(U[i],o);
/* Un combat neutre (crépuscule) ; arme : rang dans la fiche. */
const duel=(a,arme,b,oa={},ob={},o={})=>{const A=c(a,oa);return C.combat(A,c(b,ob),{bonusHeure:0,...o,arme:A.attaques[arme]});};
/* Plusieurs attaques de suite sur la même cible : chance de mort après chacune. */
function serie(attaques,cible,oc={}){
  let etats=new Map([[oc.pv||U[cible].pv,1]]);
  return attaques.map(([a,arme,oa])=>{
    const s=new Map(),ajoute=(v,p)=>s.set(v,(s.get(v)||0)+p);
    for(const [pv,p] of etats) if(pv<=0) ajoute(0,p); else for(const e of duel(a,arme,cible,oa,{...oc,pv}).etats) ajoute(Math.max(0,e.pvD),p*e.p);
    etats=s; return s.get(0)||0;
  });
}
const table=(tetes,lignes)=>`<div class="defile"><table><thead><tr>${tetes.map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${lignes.map(([t,...l])=>`<tr><th scope="row">${t}</th>${l.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const plan=(principe,exemple,erreur,exercice)=>`<h2>Le principe</h2>${principe}<h2>L’exemple chiffré</h2>${exemple}<h2>L’erreur fréquente</h2>${erreur}<h2>À faire dans ta partie</h2>${exercice}`;
const N='Dwarvish Fighter',F='Dwarvish Thunderer',G='Orcish Grunt',E='Elvish Fighter',P='Spearman',T='Troll';
r.outilsLecons={duel,serie,c};

const suite=[
/* ---------- Fondations ---------- */
{id:'degats-resistances',palier:'fondations',titre:'Dégâts et résistances',resume:'Le chiffre écrit sur l’arme n’est qu’un point de départ.',corps(){
  const l=['Skeleton','Cavalryman','Heavy Infantryman',E,G],h=U[N].attaques,p=x=>(x>0?'+':x<0?'−':'')+Math.abs(x)+' %';
  return plan(`<p>Il y a six types de dégâts : tranchant, perforant, contondant, feu, froid et arcanique. Chaque unité résiste plus ou moins à chacun. Une résistance de 40 % retire 40 % des dégâts ; une résistance de −20 % en ajoute 20 %.</p>
<p>L’heure et le commandement s’additionnent d’abord, puis la résistance s’applique. Le résultat est arrondi au plus proche, avec un minimum de 1.</p>`,
  `<p>Un ${n(N)} a deux armes : hache ${h[0].degats}-${h[0].nombre} (tranchant) et marteau ${h[1].degats}-${h[1].nombre} (contondant). Dégâts si tous les coups portent :</p>
${table(['Cible','Résistance tranchant','Hache','Résistance contondant','Marteau'],l.map(i=>{const a=duel(N,0,i),b=duel(N,1,i),x=a.degats*a.nombre,y=b.degats*b.nombre;return [n(i),p(U[i].res.blade),x>y?`<b class="mieux">${x}</b>`:x,p(U[i].res.impact),y>x?`<b class="mieux">${y}</b>`:y];}))}
<p>La hache est l’arme habituelle. Contre un ${n('Skeleton')}, c’est une erreur.</p>`,
  '<p>Choisir une cible parce qu’elle est blessée, sans regarder si ton arme lui fait quelque chose. Une lance contre un squelette perd plus de la moitié de sa force.</p>',
  '<p>Avant ta prochaine attaque, clique droit sur l’ennemi et lis ses résistances. Cherche parmi tes unités celle dont l’arme tombe sur le chiffre le plus bas.</p>');}},

{id:'terrain-defense',palier:'fondations',titre:'La défense vient du terrain',resume:'La même unité peut être une cible facile ou un mur, à une case près.',corps(){
  const t=['flat','forest','hills','mountains','village','castle'],l=[N,E,P,G,'Cavalryman'],a=duel(G,0,N,{},{terrain:'forest'}),b=duel(G,0,N,{},{terrain:'mountains'});
  return plan(`<p>La chance d’être touché dépend de la case où se trouve <strong>celui qui reçoit le coup</strong>. Une défense de 60 % veut dire 40 % de chance d’être touché. La case de l’attaquant ne change que la riposte.</p>
<p>Chaque peuple a ses terrains. Deux exceptions ignorent le terrain : la <strong>magie</strong> touche toujours à 70 %, et le <strong>tir d’élite</strong> touche à 60 % au moins quand il attaque.</p>`,
  `${table(['Défense',...t.map(x=>W.terrains[x].nom)],l.map(i=>[n(i),...t.map(x=>U[i].dep[x]>=99?'–':U[i].def[x]+' %')]))}
<p>Un ${n(G)} attaque un ${n(N)}. En forêt, le nain perd en moyenne ${pc(a.partInfligee)} de ses PV. En montagne, seulement ${pc(b.partInfligee)}. La riposte, elle, reste la même.</p>`,
  '<p>Croire que la forêt protège tout le monde. Elle protège très bien les elfes, un peu les humains et les orcs. Un nain n’y est pas mieux qu’en plaine, et un cavalier y est moins bien.</p>',
  '<p>Sélectionne une unité et survole les cases où elle peut aller : le jeu affiche sa défense sur chacune. À chaque fin de tour, vérifie que tes unités exposées sont sur leur meilleure case, et l’ennemi sur une mauvaise.</p>');}},

{id:'zones-controle',palier:'fondations',titre:'Les zones de contrôle',resume:'Arrêter l’ennemi sans même le toucher.',corps(){
  const z=Object.values(U).filter(u=>u.niveau===1&&u.capacites.some(x=>x.id==='skirmisher')).map(u=>u.nom).slice(0,4);
  return plan(`<p>Chaque unité contrôle les six cases qui l’entourent. Un ennemi qui entre dans l’une d’elles s’arrête net, quels que soient ses points de mouvement restants.</p><ul>
<li>Les unités de <strong>niveau 0</strong> n’ont pas de zone de contrôle.</li><li>Les <strong>tirailleurs</strong> l’ignorent. Au niveau 1 : ${z.join(', ')}, par exemple.</li></ul>`,
  table(['Écart entre tes deux unités','L’ennemi peut passer ?','À quoi ça sert'],[['Aucune case vide','Non','Tenir une ligne : chaque unité n’est attaquable que de deux cases'],['Une ou deux cases vides','Non, il s’arrête entre elles','Barrer la route avec peu d’unités'],['Trois cases vides','Oui, par le milieu','Plus rien n’est barré']])+
  `<p><strong>Piéger une unité :</strong> place deux unités de part et d’autre d’un ennemi, sur deux cases opposées. Toutes les cases qui l’entourent sont alors contrôlées. Il ne peut plus avancer que d’une case par tour.</p>`,
  '<p>Laisser un mage ou un blessé derrière une ligne trouée de trois cases. Un cavalier passe et le tue. L’autre erreur est de compter sur un Paysan ou un Zombi de niveau 0 pour barrer un passage.</p>',
  '<p>En fin de tour, affiche les déplacements possibles de l’ennemi (Ctrl+V). S’il atteint ton soigneur, déplace une seule unité pour fermer le passage, puis vérifie de nouveau.</p>');}},

/* ---------- Tactique ---------- */
{id:'choix-arme',palier:'tactique',titre:'Choisir l’arme, choisir la riposte',resume:'La bonne arme est souvent celle à laquelle l’ennemi ne répond pas.',corps(){
  const l=[[F,0,G],[F,1,G],['Elvish Archer',0,G],['Elvish Archer',1,G]],m=duel('Mage',1,E,{},{terrain:'forest'}),a=duel('Elvish Archer',1,E,{},{terrain:'forest'});
  return plan(`<p>L’ennemi riposte avec une arme de <strong>même portée</strong> que la tienne : mêlée contre mêlée, distance contre distance. S’il n’en a pas, il ne riposte pas.</p>
<p>Pose-toi donc deux questions : combien j’inflige, et combien je reçois ? Contre une cible très bien abritée, ajoute-en une troisième : ai-je de la magie ?</p>`,
  `${table([`Contre un ${n(G)}, en plaine`,'PV retirés','PV perdus'],l.map(([i,k,b])=>{const x=duel(i,k,b),A=c(i);return [`${A.nom}, ${A.attaques[k].nom}`,v1(U[b].pv-x.pvMoyenDefenseur),v1(A.pvMax-x.pvMoyenAttaquant)];}))}
<p>Le tir fait plus mal <em>et</em> ne coûte rien : le ${n(G)} n’a pas d’arme à distance.</p>
<p>Contre un ${n(E)} en forêt (${U[E].def.forest} % de défense), un ${n('Mage')} retire ${v1(U[E].pv-m.pvMoyenDefenseur)} PV en moyenne, et un ${n('Elvish Archer')} ${v1(U[E].pv-a.pvMoyenDefenseur)}.</p>`,
  '<p>Laisser le jeu choisir sans regarder. Sa proposition est souvent bonne, mais elle ne sait pas que tu veux garder cette unité en vie pour le tour suivant.</p>',
  '<p>Pendant un tour entier, ne fais que des attaques sans riposte. Compte ensuite les PV perdus : c’est ton point de comparaison pour les tours suivants.</p>');}},

{id:'concentrer-attaques',palier:'tactique',titre:'Concentrer les attaques',resume:'Un ennemi mort ne riposte plus. Trois ennemis blessés, si.',corps(){
  const q=(b,o)=>serie(Array(4).fill([N,0]),b,o),a=q(G),b=q(E,{terrain:'forest'});
  return plan('<p>Une unité à 1 PV frappe aussi fort qu’une unité intacte. Seule sa mort réduit les dégâts que tu recevras. Elle libère aussi une case et rapporte le plus d’XP.</p><p>Choisis donc peu de cibles, atteignables depuis trois ou quatre cases, et passe à la suivante seulement quand la première est tombée.</p>',
  `<p>Chance d’avoir tué la cible, partie intacte, après plusieurs attaques d’un ${n(N)} à la hache :</p>
${table(['Cible','1 attaque','2','3','4'],[[`${n(G)} en plaine`,...a.map(pc)],[`${n(E)} en forêt`,...b.map(pc)]])}
<p>La deuxième attaque ne change presque rien, la troisième change tout. S’arrêter à deux, c’est avoir pris deux ripostes pour rien.</p>`,
  '<p>Attaquer avec chaque unité l’ennemi le plus proche d’elle. Tout le monde est blessé, personne ne meurt, et l’ennemi rejoue avec toutes ses troupes.</p>',
  '<p>Avant ta première attaque, compte les cases libres autour de la cible et les unités qui peuvent les atteindre. À moins de trois, cherche une autre cible, sauf si elle est déjà entamée.</p>');}},

{id:'ordre-attaques',palier:'tactique',titre:'L’ordre des attaques',resume:'Qui commence prend des coups, qui finit prend l’XP.',corps(){
  const x=serie([[F,1],[N,0]],G,{pv:24}),y=serie([[N,0],[F,1]],G,{pv:24}),s=duel(N,0,T),t=duel(N,0,T,{},{ralenti:true});
  return plan(`<p>À dégâts égaux, l’ordre ne change pas la chance de tuer. Il change trois autres choses : qui reçoit les ripostes, qui gagne l’XP, et ce que tu sais avant de décider de la suite.</p><ol>
<li><strong>Affaiblir</strong> : ralentissement d’abord, car toutes les attaques suivantes en profitent.</li><li><strong>Frapper sans riposte</strong> : tireurs et mages.</li><li><strong>Frapper fort</strong> : tes unités solides.</li><li><strong>Achever</strong> : celle qui a besoin d’XP.</li></ol>`,
  `<p>Un ${n(G)} à 24 PV, attaqué par un ${n(F)} et un ${n(N)} :</p>
${table(['Ordre','Tué par le premier','Tué par le second','Total'],[[`${n(F)}, puis ${n(N)}`,pc(x[0]),pc(x[1]-x[0]),pc(x[1])],[`${n(N)}, puis ${n(F)}`,pc(y[0]),pc(y[1]-y[0]),pc(y[1])]])}
<p>Même total, mais c’est toujours le second qui gagne l’XP du coup fatal.</p>
<p>Contre un ${n(T)}, un ${n(N)} perd ${v1(U[N].pv-s.pvMoyenAttaquant)} PV en moyenne. Si une ${n('Elvish Shaman')} a d’abord ralenti le troll, il n’en perd que ${v1(U[N].pv-t.pvMoyenAttaquant)}.</p>`,
  '<p>Commencer par l’attaque la plus tentante. Si elle réussit du premier coup, ton débutant n’a plus rien à achever ; si elle échoue, ton meilleur combattant est déjà engagé.</p>',
  '<p>Garde toujours une unité sans attaquer jusqu’à la fin. Décide de son rôle en voyant les résultats : achever, boucher un trou, ou protéger un blessé.</p>');}},

{id:'rotation-blesses',palier:'tactique',titre:'Faire tourner les blessés',resume:'Une unité qui recule à temps combat deux fois.',corps(){
  const l=[38,26,14,7],o={terrain:'hills'};
  return plan(`<p>Une ligne tient parce qu’on la renouvelle. Dès qu’une unité risque de mourir au tour ennemi, fais-la reculer et mets une unité fraîche à sa place.</p>
<p>Tu peux échanger deux unités dans le même tour : avance d’abord celle de derrière si une case est libre, ou recule la blessée avant. Attention, une unité au contact est gênée par les zones de contrôle : elle peut s’éloigner, mais pas contourner l’ennemi.</p>`,
  `<p>Un ${n(N)} tient une colline. Deux ${r.pluriel(n(G))} l’attaquent dans le même tour. Risque de mourir :</p>
${table(['PV du nain','Après une attaque','Après deux'],l.map(pv=>{const s=serie([[G,0],[G,0]],N,{...o,pv});return [pv,...s.map(pc)];}))}
<p>Le danger ne monte pas en douceur, il bondit. Entre 26 et 14 PV, la même colline passe de sûre à dangereuse.</p>`,
  '<p>Laisser un vétéran blessé en ligne pour une attaque de plus. Le perdre coûte toute son XP, pas seulement le prix d’une recrue.</p>',
  '<p>À la fin de ton tour, regarde chaque unité au contact. Demande-toi combien d’ennemis peuvent l’atteindre et combien de coups la tueraient. Si un tour normal suffit, elle recule maintenant.</p>');}},

{id:'soigneurs',palier:'tactique',titre:'Soigner sans s’arrêter',resume:'Un soigneur bien placé vaut plusieurs unités sur la durée.',corps(){
  return plan(`<p>Les soins ont lieu au début de ton tour. Une seule source compte par unité et par tour : la meilleure. Seul le repos s’ajoute aux autres.</p>
${table(['Source','PV par tour','Condition'],[['Village','8','Commencer son tour dessus'],['Soigneur +4 ou +8','4 ou 8','Être sur une case voisine de lui'],['Régénération','4 ou 8','Automatique, selon l’unité'],['Repos',K.rest_heal_amount,'N’avoir ni bougé, ni combattu pendant un tour'],['Montée de niveau','Tous','Immédiat, même pendant le tour ennemi']])}`,
  `<p>Un soigneur +8 au milieu de trois blessés rend 24 PV par tour. En deux tours, cela fait 48 PV : plus qu’un ${n(N)} entier (${U[N].pv} PV), sans payer une recrue ni attendre son arrivée.</p>
<p><strong>Le poison</strong> retire ${K.poison_amount} PV par tour, mais ne tue pas : il s’arrête à 1 PV. Un village ou une guérison l’enlève, à la place des soins de ce tour. Un simple soigneur ne fait que le suspendre.</p>`,
  '<p>Mettre le soigneur en première ligne pour qu’il touche plus de blessés. Place-le juste derrière : dans une ligne droite, deux unités de devant sont déjà ses voisines.</p>',
  '<p>À la fin de ton tour, compte les blessés au contact de ton soigneur. Vise trois. Un empoisonné va au village, les autres blessés au soigneur.</p>');}},

{id:'commandement',palier:'tactique',titre:'Le commandement',resume:'Un meneur frappe peu lui-même, mais fait frapper toute sa ligne plus fort.',corps(){
  const l=[[P,0],[E,0],[N,0],['Mage',1]];
  return plan(`<p>Une unité qui commande donne <strong>25 % de dégâts par niveau d’écart</strong> aux alliés voisins de niveau inférieur. Un meneur de niveau 2 donne donc 25 % aux niveaux 1 ; un niveau 3 leur donne 50 %, et 25 % aux niveaux 2.</p>
<p>Le bonus vaut en attaque et en riposte. Deux meneurs ne s’additionnent pas : seul le meilleur compte.</p>`,
  `${table([`Contre un ${n(G)}`,'Sans chef','Chef de niveau 2','Chef de niveau 3'],l.map(([i,k])=>[n(i),...[0,25,50].map(b=>{const x=duel(i,k,G,{commandement:b});return `${x.nombre} × ${x.degats}`;})]))}
<p>L’arrondi compte : sur de petits dégâts, 25 % donnent parfois un seul point par coup, mais multiplié par quatre coups.</p>`,
  '<p>Faire attaquer le meneur en premier, puis l’avancer loin des autres. Il ne sert qu’à ses voisins. Déplace-le d’abord, fais attaquer les unités autour de lui, puis décide s’il frappe.</p>',
  '<p>Place ton meneur derrière deux unités de niveau 1 qui visent le même ennemi. Compare les dégâts affichés avant et après son arrivée.</p>');}},

/* ---------- Économie ---------- */
{id:'or-villages',palier:'economie',titre:'Villages, revenu et entretien',resume:'Comprendre pourquoi un village vaut souvent deux pièces, pas une.',corps(){
  const net=(v,niv)=>K.base_income+v*K.village_income-Math.max(0,niv-v*K.village_support);
  return plan(`<p>Chaque tour, tu reçois ${K.base_income} or, plus ${K.village_income} par village. Tes unités coûtent leur niveau en entretien, mais chaque village en paie ${K.village_support}. Seul ce qui dépasse est retiré de ton revenu.</p>
<p>Les chefs et les unités <strong>loyales</strong> au sens du trait (« fidèles » à ton camp) ne coûtent jamais d’entretien.</p>`,
  `${table(['Revenu par tour',...[6,9,12,16].map(x=>x+' niveaux d’unités')],[4,6,8,10].map(v=>[v+' villages',...[6,9,12,16].map(x=>String(net(v,x)).replace('-','−'))]))}
<p>Avec 12 niveaux d’unités, passer de 8 à 9 villages rapporte ${net(9,12)-net(8,12)} or par tour : une pièce de revenu et une d’entretien en moins. Et si tu le prends à l’ennemi, il perd la même chose.</p>`,
  '<p>Envoyer ses meilleurs combattants prendre les villages. Ils arrivent en retard à la bataille. Confie-les à l’unité la plus rapide, ou à celle qui passe à côté.</p>',
  '<p>Au premier tour, attribue un village à chaque unité avant de bouger, pour n’en visiter aucun deux fois. Note le tour où tu les tiens tous, et essaie de gagner un tour au scénario suivant.</p>');}},

{id:'recruter-rappeler',palier:'economie',titre:'Recruter ou rappeler ?',resume:`Un rappel coûte ${K.recall_cost} or, quel que soit le niveau. Mais il coûte aussi chaque tour.`,corps(){
  const l=[N,'Dwarvish Steelclad','Dwarvish Lord','Mage','White Mage'];
  return plan(`<p>Rappeler un vétéran coûte ${K.recall_cost} or, de niveau 1 comme de niveau 3. C’est une affaire pour une unité forte, et une perte pour une recrue à peine entamée.</p>
<p>Pense à l’entretien : un niveau 3 coûte trois fois celui d’un niveau 1, pendant tout le scénario.</p>`,
  `${table(['Unité','Niveau','Prix neuf','Prix du rappel','PV'],l.map(i=>[n(i),U[i].niveau,U[i].cout,K.recall_cost,U[i].pv]))}
<p>Rappeler un ${n('Dwarvish Lord')} au lieu d’un ${n(N)} tout neuf coûte ${K.recall_cost-U[N].cout} or de plus au départ, puis 2 or d’entretien de plus par tour sans village pour le payer. Sur dix tours, la différence atteint ${K.recall_cost-U[N].cout+20} or.</p>`,
  '<p>Ne rappeler que les plus forts. La victoire est facile, mais l’or fond, et la mort d’un seul vétéran fait très mal. Tu n’as plus personne à former.</p>',
  '<p>Au prochain scénario, compose ainsi : un soigneur, un meneur, un ou deux costauds en rappel, puis des recrues. Rappelle aussi une unité proche de monter de niveau.</p>');}},

{id:'composition',palier:'economie',titre:'Composer son armée',resume:'Des rôles complémentaires battent une collection de champions.',corps(){
  const a=i=>U[i].attaques.map(w=>W.types[w.type]),l=W.factions['Knalgan Alliance'].recrues;
  return plan(`<p>Une armée a besoin de rôles, pas de vedettes :</p><ul>
<li>une <strong>ligne</strong> qui encaisse, environ la moitié de tes unités ;</li><li>des <strong>dégâts</strong> derrière elle, tireurs ou mages ;</li><li>un <strong>soigneur</strong> pour cinq ou six unités ;</li><li>un <strong>éclaireur</strong> pour les villages et la vue ;</li><li>un <strong>meneur</strong> si tu as beaucoup de niveaux 1.</li></ul>
<p>Regarde ensuite l’ennemi. Il te faut au moins deux types de dégâts, dont un qu’il supporte mal.</p>`,
  `<p>Exemple avec l’Alliance knalgane :</p>${table(['Recrue','Prix','PV','Mouvement','Types de dégâts'],l.map(i=>[n(i),U[i].cout,U[i].pv,U[i].pm,[...new Set(a(i))].join(', ')]))}
<p>Aucune ne soigne. Avec cette armée, les villages remplacent le soigneur : choisis ta ligne de bataille près de l’un d’eux.</p>`,
  '<p>Recruter toujours la même unité parce qu’elle a bien marché. Elle marche jusqu’au scénario où l’ennemi résiste à son arme.</p>',
  '<p>Avant de recruter, ouvre <a href="#/strategies">Stratégies</a> et regarde le classement des recrues contre ton adversaire. Corrige-le ensuite selon les rôles qui te manquent.</p>');}},

{id:'traits',palier:'economie',titre:'Tirer parti des traits',resume:'Deux recrues identiques ne le sont jamais tout à fait.',corps(){
  const l=[[],['strong'],['quick'],['resilient'],['intelligent']];
  return plan('<p>La plupart des unités reçoivent deux traits au hasard. Ils ne se choisissent pas, mais ils disent à qui confier quel poste.</p><ul><li><strong>Robuste</strong> : première ligne.</li><li><strong>Fort</strong> : corps à corps, surtout avec beaucoup de coups. Inutile à un tireur.</li><li><strong>Rapide</strong> : villages, poursuite, objectifs lointains. Fragile en ligne.</li><li><strong>Intelligent</strong> : le premier à nourrir en XP.</li></ul>',
  table([n(N),'PV','Mouvement','Hache','XP requise'],l.map(t=>{const x=c(N,{traits:t});return [t.length?W.traits[t[0]].nom:'sans trait',x.pvMax,x.pm,`${x.attaques[0].degats}-${x.attaques[0].nombre}`,x.xpMax];}))+
  `<p>Pour un ${n(F)}, « fort » n’ajoute rien à son arme principale, qui tire à distance. « Robuste » le rend plus sûr : ${c(F,{traits:['resilient']}).pvMax} PV au lieu de ${U[F].pv}.</p>`,
  '<p>Regarder les traits après avoir placé ses unités. Une unité rapide coincée au centre et une robuste partie chercher un village, c’est deux traits perdus.</p>',
  '<p>À chaque recrutement, lis les traits avant le premier déplacement, puis échange les rôles si besoin. Repère ton intelligent : c’est ton prochain niveau 2.</p>');}},

/* ---------- Maîtrise ---------- */
{id:'repartir-xp',palier:'maitrise',titre:'Répartir l’expérience',resume:'L’XP est ta vraie richesse en campagne. Décide à qui elle va.',corps(){
  const x=U[N].xp,i=c(N,{traits:['intelligent']}).xpMax;
  return plan(`<p>Combattre rapporte le niveau de l’adversaire. Le tuer rapporte ${K.kill_experience} fois ce niveau (${C.xpMort(0)} pour un niveau 0). Un coup fatal vaut donc huit combats.</p>
<p>La montée de niveau soigne entièrement, même pendant le tour ennemi. C’est une récompense et un sauvetage.</p>`,
  `${table(['Ennemi','Combat','Coup fatal',`Coups fatals pour un ${n(N)} (${x} XP)`],[1,2,3].map(v=>['Niveau '+v,v,C.xpMort(v),Math.ceil(x/C.xpMort(v))]))}
<p>Avec le trait intelligent, il ne lui faut que ${i} XP : ${Math.ceil(i/C.xpMort(1))} coups fatals de niveau 1 au lieu de ${Math.ceil(x/C.xpMort(1))}.</p>`,
  '<p>Laisser ton champion achever tout le monde. Une unité au dernier niveau ne gagne plus que 3 PV et un soin. L’autre erreur est de partager entre dix unités : personne ne monte.</p>',
  '<p>Choisis deux unités à faire monter dans ce scénario, pas plus. Entre-les dans <a href="#/armee">Mon armée</a>, et donne-leur chaque coup fatal sans danger.</p>');}},

{id:'objectifs-temps',palier:'maitrise',titre:'Objectifs, tours et or reporté',resume:'Gagner vite rapporte, gagner trop vite prive d’XP.',corps(){
  const l=[50,150,300];
  return plan(`<p>L’écran des objectifs donne trois informations : comment gagner, en combien de tours, et ce que devient ton or. Lis-le avant de recruter.</p>
<p>Finir en avance donne souvent un bonus d’or, qui dépend des villages de la carte et des tours restants. Puis une part seulement de ton or passe au scénario suivant, le plus souvent 40 %.</p>`,
  `${table(['Or à la fin, bonus compris','Conservé à 40 %','Perdu'],l.map(o=>[o,o*.4,o-o*.4]))}
<p>À 40 %, 10 or économisés n’en valent que 4 ensuite. Une recrue utile dès le premier tour vaut mieux que ce reste. Si ton scénario annonce 100 %, le raisonnement s’inverse : chaque pièce économisée compte.</p>`,
  '<p>Traîner pour gagner de l’or avec les villages. Le bonus de fin rapporte en général davantage. La seule bonne raison d’attendre est une unité importante à un ou deux combats de son niveau.</p>',
  '<p>À la moitié du temps, estime le tour où tu gagneras. Si tu as de l’avance, sers-t’en pour donner de l’XP à tes unités choisies, puis termine.</p>');}},

{id:'lire-ia',palier:'maitrise',titre:'Lire l’IA et lui tendre un piège',resume:'Elle attaque ce que tu lui montres. Choisis ce que tu lui montres.',corps(){
  const a=duel(G,0,'Dwarvish Guardsman',{},{terrain:'hills'}),b=duel(G,0,'Mage',{},{terrain:'flat'});
  return plan(`<p>L’IA évalue bien une attaque, mais mal ce qui la suit. Elle s’avance volontiers en mauvais terrain pour une cible tentante, et court après les villages libres.</p>
<p>Le piège se joue en deux temps. Pendant son tour, une unité solide bien placée reçoit ses attaques. Pendant le tien, tu frappes des ennemis dispersés, en terrain découvert.</p>`,
  `${table([`Attaqué par un ${n(G)}`,'PV perdus par l’appât','PV perdus par l’attaquant'],[[`${n('Dwarvish Guardsman')}, sur une colline`,v1(U['Dwarvish Guardsman'].pv-a.pvMoyenDefenseur),v1(U[G].pv-a.pvMoyenAttaquant)],[`${n('Mage')}, en plaine`,v1(U.Mage.pv-b.pvMoyenDefenseur),v1(U[G].pv-b.pvMoyenAttaquant)]])}
<p>Le premier peut tenir plusieurs attaques. Le second ne doit jamais être à portée, même pour une bonne raison.</p>`,
  '<p>Prendre comme appât une unité que tu ne peux pas perdre. L’autre erreur est de croire que l’IA agit toujours pareil : beaucoup de scénarios changent ses réglages.</p>',
  '<p>Au prochain assaut ennemi, avance une seule unité solide sur une bonne case, à portée d’eux. Garde les autres hors de portée. Compte combien d’ennemis mordent, puis referme le piège.</p>');}},

{id:'gerer-risque',palier:'maitrise',titre:'Gérer le hasard, jouer en difficile',resume:'Tu ne choisis pas les dés, mais tu choisis ce que coûte un mauvais jet.',corps(){
  const h=duel(N,0,E,{},{pv:14}),t=duel(F,1,E,{},{pv:14}),s=serie([[F,1],[N,0]],E,{pv:14}),rate=p=>pc(1-p);
  return plan(`<p>À 60 % de réussite, tu échoues quatre fois sur dix. Ce n’est pas de la malchance, c’est prévu. Avant d’attaquer, demande-toi : <strong>si ça rate, que se passe-t-il au tour ennemi ?</strong></p>
<p>En difficile, l’ennemi a souvent plus de troupes et d’or que toi. Tu ne gagnes pas par des coups de chance, mais en perdant moins d’unités que lui, tour après tour.</p>`,
  `<p>Un ${n(E)} à 14 PV, en plaine :</p>${table(['Ton attaque','Chance de le tuer','Risque d’échec'],[[`${n(F)} seul`,pc(t.tue),rate(t.tue)],[`${n(N)} seul`,pc(h.tue),rate(h.tue)],['Les deux, l’un après l’autre',pc(s[1]),rate(s[1])]])}
<p>Une deuxième unité disponible change un pari en plan. C’est elle qui fait la différence, pas la meilleure arme.</p>`,
  '<p>Recharger la partie à chaque jet raté. Tu obtiens une victoire, mais tu n’apprends pas à construire une position qui supporte l’échec.</p>',
  '<p>Pendant un scénario, avant chaque attaque importante, dis à voix haute ce que tu feras si elle échoue. Si tu n’as pas de réponse, change l’ordre de tes attaques.</p>');}}];

const ORDRE=['degats-resistances','terrain-defense','jour-nuit','zones-controle'];
r.LECONS=[...ORDRE.map(i=>[...r.LECONS,...suite].find(l=>l.id===i)),...suite.filter(l=>!ORDRE.includes(l.id))];
})(typeof window!=='undefined'?window:globalThis);
