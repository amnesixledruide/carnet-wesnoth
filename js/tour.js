/* Les attaques possibles ce tour-ci, d'après une partie lue par partie.js. Aucun accès à la page. */
(function(racine){
'use strict';
const W=racine.WESNOTH,C=racine.Combat,P=racine.Partie,U=W.unites;
const k=(x,y)=>x+','+y,peut=(u,id)=>!!U[u.id]&&U[u.id].capacites.some(c=>c.id===id);
/* Les six voisines, dans l'ordre du tour : la case d'en face est à trois crans. Les colonnes paires sont plus basses d'une demi-case. */
const voisines=(x,y)=>x%2?[[x,y-1],[x+1,y-1],[x+1,y],[x,y+1],[x-1,y],[x-1,y-1]]:[[x,y-1],[x+1,y],[x+1,y+1],[x,y+1],[x-1,y+1],[x-1,y]];

function cout(u,code){
  const t=P.terrainsDe(code,1);if(!t)return 99;
  const l=t.slice(1).map(x=>U[u.id].dep[x]===undefined?99:U[u.id].dep[x]);
  return t[0]==='-'?Math.max(...l):Math.min(...l);
}
/* Cases où l'unité peut finir : Map « x,y » → mouvement restant. « parents », facultatif, reçoit la case précédente de chaque chemin. Seules les cases découvertes comptent. */
function portee(p,u,mouvement,parents){
  const eux=p.ennemis.includes(u),amis=eux?p.ennemis:[...p.moi,...p.allies],contre=eux?[...p.moi,...p.allies]:p.ennemis;
  const bloque=new Set(contre.map(e=>k(e.x,e.y))),occupe=new Set(amis.filter(a=>a!==u).map(a=>k(a.x,a.y))),zone=new Set();
  if(!peut(u,'skirmisher'))for(const e of contre)if(!U[e.id]||U[e.id].niveau>0)voisines(e.x,e.y).forEach(([x,y])=>zone.add(k(x,y)));
  const reste=new Map([[k(u.x,u.y),mouvement]]),file=[[u.x,u.y,mouvement]];
  while(file.length){
    file.sort((a,b)=>a[2]-b[2]);const [x,y,m]=file.pop();if(m<reste.get(k(x,y))||m<=0)continue;
    for(const [a,b] of voisines(x,y)){
      const c=(p.carte[b]||[])[a],q=k(a,b);if(!c||bloque.has(q)||a<1||b<1||a>=p.carte[0].length-1||b>=p.carte.length-1)continue;
      const prix=cout(u,c)*(u.ralenti?2:1);if(prix>m)continue;
      const r=zone.has(q)?0:m-prix;if(r>(reste.has(q)?reste.get(q):-1)){reste.set(q,r);file.push([a,b,r]);if(parents)parents.set(q,k(x,y));}
    }
  }
  occupe.forEach(q=>reste.delete(q));return reste;
}
/* Meilleur commandement voisin : 25 % par niveau d'écart. */
function commandement(u,x,y,amis){
  return Math.max(0,...amis.filter(a=>a!==u&&peut(a,'leadership')&&P.distance(a,{x,y})===1).map(a=>25*(U[a.id].niveau-U[u.id].niveau)));
}
const enJeu=(u,code,chef)=>C.creer(U[u.id],{traits:u.traits,pv:u.pv,terrain:P.terrainPour(U[u.id],code)||'flat',ralenti:u.ralenti,commandement:chef});
/* Prépare le combat de u contre e depuis la case (x,y). */
function situation(p,u,e,x,y){
  const n=voisines(e.x,e.y),i=n.findIndex(([a,b])=>a===x&&b===y),[fx,fy]=n[(i+3)%6];
  const chef=commandement(u,x,y,[...p.moi,...p.allies]),chefEnnemi=commandement(e,e.x,e.y,p.ennemis);
  const dos=[...p.moi,...p.allies].some(a=>a!==u&&a.x===fx&&a.y===fy);
  return {A:enJeu(u,p.carte[y][x],chef),D:enJeu(e,e.case,chefEnnemi),chef,chefEnnemi,dos,o:{bonusHeure:p.heure?p.heure.bonus:0,dos}};
}
/* Note d'une attaque : l'échange de PV d'abord, puis ce qu'il change pour la suite. C'est un jugement, pas une règle du jeu. */
const POIDS={chef:1,niveau:.25,village:.04,menace:.02};
function noter(p,u,e,s,r,menaces,village){
  const b=U[u.id],max=u.xpMax||s.A.xpMax,manque=max-u.xp,nv=U[e.id].niveau,monte=u.xp>0||max>0?(manque<=nv?1-r.mort:manque<=C.xpMort(nv)?r.tue:0):0;
  return C.interet(r)-(u.chef?POIDS.chef*r.mort:0)+(b.evolutions.length?POIDS.niveau*monte:0)+(village?POIDS.village:0)
    -menaces*POIDS.menace*(1.5-Math.max(0,r.pvMoyenAttaquant)/s.A.pvMax)*(u.chef?2:1);
}
function raisons(u,e,s,r,menaces,village,code){
  const l=[],g=[],pc=x=>Math.round(x*100)+' %',def=s.A.def[s.A.terrain],res=C.resistance(s.D,r.arme.type,true),max=u.xpMax||s.A.xpMax,manque=max-u.xp,nv=U[e.id].niveau,evolue=U[u.id].evolutions.length>0;
  if(r.tue>=.5)l.push('Tu as au moins une chance sur deux de tuer la cible.');else if(e.pv/s.D.pvMax<.4)l.push(`La cible est déjà bien blessée : ${e.pv} PV sur ${s.D.pvMax}.`);
  if(!r.riposte)l.push(`La cible ne peut pas riposter ${r.arme.portee==='melee'?'en mêlée':'à distance'}.`);
  if(res<=-10)l.push(`La cible craint les dégâts de type ${W.types[r.arme.type]}.`);else if(res>=20)g.push(`La cible résiste aux dégâts de type ${W.types[r.arme.type]} (${res} %).`);
  if(evolue&&manque<=nv)l.push('Ce combat suffit à faire monter ton unité de niveau.');else if(evolue&&manque<=C.xpMort(nv)&&r.tue>=.05)l.push('Un coup fatal fait monter ton unité de niveau.');
  if(s.chef)l.push(`Un chef à côté aide ton unité : +${s.chef} %.`);
  if(s.dos&&C.a(r.arme,'backstab'))l.push('Un allié est derrière la cible : dégâts doublés.');
  if(village)l.push('Ta case est un village : 8 PV rendus au prochain tour.');
  if(r.riposte&&def>=60)l.push(`Ta case te protège bien : défense ${def} %.`);else if(r.riposte&&def<=30)g.push(`Ta case te protège mal : défense ${def} %.`);
  if(s.chefEnnemi)g.push(`Un chef ennemi renforce la riposte : +${s.chefEnnemi} %.`);
  if(r.mort>=.1)g.push(u.chef?`C’est ton chef, et il risque de mourir (${pc(r.mort)}).`:`Risque sérieux de le perdre (${pc(r.mort)}).`);
  if(menaces>=3)g.push(`${menaces} ennemis visibles pourront ensuite l’attaquer sur cette case.`);
  return {pour:l,contre:g};
}
/* Toutes les attaques possibles : la meilleure case pour chaque couple unité / cible, de la mieux notée à la moins bonne. */
function attaques(p){
  const connus=p.ennemis.filter(e=>U[e.id]),menace=new Map();
  for(const e of connus)for(const q of portee(p,e,C.creer(U[e.id],{traits:e.traits}).pm).keys()){if(!menace.has(q))menace.set(q,new Set());menace.get(q).add(e);}
  const menaces=(x,y)=>{const s=new Set();for(const [a,b] of voisines(x,y))for(const e of menace.get(k(a,b))||[])s.add(e);return s;};
  const l=[];
  for(const u of p.moi){
    if(!U[u.id]||u.epuisee||!U[u.id].attaques.length)continue;
    const cases=portee(p,u,u.mouvement||0);
    for(const e of connus){
      const choix=[],vus=new Map();
      for(const [x,y] of voisines(e.x,e.y)){
        if(!cases.has(k(x,y)))continue;
        const s=situation(p,u,e,x,y),cle=[s.A.terrain,s.chef,s.dos].join();let r=vus.get(cle);
        if(!r){r=s.A.attaques.map(w=>C.combat(s.A,s.D,{...s.o,arme:w})).reduce((a,b)=>C.interet(b)>C.interet(a)?b:a);vus.set(cle,r);}
        const code=p.carte[y][x],village=(P.terrainsDe(code)||[]).includes('village'),m=menaces(x,y);
        // l'ennemi visé ne compte plus comme menace s'il meurt
        const n=m.size-(m.has(e)?r.tue:0);
        choix.push({u,e,x,y,s,r,menaces:Math.round(n),village,bouge:x!==u.x||y!==u.y,note:noter(p,u,e,s,r,n,village)});
      }
      if(!choix.length)continue;
      choix.sort((a,b)=>b.note-a.note);const m=choix[0];l.push({...m,...raisons(u,e,m.s,m.r,m.menaces,m.village,p.carte[m.y][m.x]),cases:choix});
    }
  }
  return l.sort((a,b)=>b.note-a.note);
}
/* Une unité n'attaque qu'une fois : sa meilleure attaque, avec ses autres cibles possibles. */
function parUnite(liste){
  const m=new Map();for(const a of liste){if(m.has(a.u))m.get(a.u).autres.push(a);else m.set(a.u,{...a,autres:[]});}
  return [...m.values()];
}
/* Enchaîne les attaques d'un plan : la cible garde les PV laissés par les précédentes. */
function enchainer(etapes){
  let dist=[[etapes[0].e.pv,1]],tue=0;const r=[];
  for(const a of etapes){
    const reste=dist.reduce((s,x)=>s+x[1],0);if(reste<1e-9)break;
    const b=a.s.A.attaques.map(w=>C.combat(a.s.A,a.s.D,{...a.s.o,arme:w},dist.map(([v,q])=>[v,q/reste]))).reduce((x,y)=>C.interet(y)>C.interet(x)?y:x),m=new Map();
    for(const e of b.etats)if(e.pvD>0)m.set(e.pvD,(m.get(e.pvD)||0)+e.p*reste);
    tue+=b.tue*reste;dist=[...m];r.push({...a,arme:b.arme,utile:reste,tueIci:b.tue*reste,mortIci:b.mort*reste,subi:b.partSubie*reste,tueCumule:tue});
  }
  return r;
}
/* À deux ou trois sur la même cible : le meilleur ordre, quand s'y mettre à plusieurs change vraiment l'issue. */
function plans(liste){
  const parCible=new Map();for(const a of liste){if(!parCible.has(a.e))parCible.set(a.e,[]);parCible.get(a.e).push(a);}
  const sortie=[];
  for(const [e,l] of parCible){
    const forts=[...l].sort((a,b)=>b.r.degatsMoyensInfliges-a.r.degatsMoyensInfliges||b.note-a.note).slice(0,5),seul=Math.max(...l.map(a=>a.r.tue));let mieux=null;
    const essayer=(pris,cases)=>{
      if(pris.length>1){const r=enchainer(pris),d=r.at(-1),monte=x=>{const m=(x.u.xpMax||x.s.A.xpMax)-x.u.xp;return U[x.u.id].evolutions.length&&m<=C.xpMort(U[e.id].niveau)?x.tueIci:0;};
        const note=d.tueCumule-r.reduce((s,x)=>s+x.mortIci*(x.u.chef?2:.8)+x.subi*.4-.25*monte(x),0)-.08*(pris.length-2);
        if(!mieux||note>mieux.note)mieux={e,etapes:r,note,tue:d.tueCumule};}
      if(pris.length===3)return;
      for(const a of forts){if(pris.some(x=>x.u===a.u))continue;const c=a.cases.find(x=>!cases.has(k(x.x,x.y)));if(c)essayer([...pris,c],new Set([...cases,k(c.x,c.y)]));}
    };
    essayer([],new Set());
    if(mieux&&mieux.tue>=.4&&mieux.tue-seul>=.1&&mieux.note>0)sortie.push({...mieux,seul});
  }
  return sortie.sort((a,b)=>b.note-a.note);
}
racine.Tour={parUnite,voisines,portee,cout,commandement,situation,attaques,plans,enchainer,POIDS};
})(typeof window!=='undefined'?window:globalThis);
