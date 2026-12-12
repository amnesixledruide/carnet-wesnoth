/* Leçons. corps() renvoie du HTML ; tout chiffre de combat est calculé par le moteur à l'affichage. */
(function(r){
const W=r.WESNOTH,C=r.Combat,U=W.unites,pc=x=>Math.round(x*100)+' %';
const d=(a,b,h,i=0)=>C.degats(C.creer(U[a]),C.creer(U[b]),U[a].attaques[i],{bonusHeure:h});
/* « Guerrier elfe » → « Guerriers elfes » ; « Monteur de loup » → « Monteurs de loup » */
r.pluriel=t=>{let fige=false;return t.split(' ').map(m=>{if(/^(d'|d’|de$|des$|du$|à$)/.test(m))fige=true;return fige||/[sxz]$/.test(m)?m:m+'s';}).join(' ');};
r.PALIERS=[
 {id:'fondations',nom:'Fondations',but:'Lire une situation correctement.'},
 {id:'tactique',nom:'Tactique',but:'Gagner les combats d’un tour.'},
 {id:'economie',nom:'Économie et armée',but:'Avoir les bonnes troupes, au bon moment.'},
 {id:'maitrise',nom:'Maîtrise de campagne',but:'Arriver au scénario suivant plus fort.'}];
r.LECONS=[{id:'jour-nuit',palier:'fondations',titre:'Le jour et la nuit',resume:'Attaquer à la bonne heure vaut plus qu’une unité de plus.',
corps(){
 const l=[['Spearman','loyal'],['Orcish Grunt','chaotique'],['Dwarvish Fighter','neutre'],['Dune Herbalist','liminal']];
 const lig=l.map(([id,al])=>`<tr><th scope="row">${U[id].nom}<small>${al}</small></th>${[25,0,-25].map(h=>`<td>${d(id,'Elvish Fighter',h)}</td>`).join('')}</tr>`).join('');
 const j=C.combat(C.creer(U.Spearman),C.creer(U['Orcish Grunt']),{arme:U.Spearman.attaques[0],bonusHeure:25}),n=C.combat(C.creer(U.Spearman),C.creer(U['Orcish Grunt']),{arme:U.Spearman.attaques[0],bonusHeure:-25});
 return `<h2>Le principe</h2>
<p>Un cycle dure six tours : aube, matinée, après-midi, crépuscule, premier quart, deuxième quart. Les unités <strong>loyales</strong> gagnent 25 % de dégâts le matin et l’après-midi et en perdent 25 % pendant les deux quarts, la nuit. Les <strong>chaotiques</strong> font l’inverse. Les <strong>neutres</strong>, comme les nains et les elfes, ne changent jamais. Les <strong>liminales</strong> gagnent 25 % à l’aube et au crépuscule.</p>
<aside class="note"><strong>Attention à l’aide du jeu.</strong> Sa traduction française annonce pour les liminales un malus de jour et de nuit. Ce texte est périmé : le code de la version ${W.version} donne un bonus au crépuscule, et rien sinon.</aside>
<h2>L’exemple chiffré</h2>
<p>Dégâts par coup de l’arme principale sur un Guerrier elfe :</p>
<div class="defile"><table><thead><tr><th scope="col">Unité</th><th scope="col">Jour</th><th scope="col">Crépuscule</th><th scope="col">Nuit</th></tr></thead><tbody>${lig}</tbody></table></div>
<p>L’écart compte double, car l’adversaire change aussi. Un Porte-lance qui attaque à la lance un ${U['Orcish Grunt'].nom} en plaine retire en moyenne ${pc(j.partInfligee)} de ses PV et en perd ${pc(j.partSubie)} le jour. La nuit, il n’en retire plus que ${pc(n.partInfligee)} et en perd ${pc(n.partSubie)}. La nuit, mieux vaut lancer le javelot : le ${U['Orcish Grunt'].nom} n’a pas de tir pour répondre.</p>
<h2>Avec une armée neutre</h2>
<p>Tes nains frappent toujours pareil : c’est l’heure de <em>l’ennemi</em> qui décide. Contre des humains loyaux, avance et attaque la nuit, puis tiens les hauteurs le jour. Contre des elfes neutres, l’heure n’a aucun effet : seul le terrain compte.</p>
<h2>L’erreur fréquente</h2>
<p>Lancer l’assaut l’après-midi parce que le bonus est encore là. Au tour suivant c’est le crépuscule, puis deux tours de nuit où tes loyaux, blessés et avancés, subissent la riposte. Attaque à l’aube ou le matin, pour avoir deux bons tours devant toi.</p>
<h2>À faire dans ta partie</h2>
<p>Avant ton prochain assaut, note l’alignement de l’ennemi et compte les tours jusqu’à son mauvais moment. Retarde ou avance ton attaque d’un tour pour frapper à cet instant.</p>`;}}];
})(typeof window!=='undefined'?window:globalThis);
