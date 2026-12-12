/* Lecture d'une sauvegarde de Wesnoth (texte WML déjà décompressé). Aucun accès à la page, aucune écriture. */
(function(racine){
'use strict';
const W=racine.WESNOTH,CASES=racine.CASES;

/* WML → {cles:{}, enfants:[[nom, bloc], …]} */
function lireWML(t){
  const racineWML={cles:{},enfants:[]},pile=[racineWML],n=t.length;let i=0;
  const blancs=()=>{while(i<n&&(t[i]===' '||t[i]==='\t'||t[i]==='\r'))i++;};
  const finLigne=()=>{const j=t.indexOf('\n',i);i=j<0?n:j+1;};
  while(i<n){
    blancs();const c=t[i];
    if(c==='\n'){i++;continue;}
    if(c==='#'){finLigne();continue;}
    if(c==='['){
      const j=t.indexOf(']',i);if(j<0)break;
      const nom=t.slice(i+1,j);i=j+1;
      if(nom[0]==='/'){if(pile.length>1)pile.pop();}
      else{const b={cles:{},enfants:[]};pile.at(-1).enfants.push([nom.replace('+',''),b]);pile.push(b);}
      continue;
    }
    const e=t.indexOf('=',i),l=t.indexOf('\n',i);
    if(e<0||(l>=0&&l<e)){finLigne();continue;}
    const cle=t.slice(i,e).trim();i=e+1;let v='';
    // valeur : morceaux entre guillemets (parfois traduits ou mis bout à bout par « + ») ou texte simple
    for(;;){
      blancs();if(t[i]==='_'){let k=i+1;while(t[k]===' '||t[k]==='\t')k++;if(t[k]==='"')i=k;}
      if(t[i]==='"'){i++;for(;;){const j=t.indexOf('"',i);if(j<0){v+=t.slice(i);i=n;break;}v+=t.slice(i,j);i=j+1;if(t[i]==='"'){v+='"';i++;}else break;}}
      else{let j=i;while(j<n&&t[j]!=='\n'&&t[j]!=='+')j++;if(t[j]==='+'&&!/^\s*(#.*)?$/.test(t.slice(j+1,(t.indexOf('\n',j)+n+1)%(n+1))))j=t.indexOf('\n',j)<0?n:t.indexOf('\n',j);v+=t.slice(i,j).trim();i=j;}
      blancs();if(t[i]!=='+')break;
      i++;for(;;){blancs();if(t[i]==='\n')i++;else if(t[i]==='#')finLigne();else break;}
    }
    finLigne();pile.at(-1).cles[cle]=v;
  }
  return racineWML;
}
const blocs=(b,nom)=>b?b.enfants.filter(e=>e[0]===nom).map(e=>e[1]):[],bloc=(b,nom)=>blocs(b,nom)[0];
const entier=v=>/^-?\d+$/.test(v||'')?+v:null,oui=v=>v==='yes'||v==='true'||v==='1';

/* Voile et brouillard : « |0011… », une colonne par barre ; 1 = case découverte. Ce qui manque est caché. */
const decouverte=d=>{const c=(d||'').trim().split('|').slice(1).map(x=>x.trim());return (x,y)=>(c[x]||'')[y]==='1';};

/* Terrains d'une case : [sens, terrains…], pour la défense (0) ou le déplacement (1). */
function terrainsDe(code,quoi=0){
  const c=String(code||'').trim().replace(/^\S+\s+/,'');if(CASES[c])return CASES[c][quoi];
  const k=c.indexOf('^'),bas=CASES[k<0?c:c.slice(0,k)],haut=k<0?null:CASES[c.slice(k)];
  const b=bas?bas[quoi]:null;if(!haut)return b;
  const l=haut[quoi].slice(1).flatMap(x=>x==='_bas'?(b?b.slice(1):[]):[x]);
  return l.length?[haut[quoi][0],...new Set(l)]:b;
}
/* Le terrain qui fixe la défense de cette unité sur cette case (null si la case est inconnue). */
function terrainPour(u,code){
  const t=terrainsDe(code);if(!t)return null;
  const l=t.slice(1).filter(x=>u.def[x]!==undefined);if(!l.length)return null;
  return l.sort((a,b)=>t[0]==='-'?u.def[a]-u.def[b]:u.def[b]-u.def[a])[0];
}
/* Distance entre deux cases hexagonales (coordonnées du jeu). */
function distance(a,b){
  const h=Math.abs(a.x-b.x),haut=p=>p.x%2!==0,v=(haut(a)&&!haut(b)&&a.y<b.y)||(haut(b)&&!haut(a)&&b.y<a.y)?1:0; // les colonnes impaires sont plus hautes d'une demi-case
  return Math.max(h,Math.abs(a.y-b.y)+v+Math.floor(h/2));
}
/* Pouvoirs d'invisibilité : l'ennemi reste caché tant qu'aucune de tes unités ne le touche. */
const CACHETTES={ambush:(t)=>t.includes('forest'),concealment:t=>t.includes('village'),submerge:t=>t.includes('deep_water'),swamp_lurk:t=>t.includes('swamp_water'),burrow:t=>t.includes('sand'),nightstalk:(t,h)=>h<0};

function unite(u,carte){
  const c=u.cles,x=entier(c.x),y=entier(c.y),s=bloc(u,'status'),m=bloc(u,'modifications');
  const r={id:c.type,nom:c.name||'',pv:entier(c.hitpoints),pvMax:entier(c.max_hitpoints),xp:entier(c.experience)||0,xpMax:entier(c.max_experience),
    traits:blocs(m,'trait').map(t=>t.cles.id).filter(t=>W.traits[t])};
  if(x>0&&y>0){r.x=x;r.y=y;r.case=((carte[y]||[])[x]||'').replace(/^\S+\s+/,'');}
  if(oui(c.canrecruit))r.chef=true;
  if(s&&oui(s.cles.poisoned))r.poison=true;if(s&&oui(s.cles.slowed))r.ralenti=true;
  if(blocs(m,'object').length||blocs(m,'advancement').length||blocs(m,'advance').length)r.modifiee=true;
  r.mouvement=entier(c.moves)||0;if(entier(c.attacks_left)===0)r.epuisee=true;
  const att=blocs(u,'attack').map(a=>[a.cles.name,a.cles.range,entier(a.cles.damage),entier(a.cles.number)]);if(att.length)r.armes=att;
  return r;
}

/* Ce que la personne qui joue voit de sa partie, et rien de plus. Lève une erreur lisible si la sauvegarde ne s'y prête pas. */
function extraire(texte){
  const r=lireWML(texte),avecCamps=b=>b&&blocs(b,'side').some(s=>blocs(s,'unit').length)?b:null;
  if(!r.cles.version&&!bloc(r,'snapshot'))throw new Error('Ce fichier n’est pas une sauvegarde de Wesnoth.');
  const s=avecCamps(bloc(r,'snapshot'))||avecCamps(bloc(r,'replay_start'))||avecCamps(bloc(r,'scenario'));
  if(!s)throw new Error('Cette sauvegarde est prise entre deux scénarios : aucune unité n’est encore en place. Choisis-en une prise pendant un tour.');
  const camps=blocs(s,'side'),moi=camps.find(c=>c.cles.controller==='human')||camps[0],k=moi.cles;
  const carte=(s.cles.map_data||'').trim().split('\n').map(l=>l.split(',').map(x=>x.trim()));
  const temps=blocs(s,'time'),h=temps[entier(s.cles.current_time)||0],bonus=h?entier(h.cles.lawful_bonus)||0:0;
  const voile=oui(k.shroud)?decouverte(k.shroud_data):()=>true,brume=oui(k.fog)?decouverte(k.fog_data):()=>true;
  const vue=u=>voile(u.x,u.y)&&brume(u.x,u.y),miennes=blocs(moi,'unit').map(u=>unite(u,carte)),places=miennes.filter(u=>u.x);
  const invisible=u=>{const b=W.unites[u.id],t=(terrainsDe(u.case)||[]).slice(1);return b&&b.capacites.some(c=>CACHETTES[c.id]&&CACHETTES[c.id](t,bonus))&&!places.some(p=>distance(p,u)===1);};
  const autres=camps.filter(c=>c!==moi).map(c=>({ami:c.cles.team_name.split(',').some(t=>k.team_name.split(',').includes(t)),u:blocs(c,'unit').filter(u=>!oui(u.cles.hidden)).map(u=>unite(u,carte)).filter(u=>u.x&&vue(u))}));
  // la carte gardée ne contient que les cases découvertes
  const vueCarte=carte.map((l,y)=>l.map((c,x)=>voile(x,y)?c.replace(/^\S+\s+/,''):''));
  return {carte:vueCarte,campagne:r.cles.campaign||'',nomCampagne:r.cles.campaign_name||'',difficulte:r.cles.difficulty||'',scenario:s.cles.id||'',nomScenario:(r.cles.label||'').replace(/^[^-]*-/,'')||s.cles.name||'',
    tour:entier(s.cles.turn_at)||1,tours:entier(s.cles.turns),heure:h?{id:h.cles.id,nom:h.cles.name,bonus}:null,zones:blocs(s,'time_area').length>0,
    or:entier(k.gold),villages:blocs(moi,'village').length,
    moi:places,rappel:miennes.filter(u=>!u.x),ennemis:autres.filter(c=>!c.ami).flatMap(c=>c.u.filter(u=>!invisible(u))),allies:autres.filter(c=>c.ami).flatMap(c=>c.u)};
}
racine.Partie={lireWML,extraire,terrainsDe,terrainPour,distance,decouverte};
})(typeof window!=='undefined'?window:globalThis);
