/* Emballe une partie lue par partie.js en une courte suite de chiffres pour un QR code, et la rouvre.
   Les deux appareils ont les mêmes listes (unités, traits, terrains, campagnes) : on n'envoie que des numéros,
   serrés par un codeur arithmétique adaptatif (principe du « range coder » de LZMA). */
(function(racine){
'use strict';
const W=racine.WESNOTH,P=racine.Partie,T=racine.Tour,C=racine.Combat,U=W.unites,CASES=racine.CASES;
const FORMAT='2',a=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),HAUT=2**32,PAS=4;
const erreur=m=>{throw new Error(m);},ABIME='Ce code est incomplet ou abîmé. Scanne-le de nouveau.';

/* ---------- codeur : la même suite d'appels écrit ou relit ---------- */
class Codeur{
  constructor(octets){this.lu=octets;this.m=new Map();this.plage=HAUT-1;
    if(octets){this.i=0;this.code=0;for(let j=0;j<4;j++)this.code=this.code*256+this.octet();}
    else{this.bas=0;this.cache=0;this.attente=0;this.debut=true;this.s=[];}}
  octet(){return this.i<this.lu.length?this.lu[this.i++]:(this.i++,0);}
  pousser(){
    if(this.bas<0xFF000000||this.bas>=HAUT){const r=this.bas>=HAUT?1:0;if(!this.debut)this.s.push((this.cache+r)&255);this.debut=false;for(;this.attente;this.attente--)this.s.push((255+r)&255);this.cache=Math.floor(this.bas/0x1000000)&255;}
    else this.attente++;
    this.bas=(this.bas%0x1000000)*256;
  }
  coder(v,borne){
    if(this.lu){const un=this.code>=borne;if(un){this.code-=borne;this.plage-=borne;}else this.plage=borne;v=un?1:0;}
    else if(v){this.bas+=borne;this.plage-=borne;}else this.plage=borne;
    while(this.plage<0x1000000){this.plage*=256;if(this.lu)this.code=this.code*256+this.octet();else this.pousser();}
    return v;
  }
  bit(ctx,v){
    let p=this.m.get(ctx);if(p===undefined)p=2048; // probabilité du 0, sur 4096
    v=this.coder(v?1:0,Math.floor(this.plage/4096)*p);this.m.set(ctx,v?p-(p>>PAS):p+((4096-p)>>PAS));return v;
  }
  brut(v,n){let r=0;for(let i=n-1;i>=0;i--)r=r*2+this.coder(Math.floor((v||0)/2**i)%2,Math.floor(this.plage/2));return r;}
  arbre(ctx,v,n){let r=1;for(let i=n-1;i>=0;i--)r=r*2+this.bit(ctx+':'+r,(v>>i)&1);return r-2**n;}
  /* Entier positif quelconque : sa longueur s'apprend, ses bits sont bruts. */
  nombre(ctx,v){v=Math.max(0,Math.trunc(v||0))+1;let n=this.lu?0:Math.floor(Math.log2(v));let i=0;while(this.bit(ctx+'l'+i,i<n)){if(++i>40)erreur(ABIME);}return (2**i+this.brut(v-2**i,i))-1;}
  /* Entier attendu entre 0 et max. */
  borne(ctx,v,max){if(this.bit(ctx+'+',v>max))return max+1+this.nombre(ctx+'n',v-max-1);return this.brut(v,Math.ceil(Math.log2(max+1)));}
  texte(ctx,v){
    const o=this.lu?[]:[...new TextEncoder().encode(v||'')].slice(0,60),n=this.nombre(ctx+'t',o.length);if(n>60)erreur(ABIME);
    for(let i=0;i<n;i++)o[i]=this.arbre(ctx+(i?'s':'d'),o[i],8);
    return this.lu?new TextDecoder().decode(Uint8Array.from(o)):v;
  }
  finir(){
    // la valeur de l'intervalle qui se termine par le plus de zéros : ils ne sont pas écrits
    const h=this.bas+this.plage-1;for(let b=2**31;b>=1;b/=2){const x=Math.floor(h/b)*b;if(x>=this.bas){this.bas=x;break;}}
    for(let i=0;i<5;i++)this.pousser();
    while(this.s.length&&!this.s.at(-1))this.s.pop();
    return this.s;
  }
}

/* ---------- listes communes ---------- */
const IDS=Object.keys(U).sort(),TRAITS=Object.keys(W.traits).sort(),CAMP=Object.keys(W.campagnes).sort();
let sols=null;
/* Toutes les sortes de cases différentes pour le calcul, chacune avec un code qui la représente. */
function solsConnus(){
  if(sols)return sols;
  const l=Object.keys(CASES).sort(),bases=l.filter(c=>c[0]!=='^'),hauts=l.filter(c=>c[0]==='^'),n=new Map(),codes=[];
  const voir=c=>{const d=P.terrainsDe(c),m=P.terrainsDe(c,1);if(!Array.isArray(d)||!Array.isArray(m))return;const k=JSON.stringify([d,m]);if(!n.has(k)){n.set(k,codes.length);codes.push(c);}};
  bases.forEach(voir);bases.forEach(b=>hauts.forEach(h=>voir(b+h)));
  sols={n,codes};return sols;
}
const sol=c=>{if(!c)return -1;const k=solsConnus().n.get(JSON.stringify([P.terrainsDe(c),P.terrainsDe(c,1)]));return k===undefined?-1:k;};
const somme=l=>{let h=2166136261;for(const b of l){h=Math.imul(h^b,16777619)>>>0;}return (h^(h>>>16))&0xFFFF;};
let empreinte=null;
const listes=()=>empreinte===null?(empreinte=somme(new TextEncoder().encode([IDS,TRAITS,CAMP,solsConnus().codes].join('|')))&0xFFF):empreinte;
const AMORCE='Thorin Durstorn Glinar Aldrin Naglur Dulcatir Pelmasol Baldring Gomrul Karadol Trilas Elandir Morgal Dernuil Galdrad';

/* Cases nécessaires : un chemin vers chaque case d'attaque, puis un par ennemi capable d'y revenir. */
function casesUtiles(p){
  const s=new Set([...p.moi,...p.allies,...p.ennemis].map(u=>u.x+','+u.y)),cles=(x,y)=>T.voisines(x,y).map(v=>v.join()),cibles=new Set();
  const suivre=(parents,q)=>{for(;q!==undefined&&!s.has('!'+q);q=parents.get(q))s.add(q);};
  const connus=p.ennemis.filter(e=>a(U,e.id)),bords=new Set(connus.flatMap(e=>cles(e.x,e.y)));
  for(const u of p.moi)if(a(U,u.id)){const par=new Map(),po=T.portee(p,u,u.mouvement||0,par);for(const q of po.keys())if(bords.has(q)){cibles.add(q);suivre(par,q);}}
  for(const e of connus){const par=new Map(),po=T.portee(p,e,C.creer(U[e.id],{traits:e.traits}).pm,par);
    for(const q of cibles){const l=cles(...q.split(',').map(Number)).filter(v=>po.has(v));if(l.length)suivre(par,l.find(v=>s.has(v))||l[0]);}}
  return s;
}

const DRAPEAUX=['chef','poison','ralenti','epuisee','modifiee'];
/* Une unité ; « quoi » : m(oi), r(appel), e(nnemi), l(allié). */
function unite(c,u,quoi,o){
  u=u||{};const vue=quoi!=='r',r={};
  // type : souvent le même que celui d'une unité déjà passée
  let k=o.types.indexOf(u.id);
  if(c.bit('deja'+quoi,k>=0)){k=c.arbre('type'+quoi,k,5);r.id=o.types[k];if(r.id===undefined)erreur(ABIME);}
  else{const i=IDS.indexOf(u.id);r.id=c.bit('hors',i<0)?c.texte('id',u.id):IDS[c.brut(i,9)];if(!r.id||(!a(U,r.id)&&r.id in {}))erreur(ABIME);if(o.types.length<32)o.types.push(r.id);}
  const b=a(U,r.id)?U[r.id]:null;
  r.nom=o.noms&&(quoi==='m'||quoi==='r')?c.texte('nom',u.nom):'';
  r.traits=TRAITS.filter(t=>c.bit('trait'+(quoi==='e'?'e'+(b?b.race:''):'m')+t,(u.traits||[]).includes(t)));
  // l'ordre des traits change parfois les PV d'un point, par les arrondis
  for(let n=r.traits.length,l=r.traits,q=u.traits||[],j=0;j<n-1;j++){const m=l.slice(j),v=c.brut(Math.max(0,m.indexOf(q.filter(x=>TRAITS.includes(x))[j])),Math.ceil(Math.log2(m.length)));if(v>=m.length)erreur(ABIME);l.splice(j,0,l.splice(j+v,1)[0]);}
  const i=b?C.creer(b,{traits:r.traits}):{pvMax:60,xpMax:60,pm:5};
  r.pvMax=c.bit('pvm',u.pvMax&&u.pvMax!==i.pvMax)?c.nombre('pvmn',u.pvMax):null;r.xpMax=c.bit('xpm',u.xpMax&&u.xpMax!==i.xpMax)?c.nombre('xpmn',u.xpMax):null;
  const pm=r.pvMax||i.pvMax;r.pv=c.bit('plein'+quoi,u.pv===pm)?pm:c.borne('pv',u.pv,pm);
  r.xp=quoi==='m'||quoi==='r'?c.borne('xp',u.xp,r.xpMax||i.xpMax):0;
  r.mouvement=quoi==='m'?(c.bit('pm',u.mouvement===i.pm)?i.pm:c.nombre('pmn',u.mouvement)):0;
  for(const d of DRAPEAUX)if(c.bit(d+quoi,!!u[d]))r[d]=true;
  if(vue){r.x=c.brut(u.x,o.bx);r.y=c.brut(u.y,o.by);if(!r.x||!r.y||r.x>=o.large||r.y>=o.haut)erreur(ABIME);}
  return r;
}
/* Écrit p dans c, ou relit une partie depuis c : un seul texte pour les deux sens. */
function passer(c,p,niveau){
  const lire=!!c.lu;p=p||{};const r={},h=p.heure,camp=CAMP.indexOf(p.campagne);
  if(c.brut(listes(),12)!==listes())erreur('Ce code vient d’une autre version du carnet. Mets les deux appareils à jour, puis recommence.');
  niveau=c.brut(niveau,2);
  r.campagne=c.bit('c',camp>=0)?CAMP[c.brut(camp,6)]:c.texte('id',p.campagne);r.campagne=r.campagne||'';
  const K=a(W.campagnes,r.campagne)?W.campagnes[r.campagne]:null;
  r.nomCampagne=K&&c.bit('cn',p.nomCampagne===K.nom)?K.nom:c.texte('id',p.nomCampagne);
  const sc=K?K.scenarios:[],s=sc.findIndex(x=>x.id===p.scenario),S=c.bit('s',s>=0)?sc[c.brut(s,6)]||erreur(ABIME):null;
  r.scenario=S?S.id:c.texte('id',p.scenario);r.nomScenario=S&&c.bit('sn',p.nomScenario===S.nom)?S.nom:c.texte('id',p.nomScenario);r.difficulte='';
  r.tour=c.nombre('n',p.tour);r.tours=c.nombre('n',p.tours>0?p.tours:0);r.or=c.nombre('n',p.or);r.villages=c.nombre('n',p.villages);
  const t=h?W.heures.findIndex(x=>x.id===h.id&&x.bonus===h.bonus):-1;
  if(!c.bit('h',!!h))r.heure=null;else if(c.bit('hc',t>=0)){const x=W.heures[c.brut(t,3)]||erreur(ABIME);r.heure={id:x.id,nom:'',bonus:x.bonus};}
  else{const id=c.texte('id',h&&h.id),neg=c.bit('hs',h&&h.bonus<0),n=c.nombre('n',h&&Math.abs(h.bonus));r.heure={id,nom:'',bonus:neg?-n:n};}
  r.zones=!!c.bit('z',p.zones);r.date=c.brut(Math.max(0,Math.floor((p.date||0)/60000)-29000000),24)*60000+29000000*60000;r.fichier='partie passée par QR code';
  // dimensions, unités
  const tous=lire?[]:[...p.moi,...p.ennemis,...p.allies],o={types:[],noms:niveau===0};
  o.large=c.nombre('dim',p.carte?p.carte[0].length:Math.max(1,...tous.map(u=>u.x+1)));o.haut=c.nombre('dim',p.carte?p.carte.length:Math.max(1,...tous.map(u=>u.y+1)));
  if(o.large>400||o.haut>400||o.large<1||o.haut<1)erreur(ABIME);o.bx=Math.ceil(Math.log2(o.large));o.by=Math.ceil(Math.log2(o.haut));
  if(o.noms)for(const m of AMORCE.split(' ')){const e=new TextEncoder().encode(m);amorcer(c,e);}
  for(const [nom,q] of [['moi','m'],['rappel','r'],['ennemis','e'],['allies','l']]){
    const l=lire?[]:q==='r'&&niveau?[]:p[nom],n=c.nombre('nb',l.length);if(n>200)erreur(ABIME);r[nom]=Array.from({length:n},(_,i)=>unite(c,l[i],q,o));
  }
  // carte : la case est-elle utile, puis sa sorte, devinée d'après ses voisines
  if(c.bit('carte',niveau<2&&!!p.carte)){
    const u=lire?null:casesUtiles(p),pal=[],g=Array.from({length:o.haut},()=>Array(o.large).fill(-1)),occ=new Set([...r.moi,...r.ennemis,...r.allies].map(x=>x.x+','+x.y));
    const haut=(x,y)=>y>0?g[y-1][x]:-1,gauche=(x,y)=>x>0?g[y][x-1]:-1,hd=(x,y)=>y>0&&x+1<o.large?g[y-1][x+1]:-1,hg=(x,y)=>y>0&&x>0?g[y-1][x-1]:-1;
    const signe=x=>x>=0?1:0;let depuis=0;
    for(let y=0;y<o.haut;y++){
      let reste=lire?0:[...Array(o.large).keys()].some(x=>u.has(x+','+y)&&sol(p.carte[y][x])>=0)||[...occ].some(k=>+k.split(',')[1]===y);
      if(!c.bit('ligne'+signe(depuis-1),reste)){depuis=0;continue;}depuis=1;
      for(let x=0;x<o.large;x++){
        let v=lire?-1:u.has(x+','+y)?sol(p.carte[y][x]):-1;const la=occ.has(x+','+y);
        if(!c.bit('utile'+(la?'u':''+signe(haut(x,y))+signe(gauche(x,y))+signe(hd(x,y))+signe(hg(x,y))),v>=0))continue;
        const vois=gauche(x,y)>=0?gauche(x,y):haut(x,y)>=0?haut(x,y):hg(x,y)>=0?hg(x,y):hd(x,y),i=pal.indexOf(v);
        let j;if(vois>=0&&c.bit('pareil',vois===i))j=vois;
        else if(c.bit('neuf',i<0)){j=pal.length;const q=c.brut(v,11);if(!solsConnus().codes[q]||j>31)erreur(ABIME);pal.push(q);}
        else{j=c.arbre('sol',i,5);if(j>=pal.length)erreur(ABIME);}
        g[y][x]=j;
      }
    }
    r.carte=g.map(l=>l.map(j=>j<0?'':solsConnus().codes[pal[j]]));
  }
  for(const u of [...r.moi,...r.ennemis,...r.allies])u.case=r.carte?r.carte[u.y][u.x]:'';
  return r;
}
/* Habitue le modèle aux lettres des noms du jeu, à l'identique des deux côtés. */
function amorcer(c,o){
  const f=(ctx,v)=>{let r=1;for(let i=7;i>=0;i--){const b=(v>>i)&1,k=ctx+':'+r,p=c.m.has(k)?c.m.get(k):2048;c.m.set(k,b?p-(p>>PAS):p+((4096-p)>>PAS));r=r*2+b;}};
  o.forEach((b,i)=>f(i?'noms':'nomd',b));
}

/* Octets ↔ chiffres : 7 octets tiennent dans 17 chiffres. Le QR code range trois chiffres dans 10 bits, presque sans perte. */
const LONG=[0,3,5,8,10,13,15,17];
function enChiffres(o){let r='';for(let i=0;i<o.length;i+=7){const m=o.slice(i,i+7);let v=0n;for(const b of m)v=v*256n+BigInt(b);r+=v.toString().padStart(LONG[m.length],'0');}return r;}
function enOctets(t){
  const r=[];if(!/^\d*$/.test(t))return null;
  for(let i=0;i<t.length;i+=17){const m=t.slice(i,i+17),n=LONG.indexOf(m.length);if(n<0)return null;let v=BigInt(m);const o=[];for(let j=0;j<n;j++){o.unshift(Number(v%256n));v/=256n;}if(v)return null;r.push(...o);}
  return Uint8Array.from(r);
}
function emballer(p,niveau=0){
  const c=new Codeur();passer(c,p,niveau);const o=c.finir(),s=somme(o);
  return FORMAT+enChiffres(Uint8Array.from([s>>8,s&255,...o]));
}
/* Le lien peut venir de n'importe où : somme de contrôle, puis chaque valeur est bornée ou tirée d'une liste. */
function deballer(chiffres){
  const c=String(chiffres).trim();if(!/^\d{20,9000}$/.test(c))erreur('Ce code ne contient pas une partie.');
  if(c[0]!==FORMAT)erreur('Ce code vient d’une autre version du carnet. Mets les deux appareils à jour, puis recommence.');
  const o=enOctets(c.slice(1));if(!o||o.length<4||somme(o.slice(2))!==o[0]*256+o[1])erreur(ABIME);
  return passer(new Codeur(o.slice(2)));
}
/* Le QR code d'une partie, allégé seulement s'il devenait trop dense pour un téléphone. */
function code(p,site,max=17){
  const faire=(niveau,m)=>{const c=emballer(p,niveau),q=racine.QR.creer(site+'#/recevoir/',c);return q&&q.version<=m?{...q,niveau,chiffres:c}:null;};
  return faire(0,max)||faire(1,max)||faire(2,max)||faire(2,25);
}
racine.Passage={enChiffres,enOctets,emballer,deballer,code,casesUtiles,Codeur};
})(typeof window!=='undefined'?window:globalThis);
