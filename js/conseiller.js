/* Conseiller : compare les évolutions et classe l'armée. Calcul pur, aucun accès à la page. */
(function(racine){
'use strict';
const W=racine.WESNOTH,C=racine.Combat,U=W.unites;
const POIDS={attaque:30,defense:25,role:35,mobilite:10,atouts:10};
/* Part du niveau suivant dans la note ; le reste va à la moyenne des niveaux d'après. */
const HORIZONS={court:{nom:'le prochain niveau seulement',part:1},equilibre:{nom:'équilibre entre les deux',part:.6},long:{nom:'les derniers niveaux surtout',part:.25}};
/* Ce que chaque pouvoir change. `points` : valeur jugée, sur 100, de ce que la simulation de combat et les rôles ne comptent pas. */
const ATOUTS={
  firststrike:{texte:'Frappe en premier même quand l’ennemi attaque. Quand c’est toi qui attaques, tu commences déjà : l’initiative ne sert alors que si l’ennemi l’a aussi.'},
  magical:{texte:'70 % de chance de toucher, même sur un ennemi bien abrité. Très utile contre un château ou des elfes en forêt.'},
  marksman:{texte:'Au moins 60 % de chance de toucher quand tu attaques. Ne joue pas en défense.'},
  charge:{texte:'Dégâts doublés dans les deux sens quand tu attaques. Excellent pour achever, dangereux contre des lances.'},
  backstab:{texte:'Dégâts doublés si un allié est de l’autre côté de la cible. Mesuré avec cet allié en place.'},
  drains:{texte:'Récupère la moitié des dégâts infligés. Sans effet sur les morts-vivants.'},
  slow:{texte:'La cible frappe deux fois moins fort et avance deux fois moins loin jusqu’à la fin de son tour. Toute ton armée en profite, pas seulement ce combat.'},
  berserk:{texte:'Le combat continue jusqu’à la mort ou 30 rounds. Parfait contre qui ne riposte pas, suicidaire sinon.'},
  swarm:{texte:'Moins de frappes quand l’unité est blessée : garde-la en bonne santé.'},
  absorb:{texte:'Réduit les dégâts reçus pendant le combat.'},
  deflect:{texte:'Réduit de 10 points la chance d’être touché en défense.'},
  steadfast:{texte:'Résistances doublées en défense, jusqu’à 50 %. Fait pour tenir la ligne.'},
  poison:{points:35,texte:'8 PV perdus par tour tant que la cible n’est pas soignée. Idéal sur un ennemi solide que tu ne peux pas tuer tout de suite.'},
  plague:{points:25,texte:'Un ennemi tué devient un cadavre qui combat pour toi.'},
  stun:{points:15,texte:'La cible perd sa zone de contrôle : tes autres unités peuvent la contourner.'},
  regenerates:{points:45,texte:'Récupère 8 PV par tour partout, ou se guérit du poison. Tient seule, sans village ni soigneur.'},
  skirmisher:{points:35,texte:'Traverse les zones de contrôle : atteint les blessés, les mages et les villages derrière la ligne.'},
  illumination:{points:35,texte:'Améliore l’heure d’un cran autour d’elle : aide tes loyaux la nuit, gêne les chaotiques.'},
  curing:{points:20,texte:'Guérit du poison les alliés voisins, en plus de soigner.'},
  teleport:{points:25,texte:'Passe d’un de tes villages à un autre pour 1 PM.'},
  nightstalk:{points:35,texte:'Invisible la nuit, sauf pour un ennemi voisin : choisit ses combats.'},
  ambush:{points:20,texte:'Invisible en forêt : arrête net l’ennemi qui la découvre.'},
  diversion:{points:20,texte:'Réduit de 20 points la chance de toucher d’une cible prise à revers.'},
  concealment:{points:10,texte:'Invisible dans les villages.'},
  submerge:{points:8,texte:'Invisible en eau profonde. Rarement décisif.'},
  swamp_lurk:{points:10,texte:'Invisible dans les marais.'},
  burrow:{points:10,texte:'Invisible en forêt ou dans le sable si elle n’a pas bougé.'},
  feeding:{points:5,texte:'Gagne 1 PV maximum à chaque unité vivante tuée.'},
  healing:{role:'soigneur',texte:'Rend des PV à tous les alliés voisins à chaque tour. Leur permet de rester au front.'},
  leadership:{role:'commandement',texte:'Les alliés voisins de niveau inférieur frappent 25 % plus fort par niveau d’écart.'}
};
const MESURES=['firststrike','magical','marksman','charge','backstab','drains','slow','berserk','swarm','absorb','deflect','steadfast','poison'];
const POIDS_XP={proximite:40,gain:30,role:20,solidite:10};
const SEUIL_SERRE=3, CHANCE_VISEE=.6;
const HEURES={cycle:{nom:'cycle complet',bonus:[25,0,-25]},jour:{nom:'jour',bonus:[25]},crepuscule:{nom:'aube ou crépuscule',bonus:[0]},nuit:{nom:'nuit ou souterrain',bonus:[-25]}};
const PANEL=['Spearman','Elvish Fighter','Orcish Grunt','Skeleton','Dwarvish Fighter','Drake Burner','Cavalryman','Dark Adept','Troll Whelp','Elvish Archer'];

const ROLES={
  soigneur:{nom:'soigneur',poids:1,cible:n=>Math.max(1,Math.ceil(n/6)),test:u=>u.capacites.some(c=>c.id==='healing'||c.id==='curing')},
  commandement:{nom:'commandement',poids:.7,cible:()=>1,test:u=>C.peut(u,'leadership')},
  ligne:{nom:'tenue de ligne',poids:.6,cible:n=>Math.max(1,Math.ceil(n/3)),
    test:u=>u.pv/(1-(u.res.blade+u.res.pierce+u.res.impact)/300)>=[25,35,50,70,80][Math.min(4,u.niveau)]&&u.pm<7},
  distance:{nom:'dégâts à distance',poids:.5,cible:n=>Math.max(1,Math.ceil(n/4)),
    test:u=>u.attaques.some(w=>w.portee==='ranged'&&w.degats*w.nombre>=[9,15,22,30,40][Math.min(4,u.niveau)])},
  magie:{nom:'attaque magique',poids:.6,cible:()=>1,test:u=>u.attaques.some(w=>C.a(w,'magical'))},
  eclaireur:{nom:'éclaireur rapide',poids:.4,cible:()=>1,test:u=>u.pm>=7},
  controle:{nom:'ralentissement',poids:.4,cible:()=>1,test:u=>u.attaques.some(w=>C.a(w,'slow'))}
};
const roles=id=>Object.keys(ROLES).filter(r=>ROLES[r].test(U[id]));
function rolesManquants(armee){
  const n=armee.length; return Object.keys(ROLES).filter(r=>armee.filter(i=>ROLES[r].test(U[i])).length<ROLES[r].cible(n));
}
const moy=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0, borne=x=>Math.max(0,Math.min(100,x));
const contexte=x=>({ennemis:x.ennemis&&x.ennemis.length?x.ennemis:PANEL,parDefaut:!(x.ennemis&&x.ennemis.length),
  heure:HEURES[x.heure]?x.heure:'cycle',terrain:x.terrain||'flat',terrainEnnemi:x.terrainEnnemi||'flat',
  horizon:HORIZONS[x.horizon]?x.horizon:'equilibre',armee:x.armee||[],poids:{...POIDS,...(x.poids||{})}});

const cache=new Map();
/* Deux états de santé : frais, puis entamés des deux côtés. Sans le second, frapper en premier ne vaudrait rien. */
const SANTE=[1,.4];
/* Résultats moyens : l'unité attaque chaque ennemi, puis chaque ennemi l'attaque. */
/* sans : pouvoir retiré, pour mesurer ce qu'il apporte. */
function affronter(id,x,traits=[],sans=''){
  const cle=[id,sans,traits,x.ennemis,x.heure,x.terrain,x.terrainEnnemi].join('|'); if(cache.has(cle)) return cache.get(cle);
  const b0=sans?{...U[id],capacites:U[id].capacites.filter(c=>c.id!==sans),attaques:U[id].attaques.map(w=>({...w,speciales:w.speciales.filter(s=>s.id!==sans)}))}:U[id];
  const pvMax=C.creer(b0,{traits}).pvMax,moi=SANTE.map(q=>C.creer(b0,{terrain:x.terrain,traits,pv:Math.ceil(pvMax*q)})),att=[],def=[],parEnnemi=[];
  for(const e of new Set(x.ennemis)){
    const lui=SANTE.map(q=>C.creer(U[e],{terrain:x.terrainEnnemi,pv:Math.ceil(C.creer(U[e]).pvMax*q)})),a1=[],d1=[];
    for(const b of HEURES[x.heure].bonus) for(let q=0;q<SANTE.length;q++){
      const r=C.combat(moi[q],lui[q],{bonusHeure:b,dos:true}),s=C.combat(lui[q],moi[q],{bonusHeure:b});
      a1.push(r?{v:C.interet(r),prend:r.partInfligee,perd:r.partSubie,tue:r.tue}:{v:0,prend:0,perd:0,tue:0});
      d1.push(s?{v:-C.interet(s),prend:s.partSubie,perd:s.partInfligee,tue:s.mort,mort:s.tue}:{v:0,prend:0,perd:0,tue:0,mort:0});
    }
    att.push(...a1); def.push(...d1);
    parEnnemi.push({id:e,attaque:moy(a1.map(r=>r.v)),defense:moy(d1.map(r=>r.v)),prend:moy(a1.map(r=>r.prend)),perd:moy(d1.map(r=>r.perd))});
  }
  const m=(l,k)=>moy(l.map(r=>r[k]));
  const r={attaque:borne(50+100/3*m(att,'v')),defense:borne(50+100/3*m(def,'v')),tue:m(att,'tue'),meurt:m(def,'mort'),inflige:m(att,'prend'),subitEnAttaque:m(att,'perd'),
    riposte:m(def,'prend'),subit:m(def,'perd'),parEnnemi};
  cache.set(cle,r); return r;
}
const pouvoirs=id=>[...new Map([...U[id].capacites,...U[id].attaques.flatMap(w=>w.speciales)].map(p=>[p.id,p])).values()];
const partAtouts=id=>borne(pouvoirs(id).reduce((s,p)=>s+((ATOUTS[p.id]||{}).points||0),0));
/* Chaque pouvoir de l'unité : ce qu'il change en combat (avec moins sans), et à quoi il sert. */
function atouts(id,ctx={},traits=[]){
  const x=contexte(ctx),avec=affronter(id,x,traits);
  return pouvoirs(id).map(p=>{
    const t=ATOUTS[p.id]||{},r={id:p.id,nom:p.nom,texte:t.texte||'',points:t.points||0,role:t.role||null,mesure:MESURES.includes(p.id),
      armes:U[id].attaques.filter(w=>C.a(w,p.id)).map(w=>w.nom)};
    if(r.mesure){const s=affronter(id,x,traits,p.id);Object.assign(r,{attaque:avec.attaque-s.attaque,defense:avec.defense-s.defense,
      inflige:avec.inflige-s.inflige,subitEnAttaque:avec.subitEnAttaque-s.subitEnAttaque,riposte:avec.riposte-s.riposte,subit:avec.subit-s.subit,tue:avec.tue-s.tue,meurt:avec.meurt-s.meurt,
      contre:avec.parEnnemi.map((e,i)=>({id:e.id,gain:(e.attaque-s.parEnnemi[i].attaque+e.defense-s.parEnnemi[i].defense)*50/3})).sort((p,q)=>q.gain-p.gain)[0]});}
    return r;
  });
}
function partRole(id,armee){
  const manque=rolesManquants(armee); let s=0;
  for(const r of roles(id)) s+=ROLES[r].poids*(armee.length?(manque.includes(r)?1:.25):.6);
  return borne(s/1.7*100);
}
function evaluer(id,x,traits){
  const f=affronter(id,x,traits),parts={attaque:f.attaque,defense:f.defense,role:partRole(id,x.armee),mobilite:borne((U[id].pm-3)/6*100),atouts:partAtouts(id)};
  const t=Object.values(x.poids).reduce((a,b)=>a+b,0)||1;
  return {id,faits:f,parts,note:Object.keys(parts).reduce((s,k)=>s+parts[k]*x.poids[k],0)/t};
}
/* Certaines campagnes ajoutent ou retirent des évolutions. campagne('') : règles standard. */
const STANDARD=Object.fromEntries(Object.entries(U).map(([i,u])=>[i,{evolutions:u.evolutions,xp:u.xp,cout:u.cout}]));
let active='';
function campagne(cle){
  for(const i in STANDARD) Object.assign(U[i],STANDARD[i]);
  active=W.campagnes[cle]?cle:'';
  if(active) for(const [i,r] of Object.entries(W.campagnes[active].regles)) Object.assign(U[i],r);
  return active;
}
/* Évolutions absentes des règles standard : [{id, campagnes}]. Vide si une campagne est choisie : ses règles s'appliquent déjà. */
function facultatives(id){
  const m=new Map(); if(!active) for(const [k,c] of Object.entries(W.campagnes)) for(const e of (c.regles[id]||{evolutions:[]}).evolutions)
    if(!U[id].evolutions.includes(e)) m.set(e,[...(m.get(e)||[]),k]);
  return [...m].map(([e,campagnes])=>({id:e,campagnes}));
}
/* Une unité du carnet, ou une unité propre à la campagne choisie (image, nom et niveau seulement). */
const connue=i=>U[i]||((W.campagnes[active]||{unites:{}}).unites[i]);
/* Ce que devient une unité dans l'arbre affiché, évolutions réservées et unités de campagne comprises. */
function suites(i){
  const r=((W.campagnes[active]||{regles:{}}).regles[i]||{}).sansFiche||[];
  return [...connue(i).evolutions,...facultatives(i).map(f=>f.id),...r].filter(connue);
}
const descend=i=>[i,...suites(i).flatMap(descend)];
/* Qui joue dans la campagne choisie, ou dans un seul de ses scénarios : recrues, ennemis, et le reste du camp. */
function impliques(scenario=''){
  const l=(W.campagnes[active]||{scenarios:[]}).scenarios.filter(s=>!scenario||s.id===scenario);
  const r=k=>{const vus=new Set();return [...new Set(l.flatMap(s=>s[k]))].filter(i=>{const u=connue(i),c=u.nom+u.niveau;return u&&(U[i]||!vus.has(c)&&vus.add(c));});};
  const recrues=r('recrues');
  return {recrues,ennemis:r('ennemis'),camp:r('camp').filter(i=>!recrues.includes(i))};
}
/* Départs d'arbres : les unités de la liste qu'aucune autre de la liste ne peut devenir. */
function departs(ids){const atteints=new Set(ids.flatMap(i=>descend(i).slice(1)));return ids.filter(i=>!atteints.has(i));}
function chemins(id){const e=U[id].evolutions; return e.length?e.flatMap(i=>chemins(i).map(c=>[id,...c])):[[id]];}

/* Moyenne des niveaux qui suivent le premier ; s'il n'y en a pas, le premier lui-même. */
function suite(c,x,traits){
  const l=(c.length>1?c.slice(1):c).map(i=>evaluer(i,x,traits)),parts={};
  for(const k in l[0].parts) parts[k]=moy(l.map(e=>e.parts[k]));
  return {parts,note:moy(l.map(e=>e.note))};
}
/* Toutes les unités de l'arbre, niveau par niveau, de la moins bien notée à la mieux notée. */
function etages(id,ctx={}){
  const x=contexte(ctx),l=[...new Set(chemins(id).flat())].map(i=>evaluer(i,x,ctx.traits||[])),n=[...new Set(l.map(u=>U[u.id].niveau))].sort((a,b)=>a-b);
  return n.map(niveau=>({niveau,unites:l.filter(u=>U[u.id].niveau===niveau).sort((a,b)=>a.note-b.note)}));
}
/* Chemin complet et XP nécessaire. o : {xp, niveau des ennemis, fatals et combats par scénario, intelligent} */
function parcours(id,o={}){
  const niv=o.niveau===undefined?1:o.niveau,gain=(o.fatals||0)*C.xpMort(niv)+(o.combats||0)*niv;
  return chemins(id).map(chemin=>{
    let cumul=0; const etapes=chemin.map((i,n)=>{
      if(n){const p=U[chemin[n-1]],m=C.creer(p,{traits:o.intelligent&&p.traits.includes('intelligent')?['intelligent']:[]}).xpMax;cumul+=n===1?Math.max(1,m-(o.xp||0)):m;}
      return {id:i,cumul};
    });
    const scen=v=>gain>0?Math.ceil(v/gain):null;
    etapes.forEach(e=>{e.scenarios=scen(e.cumul);e.coupsFatals=Math.ceil(e.cumul/C.xpMort(niv));});
    return {chemin,etapes,total:cumul,coupsFatals:Math.ceil(cumul/C.xpMort(niv)),scenarios:scen(cumul)};
  });
}
function raisons(b,autres,x){
  const l=[],pc=v=>Math.round(v*100)+' %',u=U[b.id],f=b.suivant.faits;
  const manque=rolesManquants(x.armee),r=roles(b.id);
  const neufs=x.armee.length?r.filter(k=>manque.includes(k)):[];
  if(neufs.length) l.push(`Apporte ce qui manque à ton armée : ${neufs.map(k=>ROLES[k].nom).join(', ')}.`);
  else if(r.length) l.push(`Rôle : ${r.map(k=>ROLES[k].nom).join(', ')}${x.armee.length?', déjà présent dans ton armée':''}.`);
  l.push(`En attaque, retire en moyenne ${pc(f.inflige)} des PV adverses et perd ${pc(f.subitEnAttaque)} des siens.`);
  l.push(`En défense, perd en moyenne ${pc(f.subit)} de ses PV et retire ${pc(f.riposte)} des PV adverses.`);
  for(const a of autres){
    const v=U[a.id],d=[]; if(u.pm!==v.pm) d.push(`${u.pm>v.pm?'+':'−'}${Math.abs(u.pm-v.pm)} PM`); if(u.pv!==v.pv) d.push(`${u.pv>v.pv?'+':'−'}${Math.abs(u.pv-v.pv)} PV`);
    if(d.length) l.push(`Face à ${v.nom} : ${d.join(', ')}.`);
  }
  const fin=U[b.chemin.at(-1)];
  if(u.attaques.some(w=>C.a(w,'backstab'))) l.push('Calcul fait avec un allié de l’autre côté de la cible (coup dans le dos actif). Sans lui, les dégâts sont divisés par deux.');
  if(autres.some(a=>U[a.chemin.at(-1)].niveau>fin.niveau)) l.push(`Attention : s’arrête au niveau ${fin.niveau}, l’autre voie va plus haut.`);
  return l;
}
/* Compare les branches. La note mêle le niveau suivant et la moyenne des niveaux d'après, selon l'horizon (60/40 par défaut). */
function comparer(id,ctx={},opt={}){
  const x=contexte(ctx),traits=ctx.traits||[];
  const branches=U[id].evolutions.map(e=>{
    const s=evaluer(e,x,traits),fin=chemins(e).map(c=>({c,v:suite(c,x,traits)})).reduce((a,b)=>b.v.note>a.v.note?b:a),q=HORIZONS[x.horizon].part;
    const parts={}; for(const k in s.parts) parts[k]=q*s.parts[k]+(1-q)*fin.v.parts[k];
    return {id:e,chemin:fin.c,suivant:s,final:fin.v,parts,note:q*s.note+(1-q)*fin.v.note,roles:roles(e)};
  }).sort((a,b)=>b.note-a.note);
  branches.forEach(b=>{b.raisons=raisons(b,branches.filter(o=>o!==b),x);});
  const ecart=branches.length>1?branches[0].note-branches[1].note:0;
  const type=!branches.length?'aucune':branches.length===1?'unique':ecart<SEUIL_SERRE?'serre':'net';
  const r={id,branches,contexte:x,verdict:{type,ecart,gagnant:branches[0]&&branches[0].id}};
  if(opt.bascules) r.bascules=branches.length>1?bascules(id,ctx,r):[];
  return r;
}
/* Quelles circonstances feraient changer d'avis ? Chaque cas est réellement recalculé. */
function bascules(id,ctx,r){
  const cas=[],g=r.branches[0],essai=(texte,m)=>{const v=comparer(id,{...ctx,...m}); if(v.branches[0].id!==g.id) cas.push({texte,gagnant:v.branches[0].id,ecart:v.verdict.ecart});};
  for(const k in W.factions) essai(`tes ennemis sont surtout : ${W.factions[k].nom}`,{ennemis:W.factions[k].recrues});
  for(const h of ['jour','nuit']) essai(`tu combats surtout de ${h}`,{heure:h});
  for(const h in HORIZONS) if(h!==r.contexte.horizon&&h!=='equilibre') essai(h==='court'?'tu ne comptes pas dépasser le prochain niveau':'tu comptes aller jusqu’au dernier niveau',{horizon:h});
  const armee=r.contexte.armee.length?r.contexte.armee:[];
  for(const k of roles(g.id)) if(!armee.length||rolesManquants(armee).includes(k)){
    const n=ROLES[k].cible(armee.length+2); essai(`ton armée a déjà assez de ce rôle : ${ROLES[k].nom}`,{armee:[...armee,...Array(n).fill(g.id)]});
  }
  return cas;
}
/* Qui nourrir en XP ? armee : [{id, xp, xpMax?, traits?, pv?}] */
function classer(armee,ctx={},poids=POIDS_XP){
  const x=contexte({...ctx,armee:armee.map(u=>u.id)}),total=Object.values(poids).reduce((a,b)=>a+b,0)||1;
  const niv=Math.max(1,Math.round(moy(x.ennemis.map(e=>U[e].niveau))));
  return armee.map((m,index)=>{
    const inst=C.creer(U[m.id],{traits:m.traits,pv:m.pv}),max=m.xpMax||inst.xpMax,reste=Math.max(1,max-(m.xp||0));
    const combatsRestants=Math.ceil(reste/C.xpMort(niv)),fin=!U[m.id].evolutions.length;
    const avant=evaluer(m.id,x,m.traits||[]),autres=x.armee.filter((_,i)=>i!==index);
    const c=fin?null:comparer(m.id,{...ctx,armee:autres,traits:m.traits}),apres=c&&c.branches[0];
    const combatif=e=>(e.parts.attaque+e.parts.defense)/2;
    const gain=apres?Math.max(0,combatif(apres.suivant)-combatif(avant)):0;
    const manque=rolesManquants(autres),nouveaux=apres?apres.roles.filter(r=>manque.includes(r)&&!roles(m.id).includes(r)):[];
    const parts={proximite:borne(100/combatsRestants**.7),gain:fin?10:borne(gain*9),role:borne(nouveaux.reduce((s,r)=>s+ROLES[r].poids,0)*100),solidite:avant.parts.defense*(inst.pv/inst.pvMax)};
    const note=Object.keys(parts).reduce((s,k)=>s+parts[k]*poids[k],0)/total*(fin?.4:1);
    const l=[];
    if(fin) l.push('Niveau maximum : l’XP ne donne plus que +3 PV et un soin complet. À garder pour d’autres.');
    else{
      l.push(combatsRestants===1?`Il manque ${reste} XP : un seul coup fatal sur un ennemi de niveau ${niv} suffit.`:`Il manque ${reste} XP, soit ${combatsRestants} coups fatals sur des ennemis de niveau ${niv}.`);
      l.push(`Devient ${U[apres.id].nom} : ${U[apres.id].pv-U[m.id].pv} PV de plus${gain>=1?', combat nettement renforcé':''}.`);
      if(nouveaux.length) l.push(`Comble un manque : ${nouveaux.map(r=>ROLES[r].nom).join(', ')}.`);
      if(U[apres.id].niveau>U[m.id].niveau) l.push(`Son entretien passera de ${U[m.id].niveau} à ${U[apres.id].niveau}, sauf si l’unité est fidèle.`);
      if(inst.pv<inst.pvMax*.5&&reste<=C.xpMort(niv)) l.push('Blessé, mais la montée de niveau le soigne entièrement.');
    }
    return {...m,index,xp:m.xp||0,xpMax:max,reste,combatsRestants,fin,evolution:apres&&apres.id,choix:U[m.id].evolutions.length>1,parts,note,raisons:l};
  }).sort((a,b)=>b.note-a.note);
}
/* Nombre maximal de PV d'un ennemi pour que le coup fatal réussisse dans au moins 60 % des cas. */
function seuilCoupFatal(id,ennemi,ctx={}){
  const x=contexte(ctx),b=ctx.bonusHeure!==undefined?ctx.bonusHeure:0,moi=C.creer(U[id],{traits:ctx.traits,pv:ctx.pv,terrain:x.terrain});
  let best={pv:0,tue:0,mort:0,arme:null};
  for(let pv=1;pv<=U[ennemi].pv;pv++){
    const l=moi.attaques.map(w=>C.combat(moi,C.creer(U[ennemi],{pv,terrain:x.terrainEnnemi}),{arme:w,bonusHeure:b}));
    if(!l.length) break; const r=l.reduce((p,q)=>q.tue>p.tue+1e-9||(Math.abs(q.tue-p.tue)<1e-9&&q.mort<p.mort)?q:p);
    if(r.tue<CHANCE_VISEE) break; best={pv,tue:r.tue,mort:r.mort,arme:r.arme};
  }
  return best;
}
/* Quelles recrues envoyer ? Valeur en or prise à l'ennemi moins valeur perdue, par échange. */
function recruter(candidats,ennemis,ctx={}){
  const x=contexte({...ctx,ennemis}),l=[...new Set(x.ennemis)],b=HEURES[x.heure].bonus;
  return candidats.map(id=>{
    const moi=C.creer(U[id],{terrain:x.terrain}),att=[],def=[],parEnnemi=[];
    for(const e of l){
      const lui=C.creer(U[e],{terrain:x.terrainEnnemi}),a1=[],d1=[];
      for(const h of b){
        const r=C.combat(moi,lui,{bonusHeure:h,dos:true}),s=C.combat(lui,moi,{bonusHeure:h});
        a1.push(r?r.partInfligee*U[e].cout-r.partSubie*U[id].cout:0); d1.push(s?s.partSubie*U[e].cout-s.partInfligee*U[id].cout:0);
      }
      att.push(moy(a1)); def.push(moy(d1)); parEnnemi.push({id:e,bilan:(moy(a1)+moy(d1))/2});
    }
    return {id,attaque:moy(att),defense:moy(def),bilan:(moy(att)+moy(def))/2,parEnnemi};
  }).sort((p,q)=>q.bilan-p.bilan);
}
racine.Conseiller={connue,suites,descend,impliques,departs,campagne,facultatives,atouts,etages,parcours,ATOUTS,HORIZONS,comparer,recruter,classer,seuilCoupFatal,roles,rolesManquants,affronter,ROLES,HEURES,POIDS,POIDS_XP,PANEL,CHANCE_VISEE,chemins};
if(typeof module!=='undefined') module.exports=racine.Conseiller;
})(typeof window!=='undefined'?window:globalThis);
