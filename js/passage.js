/* Emballe une partie lue par partie.js en une suite de chiffres assez courte pour un QR code, et la rouvre. */
(function(racine){
'use strict';
const W=racine.WESNOTH,P=racine.Partie,T=racine.Tour,U=W.unites;
const FORMAT='1',LIMITE=200000,a=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

/* Seules les cases atteignables ce tour, ou occupées, servent au classement des attaques. */
function casesUtiles(p){
  const s=new Set(),tous=[...p.moi,...p.allies,...p.ennemis];tous.forEach(u=>s.add(u.x+','+u.y));
  // sans les alliés dans la liste, leurs cases restent dans la portée : on les traverse
  for(const u of tous)if(a(U,u.id)){const eux=p.ennemis.includes(u),q=eux?{...p,ennemis:p.ennemis.filter(e=>e===u)}:{...p,moi:[u],allies:[]};
    const pm=eux?racine.Combat.creer(U[u.id],{traits:u.traits}).pm:u.mouvement||0;for(const k of T.portee(q,u,pm).keys())s.add(k);}
  return s;
}
const CHAMPS=['id','nom','pv','pvMax','xp','xpMax','x','y','mouvement'],DRAPEAUX=['chef','poison','ralenti','epuisee','modifiee'];
/* niveau 0 : tout ; 1 : sans les noms propres ni le rappel ; 2 : sans la carte non plus. */
function texte(p,niveau=0){
  const l=[p.moi,niveau?[]:p.rappel,p.ennemis,p.allies],u=l.flat(),col=k=>u.map(x=>k==='nom'&&niveau?'':x[k]||0);
  let carte=0;
  if(p.carte&&niveau<2){
    const utiles=casesUtiles(p),codes=[''],vus=new Map();
    const signe=(c,x,y)=>{if(!c||!utiles.has(x+','+y))return '0';const k=JSON.stringify([P.terrainsDe(c),P.terrainsDe(c,1)]);if(!vus.has(k)){vus.set(k,codes.length);codes.push(c);}return String.fromCharCode(48+vus.get(k));};
    const lignes=p.carte.map((r,y)=>r.map((c,x)=>signe(c,x,y)).join('').replace(/0+$/,''));carte=[p.carte[0].length,codes,lignes.join('!')];
  }
  return JSON.stringify([[p.campagne,p.nomCampagne,p.difficulte,p.scenario,p.nomScenario,p.tour,p.tours,p.heure?[p.heure.id,p.heure.bonus]:0,p.zones?1:0,p.or,p.villages,p.fichier,p.date],
    l.map(x=>x.length),CHAMPS.map(col),u.map(x=>x.traits.join(' ')),u.map(x=>DRAPEAUX.reduce((s,d,i)=>s+(x[d]?1<<i:0),0)),carte]);
}
/* Le lien peut venir de n'importe où : chaque valeur est vérifiée. */
function lire(t){
  const mauvais=()=>{throw new Error('Ce code ne contient pas une partie lisible.');};
  let d;try{d=JSON.parse(t);}catch(e){mauvais();}
  const n=v=>Number.isFinite(v)?Math.max(-1e15,Math.min(1e15,Math.trunc(v))):0,s=v=>typeof v==='string'?v.slice(0,200):'';
  if(!Array.isArray(d)||d.length!==6||!d.slice(0,5).every(Array.isArray)||d[2].length!==CHAMPS.length||!d[2].every(Array.isArray))mauvais();
  const [g,tailles,cols,traits,drap,c]=d,nb=tailles.reduce((x,y)=>x+n(y),0);if(tailles.length!==4||tailles.some(x=>n(x)<0)||nb>400||cols.some(x=>x.length!==nb))mauvais();
  let carte=null;
  if(Array.isArray(c)){
    const large=n(c[0]),codes=Array.isArray(c[1])?c[1].map(s):[],lignes=s2(c[2]).split('!');if(large<1||large>400||lignes.length>400)mauvais();
    carte=lignes.map(l=>Array.from({length:large},(_,x)=>{const k=codes[l.charCodeAt(x)-48];return k&&Array.isArray(P.terrainsDe(k))?k:'';}));
  }
  function s2(v){return typeof v==='string'?v:'';}
  const unites=Array.from({length:nb},(_,i)=>{
    const o={};CHAMPS.forEach((k,j)=>{const v=cols[j][i];o[k]=j<2?s(v):n(v);});
    if(!o.id||(!a(U,o.id)&&o.id in {}))mauvais();
    for(const k of ['pvMax','xpMax'])if(!o[k])o[k]=null;
    o.traits=s(traits[i]).split(' ').filter(x=>a(W.traits,x));DRAPEAUX.forEach((k,j)=>{if(n(drap[i])>>j&1)o[k]=true;});
    if(o.x>0&&o.y>0)o.case=carte&&carte[o.y]&&carte[o.y][o.x]||'';else{delete o.x;delete o.y;}
    return o;
  });
  let k=0;const prendre=i=>unites.slice(k,k+=n(tailles[i])),[moi,rappel,ennemis,allies]=[0,1,2,3].map(prendre);
  if([...moi,...ennemis,...allies].some(u=>!u.x||(carte&&(u.y>=carte.length||u.x>=carte[0].length))))mauvais();
  return {...(carte?{carte}:{}),campagne:s(g[0]),nomCampagne:s(g[1]),difficulte:s(g[2]),scenario:s(g[3]),nomScenario:s(g[4]),tour:n(g[5]),tours:n(g[6]),
    heure:Array.isArray(g[7])?{id:s(g[7][0]),nom:'',bonus:n(g[7][1])}:null,zones:!!g[8],or:n(g[9]),villages:n(g[10]),fichier:s(g[11]),date:n(g[12]),moi,rappel,ennemis,allies};
}
/* Octets ↔ chiffres : 7 octets tiennent dans 17 chiffres. Le QR code range trois chiffres dans 10 bits, presque sans perte. */
const LONG=[0,3,5,8,10,13,15,17];
function enChiffres(o){let r='';for(let i=0;i<o.length;i+=7){const m=o.slice(i,i+7);let v=0n;for(const b of m)v=v*256n+BigInt(b);r+=v.toString().padStart(LONG[m.length],'0');}return r;}
function enOctets(t){
  const r=[];if(!/^\d*$/.test(t))return null;
  for(let i=0;i<t.length;i+=17){const m=t.slice(i,i+17),n=LONG.indexOf(m.length);if(n<0)return null;let v=BigInt(m);const o=[];for(let j=0;j<n;j++){o.unshift(Number(v%256n));v/=256n;}if(v)return null;r.push(...o);}
  return Uint8Array.from(r);
}
async function flux(o,f,max){
  const l=new Blob([o]).stream().pipeThrough(f).getReader(),m=[];let n=0;
  for(;;){const {done,value}=await l.read();if(done)break;n+=value.length;if(max&&n>max){l.cancel().catch(()=>{});throw new Error('trop long');}m.push(value);}
  return new Uint8Array(await new Blob(m).arrayBuffer());
}
async function emballer(p,niveau=0){return FORMAT+enChiffres(await flux(new TextEncoder().encode(texte(p,niveau)),new CompressionStream('deflate-raw')));}
async function deballer(chiffres){
  const c=String(chiffres).trim();if(!/^\d{20,20000}$/.test(c))throw new Error('Ce code ne contient pas une partie.');
  if(c[0]!==FORMAT)throw new Error('Ce code vient d’une autre version du carnet. Mets les deux appareils à jour, puis recommence.');
  if(!racine.DecompressionStream)throw new Error('Ce navigateur est trop ancien pour ouvrir une partie.');
  let t;try{t=new TextDecoder().decode(await flux(enOctets(c.slice(1)),new DecompressionStream('deflate-raw'),LIMITE));}catch(e){throw new Error('Ce code est incomplet ou abîmé. Scanne-le de nouveau.');}
  return lire(t);
}
/* Le QR code d'une partie, allégé seulement s'il devenait trop dense pour un téléphone. */
async function code(p,site,max=30){
  let q=null,niveau=0;
  for(;niveau<3;niveau++){const c=await emballer(p,niveau);q=racine.QR.creer(site+'#/recevoir/',c);if(q&&q.version<=max)return {...q,niveau,chiffres:c};}
  return null;
}
racine.Passage={texte,lire,enChiffres,enOctets,emballer,deballer,code,casesUtiles};
})(typeof window!=='undefined'?window:globalThis);
