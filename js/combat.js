/* Moteur de combat : probabilités exactes, sans tirage au hasard. Aucun accès à la page. */
(function(racine){
'use strict';
const W=racine.WESNOTH;
const a=(arme,id)=>!!arme&&arme.speciales.some(s=>s.id===id);
const peut=(u,id)=>u.capacites.some(c=>c.id===id);
const trait=(u,id)=>u.traits.includes(id);
const divArrondi=(x,d)=>Math.sign(x)*Math.floor((Math.abs(x)*2+d)/(2*d));

/* round_damage() du jeu : au plus proche, l'égalité revient vers la valeur de base. */
function arrondir(base,bonus,diviseur){
  if(!base) return 0;
  const r=diviseur/2-(bonus<diviseur?0:1);
  return Math.max(1,Math.floor((base*bonus+r)/diviseur+1e-9));
}
function bonusAlignement(align,bonusHeure,intrepide){
  let b=0;
  if(align==='lawful') b=bonusHeure;
  else if(align==='chaotic') b=-bonusHeure;
  else if(align==='liminal') b=Math.max(0,25-Math.abs(bonusHeure));
  return intrepide?Math.max(0,b):b;
}
const xpMort=n=>n===0?W.constantes.kill_experience/2:W.constantes.kill_experience*n;

/* Crée une unité jouable : applique les traits aux statistiques. */
function creer(base,o={}){
  const obligatoires=base.traits.filter(t=>W.traits[t].obligatoire);
  const traits=[...new Set([...(o.traits||[]),...obligatoires])];
  const u={id:base.id,nom:base.nom,niveau:base.niveau,cout:base.cout,align:base.align,res:base.res,def:{...base.def},
    pm:base.pm,capacites:base.capacites,traits,pvMax:base.pv,xpMax:base.xp,attaques:base.attaques.map(w=>({...w})),
    terrain:o.terrain||'flat',commandement:o.commandement||0,ralenti:!!o.ralenti,statuts:[]};
  if(traits.includes('feral')) u.def.village=Math.min(u.def.village,50);
  for(const t of traits) for(const e of W.traits[t].effets){
    const n=x=>parseInt(x,10);
    if(e.apply_to==='attack') u.attaques.forEach(w=>{if(!e.range||e.range===w.portee) w.degats+=n(e.increase_damage||0);});
    if(e.apply_to==='hitpoints'){
      const v=e.increase_total; u.pvMax+=/%$/.test(v)?divArrondi(u.pvMax*n(v),100):n(v)*(e.times==='per level'?base.niveau:1);
    }
    if(e.apply_to==='movement') u.pm+=n(e.increase);
    if(e.apply_to==='max_experience') u.xpMax+=divArrondi(u.xpMax*n(e.increase),100);
    if(e.apply_to==='status') u.statuts.push(e.add);
  }
  u.pv=Math.min(o.pv||u.pvMax,u.pvMax);
  return u;
}
function resistance(u,type,enDefense){
  const r=u.res[type]||0;
  return enDefense&&peut(u,'steadfast')&&r>0&&r<50?Math.min(50,r*2):r;
}
/* Dégâts d'une touche de « de » sur « vers ». o : {bonusHeure, attaque (de attaque ?), armeAdverse, dos, ralenti} */
function degats(de,vers,arme,o={}){
  const attaque=o.attaque!==false; let base=arme.degats;
  if((attaque&&a(arme,'charge'))||(!attaque&&a(o.armeAdverse,'charge'))) base*=2;
  if(attaque&&o.dos&&a(arme,'backstab')) base*=2;
  if(a(o.armeAdverse,'absorb')) base*=.6;
  const m=(100+bonusAlignement(de.align,o.bonusHeure||0,trait(de,'fearless'))+(de.commandement||0))*(100-resistance(vers,arme.type,attaque));
  return arrondir(base,m,o.ralenti?20000:10000);
}
/* Chance de toucher (en %) de « de » sur « vers ». */
function chance(de,vers,arme,armeAdverse,attaque){
  if(a(arme,'magical')) return 70;
  let c=100-(vers.def[vers.terrain]||0);
  if(attaque&&a(arme,'marksman')) c=Math.max(c,60);
  if(attaque&&a(armeAdverse,'deflect')) c-=10;
  return Math.max(0,Math.min(100,c));
}
const frappes=(u,w,pv)=>a(w,'swarm')?Math.floor(w.nombre*pv/u.pvMax):w.nombre;

function preparer(A,D,arme,riposte,o){
  const b=o.bonusHeure||0, cote=(x,y,w,v,att)=>w&&{
    d:degats(x,y,w,{bonusHeure:b,attaque:att,armeAdverse:v,dos:o.dos}),
    dr:degats(x,y,w,{bonusHeure:b,attaque:att,armeAdverse:v,dos:o.dos,ralenti:true}),
    c:chance(x,y,w,v,att)/100, n:frappes(x,w,x.pv), max:x.pvMax,
    drain:a(w,'drains')&&!y.statuts.includes('undrainable'), lent:a(w,'slow'),
    poison:a(w,'poison')&&!y.statuts.includes('unpoisonable')};
  return {A:cote(A,D,arme,riposte,true),D:cote(D,A,riposte,arme,false),pvA:A.pv,pvD:D.pv,lentA:A.ralenti,lentD:D.ralenti,
    rondes:a(arme,'berserk')||a(riposte,'berserk')?30:1,defPremier:a(riposte,'firststrike')&&!a(arme,'firststrike')};
}
/* Suite des frappes : 'A' ou 'D' */
function* ordre(p){
  for(let r=0;r<p.rondes;r++){
    const nA=p.A.n,nD=p.D?p.D.n:0;
    for(let i=0;i<Math.max(nA,nD);i++) for(const c of p.defPremier?'DA':'AD') if(i<(c==='A'?nA:nD)) yield c;
  }
}
/* État après une touche. e = [pvA,pvD,lentA,lentD,poisonA,poisonD] */
function touche(p,e,c){
  const s=p[c],i=c==='A'?0:1,j=1-i,n=e.slice(),d=Math.min(n[j],e[2+i]?s.dr:s.d);
  n[j]-=d;
  if(s.drain) n[i]=Math.min(s.max,n[i]+Math.floor(d/2));
  if(s.lent) n[2+j]=1;
  if(s.poison) n[4+j]=1;
  return n;
}
const cle=e=>((((e[0]*1024+e[1])*2+e[2])*2+e[3])*2+e[4])*2+e[5];

function resoudre(p,pvD,suivi){
  let etats=new Map();
  for(const [pv,pr] of pvD||[[p.pvD,1]]){const e=[p.pvA,pv,+p.lentA,+p.lentD,0,0]; etats.set(cle(e),[e,pr]);}
  for(const c of ordre(p)){
    const suite=new Map(); let vivant=0;
    const mettre=(e,pr)=>{if(pr<=0)return; const k=cle(e),v=suite.get(k); if(v) v[1]+=pr; else suite.set(k,[e,pr]);};
    for(const [e,pr] of etats.values()){
      if(e[0]<=0||e[1]<=0){mettre(e,pr);continue;}
      vivant+=pr; mettre(touche(p,e,c),pr*p[c].c); mettre(e,pr*(1-p[c].c));
    }
    etats=suite; if(vivant<1e-9) break; if(suivi) suivi(c,vivant,etats);
  }
  return [...etats.values()].map(([e,pr])=>({pvA:e[0],pvD:e[1],lentA:!!e[2],lentD:!!e[3],poisonA:!!e[4],poisonD:!!e[5],p:pr}));
}
/* Coup par coup : qui frappe, chance que ce coup ait lieu, puis situation cumulée. */
function derouler(p){
  const l=[]; resoudre(p,null,(qui,alieu,etats)=>{const e=[...etats.values()],s=f=>e.reduce((t,[x,q])=>t+q*f(x),0);
    l.push({qui,alieu,tue:s(x=>+(x[1]<=0)),mort:s(x=>+(x[0]<=0)),pvA:s(x=>x[0]),pvD:s(x=>x[1])});});
  return l;
}
/* Les étapes du calcul d'un coup, de chaque côté. r : résultat de combat(). */
function detail(A,D,r,o={}){
  const b=o.bonusHeure||0,un=(de,vers,arme,adv,att)=>{
    if(!arme) return null; const effets=[];
    if((att&&a(arme,'charge'))||(!att&&a(adv,'charge'))) effets.push(['charge',2]);
    if(att&&o.dos&&a(arme,'backstab')) effets.push(['coup dans le dos',2]);
    if(a(adv,'absorb')) effets.push(['amortissement adverse',.6]);
    const heure=bonusAlignement(de.align,b,trait(de,'fearless')),chef=de.commandement||0,res=resistance(vers,arme.type,att),brut=resistance(vers,arme.type,false);
    if(de.ralenti) effets.push(['ralentissement',.5]);
    const exact=effets.reduce((x,e)=>x*e[1],arme.degats)*(100+heure+chef)/100*(100-res)/100;
    const terrain=100-(vers.def[vers.terrain]||0),c=chance(de,vers,arme,adv,att);
    return {arme,base:arme.degats,effets,heure,chef,resistance:res,inebranlable:res!==brut,exact,
      final:degats(de,vers,arme,{bonusHeure:b,attaque:att,armeAdverse:adv,dos:o.dos,ralenti:de.ralenti}),
      chanceTerrain:terrain,chance:c,raison:a(arme,'magical')?'magique':att&&a(arme,'marksman')&&c!==terrain?'tir d’élite':att&&a(adv,'deflect')?'esquive adverse':'terrain',
      nombre:frappes(de,arme,de.pv),nombreBase:arme.nombre};
  };
  return {moi:un(A,D,r.arme,r.riposte,true),lui:un(D,A,r.riposte,r.arme,false)};
}
function bilan(A,D,arme,riposte,o,pvD){
  const p=preparer(A,D,arme,riposte,o),etats=resoudre(p,pvD),somme=f=>etats.reduce((s,e)=>s+e.p*f(e),0);
  const initD=pvD?pvD.reduce((s,[v,q])=>s+v*q,0):D.pv,mA=somme(e=>e.pvA),mD=somme(e=>e.pvD);
  return {arme,riposte,etats,parametres:p,premier:p.defPremier?'defenseur':'attaquant',
    degats:A.ralenti?p.A.dr:p.A.d,chance:p.A.c,nombre:p.A.n,degatsRiposte:p.D?(D.ralenti?p.D.dr:p.D.d):0,chanceRiposte:p.D?p.D.c:0,nombreRiposte:p.D?p.D.n:0,
    tue:somme(e=>+(e.pvD<=0)),mort:somme(e=>+(e.pvA<=0)),pvMoyenAttaquant:mA,pvMoyenDefenseur:mD,
    degatsMoyensInfliges:initD-mD,degatsMoyensSubis:A.pv-mA,
    empoisonne:somme(e=>+(e.poisonD&&e.pvD>0)),empoisonneA:somme(e=>+(e.poisonA&&e.pvA>0)),
    partInfligee:(initD-mD)/D.pvMax,partSubie:(A.pv-mA)/A.pvMax};
}
/* Intérêt d'un échange : part de vie prise moins part de vie perdue, une mort pesant plus lourd. */
const interet=r=>r.partInfligee+.5*r.tue+.1*r.empoisonne-r.partSubie-.5*r.mort-.1*r.empoisonneA;

/* Le défenseur prend l'arme de même portée qui lui est la plus favorable (approche du choix du jeu). */
function choisirRiposte(A,D,arme,o,pvD){
  const l=D.attaques.filter(w=>w.portee===arme.portee&&w.nombre>0);
  return l.length?l.map(w=>bilan(A,D,arme,w,o,pvD)).reduce((x,y)=>interet(y)<interet(x)?y:x):bilan(A,D,arme,null,o,pvD);
}
/* o : {arme, riposte, bonusHeure, dos}. Sans arme, la plus avantageuse est retenue. */
function combat(A,D,o={},pvD){
  const un=w=>o.riposte!==undefined?bilan(A,D,w,o.riposte,o,pvD):choisirRiposte(A,D,w,o,pvD);
  if(o.arme) return un(o.arme);
  if(!A.attaques.length) return null;
  return A.attaques.map(un).reduce((x,y)=>interet(y)>interet(x)?y:x);
}
/* Attaques successives sur la même cible pendant un tour. */
function enchainer(liste,D,o={}){
  let dist=[[D.pv,1]],mort=0; const r=[];
  for(const A of liste){
    if(!dist.length){r.push({tueCumule:mort});continue;}
    const total=dist.reduce((s,x)=>s+x[1],0),b=combat(A,D,o,dist.map(([v,q])=>[v,q/total]));
    const m=new Map(); for(const e of b.etats) if(e.pvD>0) m.set(e.pvD,(m.get(e.pvD)||0)+e.p*total);
    mort+=b.tue*total; dist=[...m]; r.push({...b,tueIci:b.tue*total,tueCumule:mort});
  }
  return r;
}
/* Un tirage au sort, pour contrôler le calcul exact. */
function tirage(p,alea){
  let e=[p.pvA,p.pvD,+p.lentA,+p.lentD,0,0];
  for(const c of ordre(p)){ if(e[0]<=0||e[1]<=0) break; if(alea()<p[c].c) e=touche(p,e,c); }
  return {pvA:e[0],pvD:e[1]};
}
/* Effets réels du jeu que le calcul ne couvre pas : à afficher, jamais à taire. */
function limites(A,D,arme,riposte){
  const l=[];
  if(peut(A,'diversion')) l.push('La diversion (−20 points de chance de toucher pour la cible encerclée) n’est pas comptée.');
  if(a(arme,'stun')||a(riposte,'stun')) l.push('L’étourdissement supprime la zone de contrôle : effet non chiffré.');
  if(a(arme,'plague')) l.push('La peste crée un cadavre ambulant si la cible meurt : gain non chiffré.');
  if(peut(A,'illumination')||peut(D,'illumination')) l.push('L’illumination change l’heure autour de l’unité : choisis l’heure en conséquence.');
  if(arme&&a(arme,'poison')) l.push('Le poison retire aussi 8 PV par tour ensuite, hors de ce calcul.');
  return l;
}
racine.Combat={detail,derouler,creer,degats,chance,resistance,arrondir,bonusAlignement,xpMort,combat,enchainer,tirage,limites,interet,a,peut};
if(typeof module!=='undefined') module.exports=racine.Combat;
})(typeof window!=='undefined'?window:globalThis);
