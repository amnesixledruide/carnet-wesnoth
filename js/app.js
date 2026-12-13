(function(){
'use strict';
const W=WESNOTH,C=Combat,K=Conseiller,U=W.unites,$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const page=$('#page'),pc=x=>(x>0&&x<.005?'<1':x<1&&x>.995?'>99':Math.round(x*100))+' %',plus=n=>(n>0?'+':n<0?'−':'')+Math.abs(n),maj=s=>s[0].toUpperCase()+s.slice(1);
const lien=id=>encodeURIComponent(id);

/* ---------- mémoire locale ---------- */
const DEFAUT={camp:'Knalgan Alliance',adversaire:'Rebels',armee:[],ennemis:[],heure:'cycle',terrain:'flat',terrainEnnemi:'flat',poids:{...K.POIDS},horizon:'equilibre',campagne:'',scenario:'',source:'scenario',duel:{},liste:{tri:'race',groupe:'',choix:false},rythme:{niveau:1,fatals:3,combats:8,intelligent:false},coach:{},lecons:{},eco:{},theme:null};
let etat; try{etat={...DEFAUT,...JSON.parse(localStorage.getItem('carnet-wesnoth')||'{}')};}catch(e){etat={...DEFAUT};}
etat.poids={...K.POIDS,...etat.poids};if(!K.HORIZONS[etat.horizon])etat.horizon='equilibre';etat.armee=etat.armee.filter(u=>U[u.id]); etat.ennemis=etat.ennemis.filter(i=>U[i]);
etat.campagne=K.campagne(etat.campagne);
const scenario=()=>((W.campagnes[etat.campagne]||{scenarios:[]}).scenarios.find(s=>s.id===etat.scenario));
if(!scenario()) etat.scenario='';
/* Ennemis du calcul : ceux du scénario choisi, sauf si on préfère sa propre liste. */
const adversaires=()=>scenario()?K.impliques(etat.scenario).ennemis.filter(i=>U[i]):[];
const duScenario=()=>etat.source==='scenario'&&adversaires().length>0;
const ennemis=()=>duScenario()?adversaires():etat.ennemis;
const garder=()=>{try{localStorage.setItem('carnet-wesnoth',JSON.stringify(etat));}catch(e){}};
const ctx=()=>({armee:etat.armee.map(u=>u.id),ennemis:ennemis(),heure:etat.heure,terrain:etat.terrain,terrainEnnemi:etat.terrainEnnemi,poids:etat.poids,horizon:etat.horizon});

/* ---------- morceaux communs ---------- */
const etiquette=id=>U[id].nom===U[id].en?U[id].nom:`${U[id].nom} (${U[id].en})`;
const parNom=new Map(); Object.keys(U).forEach(i=>{parNom.set(etiquette(i).toLowerCase(),i);for(const n of [U[i].nom,U[i].en]) if(!parNom.has(n.toLowerCase())) parNom.set(n.toLowerCase(),i);});
const trouver=t=>parNom.get(t.trim().toLowerCase());
const hex=(id,t='',camp='rouge')=>`<span class="hex ${t}">${K.connue(id).img?`<img src="images/${camp}/${encodeURIComponent(K.connue(id).img)}" alt="" loading="lazy">`:''}</span>`;
const noeud=(id,o={})=>`<a class="noeud ${o.conseille?'conseille':''}" href="#/${o.vers||'unites'}/${lien(id)}">${hex(id,o.taille)}<span><strong>${U[id].nom}</strong><small>niveau ${U[id].niveau}${o.conseille?', conseillé':''}</small></span></a>`;
const arbre=(id,chemin=[],vers,taille='')=>{const r=i=>`<li>${noeud(i,{conseille:chemin.includes(i),vers,taille})}${U[i].evolutions.length?`<ul>${U[i].evolutions.map(r).join('')}</ul>`:''}</li>`;return `<div class="defile"><ul class="arbre">${r(id)}</ul></div>`;};
/* Certaines évolutions n'existent que dans certaines campagnes : choix de la campagne, et rappel sur l'unité. */
const nomsCampagnes=l=>l.map(k=>W.campagnes[k].nom).join(', ');
const champCampagne=()=>`<div class="ligne"><label>Campagne jouée<select data-campagne><option value="">Toutes, règles standard</option>${Object.entries(W.campagnes).map(([k,c])=>`<option value="${k}" ${k===etat.campagne?'selected':''}>${c.nom}</option>`).join('')}</select></label>${etat.campagne?`<label>Scénario<select data-scenario>${['',...W.campagnes[etat.campagne].scenarios].map((s,n)=>s?`<option value="${s.id}" ${s.id===etat.scenario?'selected':''}>${n}. ${s.nom}</option>`:'<option value="">Toute la campagne</option>').join('')}</select></label>`:''}</div>`;
const sansFiche=id=>((W.campagnes[etat.campagne]||{regles:{}}).regles[id]||{}).sansFiche||[];
const rappelCampagne=id=>sansFiche(id).map(n=>`<p class="note">Dans cette campagne, ${U[id].nom} devient <strong>${(K.connue(n)||{nom:n}).nom}</strong>, une unité qui n’existe que là. Ses chiffres ne sont pas dans ce carnet : regarde-les en jeu.</p>`).join('')+K.facultatives(id).map(f=>`<div class="note"><p>${hex(f.id,'petit')} <strong>${U[id].nom} peut aussi devenir <a href="#/unites/${lien(f.id)}">${U[f.id].nom}</a></strong> dans : ${nomsCampagnes(f.campagnes)}.</p><p>${f.campagnes.map(k=>`<button type="button" data-activer="${k}">Je joue : ${W.campagnes[k].nom}</button>`).join(' ')}</p></div>`).join('');
/* Champ de recherche d'unité avec images : d'abord les races, puis les unités de la race par niveau ; taper un nom cherche partout. */
const image=(id,camp)=>`images/${camp}/${encodeURIComponent(U[id].img)}`;
const champ=(nom,label,val='',camp='rouge')=>`<div class="champ"><label>${label}<input name="${nom}" data-unite="${camp}" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="choix-${nom}" value="${val?etiquette(val):''}" ${val?`style="background-image:url('${image(val,camp)}')"`:''} placeholder="Nom ou race" autocomplete="off" size="28"></label><ul class="propositions" id="choix-${nom}" role="listbox" aria-label="${label}" hidden></ul></div>`;
const simple=t=>t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const ORDRE=Object.keys(U).sort((a,b)=>W.races[U[a].race].nom.localeCompare(W.races[U[b].race].nom,'fr')||U[a].niveau-U[b].niveau||U[a].nom.localeCompare(U[b].nom,'fr'));
const cherche=new Map(ORDRE.map(i=>[i,simple(`${U[i].nom} ${U[i].en} ${W.races[U[i].race].nom}`)]));
const RACES=[...new Set(ORDRE.map(i=>U[i].race))].map(k=>{const l=ORDRE.filter(i=>U[i].race===k);return {cle:k,nom:maj(W.races[k].nom),n:l.length,modele:l.find(i=>U[i].niveau===1)||l[0]};});
const liste=e=>{const c=e.closest('.champ');return c&&c.querySelector('.propositions');};
function fermer(e){const l=liste(e);if(!l)return;l.hidden=true;l.innerHTML='';e.setAttribute('aria-expanded','false');e.removeAttribute('aria-activedescendant');}
function activer(e,li,voir=true){const l=liste(e);$$('[aria-selected=true]',l).forEach(x=>x.setAttribute('aria-selected','false'));if(!li)return;li.setAttribute('aria-selected','true');e.setAttribute('aria-activedescendant',li.id);if(voir){const h=li.offsetTop,s=($('.race,.retour',l)||{offsetHeight:0}).offsetHeight;if(h<l.scrollTop+s)l.scrollTop=h-s;else if(h+li.offsetHeight>l.scrollTop+l.clientHeight)l.scrollTop=h+li.offsetHeight-l.clientHeight;}}
function proposer(e,tout,choix){
  const l=liste(e),q=tout?[]:simple(e.value).split(/\s+/).filter(Boolean),origine=e.origine||e,deja=trouver(origine.value),camp=e.dataset.unite;let race='',n=0;
  const vus=ORDRE.filter(i=>choix?U[i].race===choix:q.every(m=>cherche.get(i).includes(m)));
  const court=q.length||choix||!origine.closest('#duel')?[]:e.name==='a'?etat.armee.map((m,k)=>[m.id,k]):adversaires().sort((a,b)=>U[a].niveau-U[b].niveau||U[a].nom.localeCompare(U[b].nom,'fr')).map(i=>[i]);
  const tete=court.length?`<li class="race" role="presentation">${e.name==='a'?'Ton armée':'Adversaires du scénario'}</li>`+court.map(([i,k])=>{const m=etat.armee[k];return `<li role="option" id="${l.id}-${n++}" data-id="${i}" ${m?`data-membre="${k}"`:''} aria-selected="false"><img src="${image(i,camp)}" alt="" loading="lazy" width="48" height="48"><span><strong>${U[i].nom}</strong><small>${m?`${m.pv?m.pv+' PV':'pleine santé'}, ${m.xp||0} XP`:`niveau ${U[i].niveau}`}</small></span></li>`;}).join(''):'';
  const parRace=()=>(tete?'<li class="race" role="presentation">Toutes les races</li>':'')+RACES.map(r=>`<li role="option" class="choix-race" id="${l.id}-${n++}" data-race="${r.cle}" aria-selected="false"><img src="${image(r.modele,camp)}" alt="" width="48" height="48"><span><strong>${r.nom}</strong><small>${r.n} unité${r.n>1?'s':''}</small></span></li>`).join('');
  const retour=choix?`<li role="option" class="retour" id="${l.id}-${n++}" data-retour aria-selected="false"><span><strong>${maj(W.races[choix].nom)}</strong><small>Revenir aux races</small></span></li>`:'';
  l.innerHTML=!q.length&&!choix?tete+parRace():retour+vus.map(i=>{const u=U[i],t=!choix&&u.race!==race?`<li class="race" role="presentation">${maj(W.races[u.race].nom)}</li>`:'';race=u.race;
    return `${t}<li role="option" id="${l.id}-${n++}" data-id="${i}" aria-selected="false"><img src="${image(i,camp)}" alt="" loading="lazy" width="48" height="48"><span><strong>${u.nom}</strong><small>niveau ${u.niveau}${u.en===u.nom?'':', '+u.en}</small></span></li>`;}).join('')||'<li class="race" role="presentation">Aucune unité ne correspond</li>';
  l.hidden=false;e.setAttribute('aria-expanded','true');
  l.scrollTop=0;l.dataset.race=choix||'';
  activer(e,$(`[data-id="${deja}"]`,l)||(deja&&!q.length&&!choix?$(`[data-race="${U[deja].race}"]`,l):null)||(q.length?$('[role=option]',l):choix?$('[data-id]',l):null));
}
function prendre(e,id,membre){e.dataset.membre=membre===undefined?'':membre;e.value=etiquette(id);e.style.backgroundImage=`url('${image(id,e.dataset.unite)}')`;e.setCustomValidity('');fermer(e);e.dispatchEvent(new Event('change',{bubbles:true}));}
/* Une ligne de la liste : une race à ouvrir, le retour aux races, ou une unité à prendre. */
function suivre(e,li){
  if(e.origine)e.blur();
  if(li.dataset.race)proposer(e,true,li.dataset.race);
  else if('retour' in li.dataset){const k=liste(e).dataset.race;proposer(e,true);activer(e,$(`[data-race="${k}"]`,liste(e)));}
  else{if(e.origine)choisir.close();prendre(e.origine||e,li.dataset.id,li.dataset.membre);}
}
const estChamp=e=>e.target.matches&&e.target.matches('input[data-unite]');
/* Au doigt, toucher le champ ouvre la liste en plein écran : le clavier ne sort que si on touche la recherche. */
const choisir=$('#choisir'),tactile=matchMedia('(hover:none) and (pointer:coarse)');
function ouvrirChoix(e){
  const nom=e.dataset.titre||e.closest('label').firstChild.textContent;
  choisir.innerHTML=`<div class="tete-choix"><h2 id="titre-choisir" tabindex="-1" autofocus>${nom}</h2><button type="button">Fermer</button></div><div class="champ"><label>Rechercher par nom<input type="search" data-unite="${e.dataset.unite}" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="choix-panneau" autocomplete="off" autocorrect="off" enterkeyhint="search"></label><ul class="propositions" id="choix-panneau" role="listbox" aria-label="${nom}"></ul></div>`;
  const i=$('input',choisir);i.origine=e;$('button',choisir).onclick=()=>choisir.close();choisir.showModal();proposer(i,true);
}
page.addEventListener('click',e=>{const l=tactile.matches&&e.target.closest('.champ:not(.terrain) label');if(l){e.preventDefault();e.stopImmediatePropagation();ouvrirChoix($('input',l));}});
/* Sur téléphone, les réglages s'ouvrent dans une feuille en bas de l'écran, sous le pouce. */
const feuille=$('#feuille');
feuille.onclick=e=>{if(e.target===feuille||e.target.closest('[data-fermer]'))feuille.close();};
function ouvrirFeuille(titre,corps){feuille.innerHTML=`<div class="tete-choix"><h2 id="titre-feuille" tabindex="-1" autofocus>${titre}</h2><button type="button" data-fermer>Fermer</button></div>${corps}`;feuille.showModal();}
page.addEventListener('click',e=>{
  const b=e.target.closest('[data-choisir]');if(b){ouvrirChoix($(`#duel [name=${b.dataset.choisir}]`));return;}
  const c=petit.matches&&e.target.closest('.terrain>button')&&e.target.closest('.terrain');if(!c)return;
  e.stopImmediatePropagation();const v=$('input',c).value;
  ouvrirFeuille($('.etiquette',c).textContent,`<ul class="terrains">${$$('[data-terrain]',c).map(o=>`<li><button type="button" data-k="${o.dataset.terrain}" aria-pressed="${o.dataset.terrain===v}">${o.innerHTML}</button></li>`).join('')}</ul>`);
  $$('[data-k]',feuille).forEach(x=>x.onclick=()=>{feuille.close();choisirTerrain(c,x.dataset.k);});
  const s=$('[aria-pressed=true]',feuille);if(s)s.scrollIntoView({block:'center'});
});
for(const zone of [page,choisir]){
zone.addEventListener('click',e=>{if(estChamp(e)&&liste(e.target).hidden){e.target.select();proposer(e.target,true);}});
zone.addEventListener('input',e=>{if(!estChamp(e))return;const i=trouver(e.target.value);e.target.style.backgroundImage=i?`url('${image(i,e.target.dataset.unite)}')`:'';proposer(e.target,!e.target.value);});
zone.addEventListener('focusout',e=>{if(estChamp(e)&&!e.target.origine)fermer(e.target);});
zone.addEventListener('mousedown',e=>{if(e.target.closest('.propositions'))e.preventDefault();});
zone.addEventListener('click',e=>{const li=e.target.closest('.champ:not(.terrain) .propositions [role=option]');if(li)suivre($('input',li.closest('.champ')),li);});
zone.addEventListener('keydown',e=>{if(!estChamp(e))return;const l=liste(e.target),o=$$('[role=option]',l),k=o.findIndex(x=>x.getAttribute('aria-selected')==='true');
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(l.hidden)proposer(e.target,true);else if(o.length)activer(e.target,o[k<0?(e.key==='ArrowDown'?0:o.length-1):(k+(e.key==='ArrowDown'?1:-1)+o.length)%o.length]);}
  else if(e.key==='Enter'&&!l.hidden&&k>=0){e.preventDefault();suivre(e.target,o[k]);}
  else if(e.key==='Escape'&&!l.hidden){e.preventDefault();const r=l.dataset.race&&$('.retour',l);if(r)suivre(e.target,r);else if(e.target.origine)choisir.close();else fermer(e.target);}});
}
const options=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${k}" ${k===v?'selected':''}>${n}</option>`).join('');
const terrains=Object.fromEntries(Object.entries(W.terrains).map(([k,t])=>[k,t.nom]));
/* Choix d'un terrain avec images. attr : attributs du champ caché ; u : unité dont on montre la défense. */
let numTerrain=0;
const champTerrain=(label,attr,val,u,court)=>{const n='terrain-'+numTerrain++,im=k=>`<img src="images/${W.terrains[k].img}" alt="" width="36" height="36">`,def=k=>u?(u.dep[k]>=99?'inaccessible':u.def[k]+' % de défense'):'';
  const l=Object.keys(terrains).filter(k=>!u||k===val||u.dep[k]<99);
  return `<div class="champ terrain"><span class="etiquette" id="${n}-e">${label}</span><input type="hidden" ${attr} value="${val}"><button type="button" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${n}-e ${n}-b" id="${n}-b">${im(val)}${court?`<span>${terrains[val]}<small>Défense ${u.def[val]} %</small></span>`:terrains[val]}</button><ul class="propositions" role="listbox" tabindex="-1" aria-labelledby="${n}-e" hidden>${l.map(k=>`<li role="option" id="${n}-${k}" data-terrain="${k}" aria-selected="${k===val}">${im(k)}<span><strong>${terrains[k]}</strong>${u?`<small>${def(k)}</small>`:''}</span></li>`).join('')}</ul></div>`;};
const viser=s=>{const e=$(s);if(e&&!(tactile.matches&&e.matches('label [data-unite]')))(e.type==='hidden'?$('button',e.parentNode):e).focus({preventScroll:true});};
function ouvrirTerrain(c,oui){const l=$('.propositions',c),b=$('button',c);l.hidden=!oui;b.setAttribute('aria-expanded',oui);if(oui){const v=$('input',c).value;$$('[role=option]',l).forEach(o=>o.setAttribute('aria-selected',o.dataset.terrain===v));l.focus({preventScroll:true});marquer(l,$('[aria-selected=true]',l));}}
function marquer(l,o){if(!o)return;$$('[aria-selected=true]',l).forEach(x=>x.setAttribute('aria-selected','false'));o.setAttribute('aria-selected','true');l.setAttribute('aria-activedescendant',o.id);if(o.offsetTop<l.scrollTop)l.scrollTop=o.offsetTop;else if(o.offsetTop+o.offsetHeight>l.scrollTop+l.clientHeight)l.scrollTop=o.offsetTop+o.offsetHeight-l.clientHeight;}
function choisirTerrain(c,k){const i=$('input',c);ouvrirTerrain(c,false);$('button',c).focus({preventScroll:true});if(i.value!==k){i.value=k;i.dispatchEvent(new Event('change',{bubbles:true}));}}
page.addEventListener('click',e=>{const c=e.target.closest('.terrain');if(!c)return;const o=e.target.closest('[data-terrain]');if(o)choisirTerrain(c,o.dataset.terrain);else if(e.target.closest('button'))ouvrirTerrain(c,$('.propositions',c).hidden);});
page.addEventListener('focusout',e=>{const c=e.target.closest('.terrain');if(c&&!c.contains(e.relatedTarget)&&!$('.propositions',c).hidden)ouvrirTerrain(c,false);});
page.addEventListener('keydown',e=>{const c=e.target.closest('.terrain');if(!c)return;const l=$('.propositions',c),o=$$('[role=option]',l),k=o.findIndex(x=>x.getAttribute('aria-selected')==='true');
  if(l.hidden){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ouvrirTerrain(c,true);}return;}
  if(e.key==='Escape'){e.preventDefault();ouvrirTerrain(c,false);$('button',c).focus();}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();choisirTerrain(c,o[k].dataset.terrain);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();marquer(l,o[Math.max(0,Math.min(o.length-1,k+(e.key==='ArrowDown'?1:-1)))]);}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();marquer(l,o[e.key==='Home'?0:o.length-1]);}
  else if(e.key.length===1){const t=simple(e.key),s=[...o.slice(k+1),...o.slice(0,k+1)].find(x=>simple(x.innerText).startsWith(t));marquer(l,s);}});
const jauge=(n,v,c='',t)=>`<div class="jauge"><span>${n}</span><i><b class="${c}" style="width:${Math.max(0,Math.min(100,v))}%"></b></i><span>${t||Math.round(v)}</span></div>`;
const sp=w=>w.speciales.map(s=>s.nom).join(', '),arme=w=>`${w.nom} ${w.degats}-${w.nombre} ${W.types[w.type]}`;
const portee=p=>p==='melee'?'mêlée':'distance';

function blocContexte(){
  return `<details class="reglages" ${ennemis().length?'':'open'}><summary>Tes ennemis et le terrain${duScenario()?` : ceux de « ${scenario().nom} »`:''}</summary>
  ${duScenario()?`<p>Repris du scénario choisi, toutes difficultés réunies. <button type="button" data-source="liste">Modifier cette liste</button></p>`:adversaires().length?`<p><button type="button" data-source="scenario">Reprendre ceux de « ${scenario().nom} »</button></p>`:etat.campagne?'<p>Choisis ton scénario plus haut pour reprendre ses adversaires automatiquement.</p>':''}
  <ul class="puces">${ennemis().map((i,n)=>`<li class="puce ${duScenario()?'fixe':''}">${U[i].nom}${duScenario()?'':`<button type="button" data-oter-ennemi="${n}" aria-label="Retirer ${U[i].nom}">×</button>`}</li>`).join('')||'<li><small>Aucun ennemi indiqué : le calcul utilise dix adversaires courants.</small></li>'}</ul>
  ${duScenario()?'':`<form class="ligne" data-form="ennemi">${champ('u','Ajouter un ennemi','','bleu')}<button>Ajouter</button>
  <label>Ou toute une faction<select data-faction><option value="">Choisir</option>${Object.entries(W.factions).map(([k,f])=>`<option value="${k}">${f.nom}</option>`).join('')}</select></label>${etat.ennemis.length?'<button type="button" data-vider>Tout retirer</button>':''}</form>`}
  <div class="ligne"><label>Heure des combats<select data-etat="heure">${options(Object.fromEntries(Object.entries(K.HEURES).map(([k,h])=>[k,maj(h.nom)])),etat.heure)}</select></label>
  ${champTerrain('Ton terrain','data-etat="terrain"',etat.terrain)}${champTerrain('Terrain ennemi','data-etat="terrainEnnemi"',etat.terrainEnnemi)}</div></details>`;
}
function blocPoids(){
  const n={attaque:'Attaque',defense:'Défense',role:'Rôle dans l’armée',mobilite:'Mobilité',atouts:'Atouts'};
  return `<details class="reglages"><summary>Ce qui compte pour toi</summary><p>La note est une moyenne de ces cinq critères. Augmente ceux qui comptent dans ta campagne.</p><div class="ligne"><label>Je choisis pour<select data-etat="horizon">${options(Object.fromEntries(Object.entries(K.HORIZONS).map(([k,h])=>[k,maj(h.nom)])),etat.horizon)}</select></label>${Object.keys(n).map(k=>`<label>${n[k]}<input type="number" min="0" max="100" step="5" data-poids="${k}" value="${etat.poids[k]}"></label>`).join('')}<button type="button" data-poids-defaut>Valeurs d’origine</button></div></details>`;
}
function brancherContexte(refaire){
  const maj=()=>{garder();refaire();};
  $('[data-form=ennemi]')?.addEventListener('submit',e=>{e.preventDefault();const i=trouver(e.target.u.value);if(!i){e.target.u.setCustomValidity('Choisis une unité dans la liste.');e.target.u.reportValidity();e.target.u.oninput=()=>e.target.u.setCustomValidity('');return;}if(!etat.ennemis.includes(i))etat.ennemis.push(i);maj();});
  $('[data-faction]')?.addEventListener('change',e=>{etat.ennemis=[...new Set([...etat.ennemis,...W.factions[e.target.value].recrues])];maj();});
  $$('[data-source]').forEach(b=>b.onclick=()=>{if(b.dataset.source==='liste')etat.ennemis=adversaires();etat.source=b.dataset.source;maj();$('.reglages').open=true;$('[data-source]').focus({preventScroll:true});});
  $('[data-vider]')?.addEventListener('click',()=>{etat.ennemis=[];maj();});
  $$('[data-oter-ennemi]').forEach(b=>b.onclick=()=>{etat.ennemis.splice(+b.dataset.oterEnnemi,1);maj();});
  $$('[data-etat]').forEach(s=>s.onchange=()=>{etat[s.dataset.etat]=s.value;maj();});
  $$('[data-poids]').forEach(s=>s.onchange=()=>{etat.poids[s.dataset.poids]=Math.max(0,+s.value||0);maj();});
  $('[data-poids-defaut]')?.addEventListener('click',()=>{etat.poids={...K.POIDS};maj();});
}

/* ---------- comparaison des voies ---------- */
const virgule=(x,d=0)=>x.toFixed(d).replace('.',',');
function arbreNote(id,notes,conseil){
  const trie=l=>[...l].sort((a,b)=>notes[a].note-notes[b].note);
  const r=(i,or)=>{const n=trie(U[i].evolutions);return `<li><a class="noeud ${or?'conseille':''}" href="#/unites/${lien(i)}">${hex(i)}<span><strong>${U[i].nom}</strong><small>niveau ${U[i].niveau}, note ${Math.round(notes[i].note)}${i===conseil?', conseillé':''}</small></span></a>${n.length?`<ul>${n.map(k=>r(k,k===conseil)).join('')}</ul>`:''}</li>`;};
  return `<div class="defile"><ul class="arbre">${r(id)}</ul></div>`;
}
/* Phrase chiffrée : ce que le pouvoir change réellement dans les combats simulés. */
function effetAtout(x){
  if(x.role) return `Compté dans le rôle « ${K.ROLES[x.role].nom} ».`;
  const p=[],d=(v,t)=>{if(Math.abs(v)>=.005)p.push(`${t} ${v>0?'+':'−'}${virgule(Math.abs(v)*100)}`);};
  if(x.mesure){d(x.tue,'chance de tuer en attaque');d(x.inflige,'PV pris en attaque');d(x.subitEnAttaque,'PV perdus en attaque');d(x.riposte,'PV pris en défense');d(x.subit,'PV perdus en défense');d(x.meurt,'risque de mourir en défense');}
  const c=x.mesure&&x.contre&&x.contre.gain>=.5?` Sert surtout contre : ${U[x.contre.id].nom}.`:'';
  if(p.length) return `Effet moyen mesuré, en points de % : ${p.join(' ; ')}.${c}`;
  if(x.mesure) return `Presque sans effet en moyenne contre ces ennemis.${c}`;
  return 'Jamais visible dans un simple duel : compté dans « Atouts ».';
}
function blocAtouts(b){
  const l=K.atouts(b.id,ctx()),vus=new Set(l.map(x=>x.id)),suite=b.chemin.slice(1).flatMap(i=>K.atouts(i,ctx()).filter(x=>!vus.has(x.id)&&vus.add(x.id)).map(x=>`<li><strong>${maj(x.nom)}</strong>, avec ${U[i].nom}. ${x.texte}</li>`));
  return `<h4>Pouvoirs</h4>${l.length?`<ul>${l.map(x=>`<li><strong>${maj(x.nom)}</strong>${x.armes.length?` (${x.armes.join(', ')})`:''}. ${x.texte} <small>${effetAtout(x)}</small></li>`).join('')}</ul>`:'<p>Aucun à ce niveau.</p>'}${suite.length?`<h4>Gagnés plus tard</h4><ul>${suite.join('')}</ul>`:''}`;
}
/* Toutes les unités de l'arbre, côte à côte : niveaux croissants, puis notes croissantes. */
function tableauArbre(et){
  const l=et.flatMap(e=>e.unites.map((x,k)=>({...x,niveau:e.niveau,debut:k===0}))),arm=p=>x=>U[x.id].attaques.filter(w=>w.portee===p).map(w=>`${w.degats}-${w.nombre} ${W.types[w.type]}${sp(w)?`<small>${sp(w)}</small>`:''}`).join('<br>')||'–';
  const total=p=>x=>Math.max(0,...U[x.id].attaques.filter(w=>w.portee===p).map(w=>w.degats*w.nombre));
  const nb=(nom,f,o={})=>({nom,f,txt:o.txt||(x=>Math.round(f(x)))});
  const blocs=[['Note',[nb('Note à ce niveau',x=>x.note),...['attaque','defense','role','mobilite','atouts'].map(k=>nb({attaque:'Attaque',defense:'Défense',role:'Rôle',mobilite:'Mobilité',atouts:'Atouts'}[k],x=>x.parts[k]))]],
   ['Caractéristiques',[nb('PV',x=>U[x.id].pv),nb('Mouvement',x=>U[x.id].pm),nb('Mêlée',total('melee'),{txt:arm('melee')}),nb('Distance',total('ranged'),{txt:arm('ranged')}),{nom:'Capacités',txt:x=>U[x.id].capacites.map(c=>c.nom).join('<br>')||'–'},{nom:'Alignement',txt:x=>W.alignements[U[x.id].align]},{nom:'Entretien par tour',txt:x=>x.niveau+' or'}]],
   ['Résistances',Object.keys(W.types).filter(t=>l.some(x=>U[x.id].res[t]!==undefined)).map(t=>nb(maj(W.types[t]),x=>U[x.id].res[t]||0,{txt:x=>plus(U[x.id].res[t]||0)+' %'}))],
   ['Défense sur le terrain',['flat','forest','hills','mountains','castle','cave','shallow_water'].map(t=>nb(terrains[t],x=>U[x.id].def[t],{txt:x=>U[x.id].dep[t]>=99?'–':U[x.id].def[t]+' %'}))]];
  const ligne=q=>{const meil={};if(q.f)for(const e of et){const v=e.unites.map(x=>Math.round(q.f(x))),m=Math.max(...v);if(e.unites.length>1&&Math.min(...v)<m)meil[e.niveau]=m;}
   return `<tr><th scope="row">${q.nom}</th>${l.map(x=>{const t=q.f&&meil[x.niveau]===Math.round(q.f(x));return `<td class="${x.debut?'debut ':''}${t?'mieux':''}">${q.txt(x)}</td>`;}).join('')}</tr>`;};
  return `<h2>Les caractéristiques, niveau par niveau</h2><p>Toutes les unités de l’arbre, du plus faible niveau, à gauche, au plus fort, à droite. <b class="mieux">Surligné</b> : la meilleure valeur du niveau.</p><div class="defile" tabindex="0" role="region" aria-label="Caractéristiques de toutes les évolutions"><table class="arbre-table"><thead><tr><td></td>${et.map(e=>`<th scope="colgroup" colspan="${e.unites.length}" class="debut">Niveau ${e.niveau}</th>`).join('')}</tr><tr><td></td>${l.map(x=>`<th scope="col" class="${x.debut?'debut':''}">${hex(x.id,'petit')}<a href="#/unites/${lien(x.id)}">${U[x.id].nom}</a></th>`).join('')}</tr></thead>${blocs.map(([t,q])=>`<tbody><tr class="titre"><th scope="rowgroup" colspan="${l.length+1}"><span>${t}</span></th></tr>${q.map(ligne).join('')}</tbody>`).join('')}</table></div>`;
}
/* Temps de progression : XP exacte, puis estimation en scénarios selon le rythme de jeu. */
function blocTemps(id){
  const y=etat.rythme,membre=etat.armee.find(m=>m.id===id);let xp=membre?membre.xp||0:0,intel=membre&&membre.traits?membre.traits.includes('intelligent'):y.intelligent;
  const peut=U[id].traits.includes('intelligent'),zone=$('#temps');
  zone.innerHTML=`<h2>Combien de temps pour y arriver ?</h2><form class="ligne"><label>XP actuelle<input type="number" name="xp" min="0" value="${xp}"></label><label>Niveau des ennemis<input type="number" name="niveau" min="0" max="5" value="${y.niveau}"></label><label>Coups fatals par scénario<input type="number" name="fatals" min="0" value="${y.fatals}"></label><label>Autres combats par scénario<input type="number" name="combats" min="0" value="${y.combats}"></label>${peut?`<label><input type="checkbox" name="intelligent" ${intel?'checked':''}> Trait intelligent</label>`:''}</form><div aria-live="polite" id="duree"></div>`;
  const f=$('form',zone),voir=()=>{
    const l=K.parcours(id,{...y,xp,intelligent:peut&&intel}).sort((a,b)=>a.total-b.total),max=Math.max(...l.map(p=>p.total),1),s=n=>n===null?'–':`${n} scénario${n>1?'s':''}`;
    $('#duree').innerHTML=`<div class="defile"><table class="temps"><thead><tr><th scope="col">Voie</th><th scope="col">Étapes</th><th scope="col">XP jusqu’au bout</th><th scope="col">En coups fatals seuls</th><th scope="col">À ton rythme</th></tr></thead><tbody>${l.map(p=>`<tr><th scope="row">${U[p.chemin.at(-1)].nom}<small>niveau ${U[p.chemin.at(-1)].niveau}</small></th><td>${p.etapes.slice(1).map(e=>`${U[e.id].nom} : ${e.cumul} XP${e.scenarios===null?'':`, ${s(e.scenarios)}`}`).join('<br>')}</td><td><span class="bilan"><i style="width:${Math.round(p.total/max*110)}px"></i>${p.total}</span></td><td>${p.coupsFatals}</td><td>${s(p.scenarios)}</td></tr>`).join('')}</tbody></table></div><p><small>L’XP vient du jeu. Le nombre de scénarios est une estimation : ${y.fatals} × ${C.xpMort(y.niveau)} XP par coup fatal, plus ${y.combats} × ${y.niveau} XP pour les autres combats, soit ${y.fatals*C.xpMort(y.niveau)+y.combats*y.niveau} XP par scénario. Change ces chiffres selon ta façon de jouer.</small></p>`;};
  f.onsubmit=e=>e.preventDefault();
  f.oninput=e=>{const n=e.target.name;if(n==='intelligent'){intel=e.target.checked;y.intelligent=intel;}else{const v=Math.max(0,Math.floor(+e.target.value||0));if(n==='xp')xp=v;else y[n]=n==='niveau'?Math.min(5,v):v;}garder();voir();};
  voir();
}

/* ---------- pages ---------- */
/* Téléphone : grille de races ou de factions, et unités de l'armée en raccourci. */
const tuile=(vers,id,nom,detail,camp='rouge')=>`<li><a class="tuile" href="#/${vers}">${hex(id,'petit',camp)}<span><strong>${nom}</strong><small>${detail}</small></span></a></li>`;
const grilleRaces=l=>`<ul class="tuiles">${l.join('')}</ul>`;
const raccourcis=(vers,garde=()=>true)=>{const l=[...new Set(etat.armee.map(m=>m.id))].filter(garde);return l.length?`<h2>Ton armée</h2>${grilleRaces(l.map(i=>tuile(`${vers}/${lien(i)}`,i,U[i].nom,`niveau ${U[i].niveau}`)))}`:'';};
const nombre=(n,mot)=>`${n} ${mot}${n>1?'s':''}`;
function accueilTel(){
  const r=etat.armee.length?K.classer(etat.armee,ctx()).find(m=>!m.fin):null,choix=etat.armee.find(u=>U[u.id].evolutions.length>1),suite=prochaine();
  const action=(vers,images,titre,texte)=>`<li><a class="action" href="#/${vers}"><span class="images">${images}</span><span><strong>${titre}</strong><small>${texte}</small></span></a></li>`;
  return `<h1>Que veux-tu faire ?</h1>${champ('u','Chercher une unité')}<ul class="actions">
  ${action('partie',etat.partie&&etat.partie.moi.some(u=>U[u.id])?etat.partie.moi.filter(u=>U[u.id]).slice(0,2).map(u=>hex(u.id,'petit')).join(''):hex('Dwarvish Lord','petit'),'Ma partie',etat.partie?`${net(etat.partie.nomScenario)}, tour ${etat.partie.tour}`:'Reprendre une sauvegarde')}
  ${action('combat',hex(duel.a,'petit')+hex(duel.d,'petit','bleu'),'Est-ce que j’attaque ?',`${U[duel.a].nom} contre ${U[duel.d].nom}`)}
  ${action('armee',hex(r?r.id:'Dwarvish Fighter','petit'),'À qui donner l’XP ?',r?`Priorité : ${U[r.id].nom}, ${r.xp} XP sur ${r.xpMax}`:etat.armee.length?'Toutes tes unités sont au maximum':'Commence par ajouter ton armée')}
  ${choix?action('evolution/'+lien(choix.id),hex(choix.id,'petit'),'Quelle évolution choisir ?',`Pour ton unité : ${U[choix.id].nom}`):action('evolution',hex('Spearman','petit'),'Quelle évolution choisir ?','Choisis une race, puis une unité')}
  ${suite?action('coach/'+suite.id,hex(suite.scene.moi[0],'petit'),'M’entraîner',suite.titre):action('coach',hex('Mage','petit'),'M’entraîner','Toutes les situations sont réussies')}</ul>`;
}
function accueil(){
  const perso=etat.armee.find(u=>U[u.id].evolutions.length>1),id=perso?perso.id:'Spearman',c=K.comparer(id,ctx());
  const tel=petit.matches;
  page.innerHTML=`${tel?accueilTel():`<section class="ouverture"><div><h1>Choisis mieux, gagne plus souvent</h1><p>Décris ta situation. Le carnet calcule avec les vrais chiffres du jeu et t’explique pourquoi.</p>
  <form data-form="aller" class="ligne">${champ('u','Chercher une unité')}<button class="principal">Ouvrir</button></form></div>${arbre(id,perso&&c.verdict.type==='net'?[c.verdict.gagnant]:[],'evolution','petit')}</section>
  <div class="decisions"><a href="#/partie"><h3>Où en est ma partie ?</h3><p>Lis ta sauvegarde : unités, ennemis visibles, meilleures attaques du tour.</p></a><a href="#/evolution"><h3>Quelle évolution choisir ?</h3><p>Compare les branches selon ton armée et tes ennemis.</p></a><a href="#/armee"><h3>À qui donner l’XP ?</h3><p>Classe tes unités et trouve leurs cibles.</p></a><a href="#/combat"><h3>Est-ce que j’attaque ?</h3><p>Chances de tuer et de mourir, au pour cent près.</p></a><a href="#/coach"><h3>M’entraîner</h3><p>Décide, donne ta raison, puis compare.</p></a></div>`}
  <h2>Aide-mémoire</h2><div class="defile"><table><tbody>
  <tr><th scope="row">Jour et nuit</th><td>Loyal : +25 % le jour, −25 % la nuit. Chaotique : l’inverse. Neutre : aucun effet. Liminal : +25 % à l’aube et au crépuscule.</td></tr>
  <tr><th scope="row">XP</th><td>Un combat rapporte le niveau de l’adversaire. Le tuer rapporte ${W.constantes.kill_experience} × son niveau (${W.constantes.kill_experience/2} pour un niveau 0).</td></tr>
  <tr><th scope="row">Or</th><td>${W.constantes.base_income} par tour, plus ${W.constantes.village_income} par village. Chaque village entretient ${W.constantes.village_support} niveau d’unité. Rappeler un vétéran coûte ${W.constantes.recall_cost}.</td></tr>
  <tr><th scope="row">Soins</th><td>Village : 8 PV. Repos d’un tour complet : ${W.constantes.rest_heal_amount} PV. Poison : −${W.constantes.poison_amount} PV par tour.</td></tr></tbody></table></div><p><small>Un scénario peut modifier l’or et l’XP : vérifie ses réglages en jeu.</small></p><p class="ligne"><a class="bouton" href="#/calculs">Calculer mon or et mon XP</a><a class="bouton" href="#/glossaire">Chercher un mot</a></p>`;
  if(tel){$('[name=u]').addEventListener('change',e=>{const i=trouver(e.target.value);if(i)location.hash='#/unites/'+lien(i);});return;}
  $('[data-form=aller]').onsubmit=e=>{e.preventDefault();const i=trouver(e.target.u.value);location.hash=i?'#/unites/'+lien(i):'#/unites?q='+encodeURIComponent(e.target.u.value);};
}
/* Tous les arbres complets, du plus faible (gauche, haut) au plus fort (droite, bas), par race ou par faction. */
const {suites,descend}=K,F=K.connue;
const parForce=(a,b)=>F(a).niveau-F(b).niveau||F(a).cout-F(b).cout||F(a).nom.localeCompare(F(b).nom,'fr');
const racines=()=>{const filles=new Set(Object.keys(U).flatMap(suites));return Object.keys(U).filter(i=>!filles.has(i)&&suites(i).length).sort(parForce);};
function groupesEvolution(tri,choix){
  const garde=i=>!choix||descend(i).some(k=>suites(k).length>1),RACINES=racines();
  const g=tri==='faction'?Object.entries(W.factions).map(([k,f])=>({cle:k,nom:f.nom,arbres:[...f.recrues].filter(i=>suites(i).length).sort(parForce)}))
   :Object.entries(W.races).map(([k,r])=>({cle:k,nom:maj(r.nom),arbres:RACINES.filter(i=>descend(i).some(x=>U[x].race===k))})).sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));
  return g.map(x=>({...x,arbres:x.arbres.filter(garde)})).filter(x=>x.arbres.length);
}
/* Unités d'un camp, rangées par race, ou par la faction qui en compte le plus. */
function groupesCamp(ids,tri,choix){
  const membres=Object.entries(W.factions).map(([k,f])=>({cle:k,nom:f.nom,u:new Set([...f.recrues,...f.chefs].flatMap(descend))})).map(f=>({...f,n:ids.filter(i=>f.u.has(i)).length})).sort((a,b)=>b.n-a.n);
  const races={...W.campagnes[etat.campagne].races},g=new Map();
  for(const i of K.departs(ids).sort(parForce)){
    if(choix&&!descend(i).some(k=>suites(k).length>1)) continue;
    const f=tri==='faction'?membres.find(x=>x.u.has(i))||{cle:'aucune',nom:'Hors faction'}:{cle:F(i).race,nom:maj(W.races[F(i).race]?W.races[F(i).race].nom:races[F(i).race])};
    if(!g.has(f.cle)) g.set(f.cle,{cle:f.cle,nom:f.nom,arbres:[]}); g.get(f.cle).arbres.push(i);
  }
  return [...g.values()].sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));
}
/* Avec une campagne : seulement ceux qui y jouent, recrues puis adversaires. */
function listeCampagne(){
  const tel=petit.matches,seul=tel?groupeTel:etat.liste.groupe;
  const l=etat.liste,c=W.campagnes[etat.campagne];
  const q=K.impliques(etat.scenario),camps=[['recrues','Tu peux recruter','recrutable','rouge'],['ennemis','Tes adversaires','adversaire','bleu'],['camp','Aussi dans ton camp','dans ton camp','rouge']].map(([k,titre,mot,couleur])=>({k,titre,mot,couleur,ids:new Set(q[k]),groupes:groupesCamp(q[k],l.tri,l.choix)}));
  const noms=new Map(camps.flatMap(x=>x.groupes.map(g=>[g.cle,g.nom]))); if(l.groupe&&!noms.has(l.groupe)) l.groupe='';
  const r=(i,x)=>{const n=suites(i).sort(parForce),u=F(i),ou=U[i]?`a class="noeud" href="#/${U[i].evolutions.length?'evolution':'unites'}/${lien(i)}"`:'span class="noeud"';
    return `<li><${ou}>${hex(i,'petit',x.couleur)}<span><strong>${u.nom}</strong><small>niveau ${u.niveau}${n.length>1?`, ${n.length} choix`:''}${U[i]?'':', sans fiche'}${x.ids.has(i)?` <b class="joue ${x.k}">${x.mot}</b>`:''}</small></span></${U[i]?'a':'span'}>${n.length?`<ul>${n.map(k=>r(k,x)).join('')}</ul>`:''}</li>`;};
  const corps=x=>{const g=x.groupes.filter(y=>!seul||y.cle===seul);if(tel&&!seul&&g.length)return grilleRaces(g.map(y=>tuile('evolution/groupe/'+lien(y.cle),y.arbres[0],y.nom,nombre(y.arbres.length,'arbre'),x.couleur)));return g.length?g.map(y=>`<section class="groupe"><h3>${y.nom}</h3>${y.arbres.map(i=>`<div class="defile"><ul class="arbre">${r(i,x)}</ul></div>`).join('')}</section>`).join(''):`<p>${x.ids.size?'Aucune unité ne correspond à ces filtres.':x.k==='recrues'?'Aucun recrutement dans ce scénario.':'Aucun adversaire dans ce scénario.'}</p>`;};
  const [rec,enn,camp]=camps,mot=l.tri==='faction'?'Faction':'Race';
  const titre=x=>tel&&seul&&!x.groupes.some(y=>y.cle===seul)?'':`<h2 class="camp-titre ${x.k}">${x.titre}</h2>${corps(x)}`;
  if(tel){page.innerHTML=seul?`<p><a href="#/evolution">Toutes les ${mot.toLowerCase()}s</a></p><h1>${noms.get(seul)||c.nom}</h1><p>Dans ${c.nom}.</p>${titre(rec)}${titre(enn)}${camp.groupes.some(y=>y.cle===seul)?`<details><summary>Aussi dans ton camp, sans être recrutables (dévoile l’histoire)</summary>${corps(camp)}</details>`:''}`
   :`<h1>${c.nom}</h1>${filtresTel(l)}${raccourcis('evolution',i=>U[i].evolutions.length)}${titre(rec)}${titre(enn)}${camp.ids.size?`<details><summary>Aussi dans ton camp, sans être recrutables (dévoile l’histoire)</summary>${corps(camp)}</details>`:''}<p><small>Toutes difficultés réunies : en facile, certains adversaires n’apparaissent pas.</small></p>`;return;}
  page.innerHTML=`<h1>${c.nom}</h1><p>Seulement les unités qui jouent dans ${etat.scenario?'ce scénario':'cette campagne'}. L’étiquette signale celles que tu recrutes ou affrontes vraiment ; les autres sont leurs évolutions.</p>
  ${champCampagne()}
  <form class="ligne" id="tri"><label>Classer par<select name="tri">${options({race:'Race',faction:'Faction'},l.tri)}</select></label><label>${mot}<select name="groupe">${options({'':'Toutes',...Object.fromEntries([...noms].sort((a,b)=>a[1].localeCompare(b[1],'fr')))},l.groupe)}</select></label><label><input type="checkbox" name="choix" ${l.choix?'checked':''}> Seulement les arbres avec un choix à faire</label></form>
  <h2 class="camp-titre recrues">${rec.titre}</h2>${corps(rec)}<h2 class="camp-titre ennemis">${enn.titre}</h2>${corps(enn)}
  ${camp.ids.size?`<details><summary>Aussi dans ton camp, sans être recrutables : chefs, renforts, alliés (dévoile l’histoire)</summary>${corps(camp)}</details>`:''}
  <p><small>D’après les fichiers du jeu, toutes difficultés réunies : en facile, certains adversaires n’apparaissent pas. Un allié qui se retourne contre toi peut figurer des deux côtés. « Sans fiche » : unité propre à la campagne.</small></p>`;
}
let groupeTel='';
const triTel=l=>`<form class="ligne" id="tri"><label>Classer par<select name="tri">${options({race:'Race',faction:'Faction'},l.tri)}</select></label><label><input type="checkbox" name="choix" ${l.choix?'checked':''}> Avec un choix à faire</label></form>`;
let filtresOuverts=false;
const filtresTel=l=>`<details class="reglages filtres" ${filtresOuverts?'open':''}><summary>${etat.campagne?W.campagnes[etat.campagne].nom+(etat.scenario?' : un scénario':''):'Campagne et filtres'}</summary>${champCampagne()}${triTel(l)}</details>`;
function brancherListe(){
  const d=$('.filtres');if(d)d.ontoggle=()=>{filtresOuverts=d.open;};
  const l=etat.liste;if(!$('#tri'))return;$('#tri').onsubmit=e=>e.preventDefault();
  $('#tri').onchange=e=>{const n=e.target.name;l[n]=n==='choix'?e.target.checked:e.target.value;if(n==='tri')l.groupe='';garder();listeEvolutions();$(`#tri [name=${n}]`).focus();};
}
function listeEvolutions(){
  if(etat.campagne){listeCampagne();brancherListe();return;}
  const l=etat.liste,tous=groupesEvolution(l.tri,l.choix); if(l.groupe&&!tous.some(g=>g.cle===l.groupe)) l.groupe='';
  const tel=petit.matches,seul=tel?groupeTel:l.groupe,vus=seul?tous.filter(g=>g.cle===seul):tous,mot=l.tri==='faction'?'Faction':'Race';
  const r=(i,f)=>{const n=suites(i).sort(parForce),s=K.facultatives(i);return `<li><a class="noeud ${f?'facultatif':''}" href="#/${n.length?'evolution':'unites'}/${lien(i)}">${hex(i,'petit')}<span><strong>${U[i].nom}</strong><small>niveau ${U[i].niveau}${n.length>1?`, ${n.length} choix`:''}${f?`<br>Seulement dans : ${nomsCampagnes(f.campagnes)}`:''}</small></span></a>${n.length?`<ul>${n.map(k=>r(k,s.find(x=>x.id===k))).join('')}</ul>`:''}</li>`;};
  if(tel&&!seul){page.innerHTML=`<h1>Évolutions</h1>${champ('u','Chercher une unité')}${raccourcis('evolution',i=>U[i].evolutions.length)}${filtresTel(l)}${grilleRaces(tous.map(g=>tuile('evolution/groupe/'+lien(g.cle),g.arbres[0],g.nom,nombre(g.arbres.length,'arbre'))))}`;
    $('[name=u]').addEventListener('change',e=>{const i=trouver(e.target.value);if(i)location.hash='#/evolution/'+lien(i);});brancherListe();return;}
  if(tel){page.innerHTML=`<p><a href="#/evolution">Toutes les ${mot.toLowerCase()}s</a></p><h1>${vus.length?vus[0].nom:'Aucun arbre'}</h1><p>Du plus faible au plus fort, en descendant. Choisis une unité pour comparer ses voies.</p>${vus.map(g=>`<section class="groupe">${g.arbres.map(i=>`<div class="defile"><ul class="arbre">${r(i)}</ul></div>`).join('')}</section>`).join('')||'<p>Le filtre « Avec un choix à faire » masque ce groupe.</p>'}`;return;}
  page.innerHTML=`<h1>Toutes les évolutions</h1><p>Chaque arbre va du niveau le plus faible<span class="large">, à gauche,</span> au plus fort<span class="large">, à droite</span><span class="etroit">, en descendant</span>. Choisis une unité pour comparer ses voies.${etat.campagne?'':' En pointillés : les évolutions réservées à certaines campagnes.'}</p>
  ${champCampagne()}
  <form class="ligne" id="tri"><label>Classer par<select name="tri">${options({race:'Race',faction:'Faction'},l.tri)}</select></label><label>${mot}<select name="groupe">${options({'':'Toutes',...Object.fromEntries(tous.map(g=>[g.cle,g.nom]))},l.groupe)}</select></label><label><input type="checkbox" name="choix" ${l.choix?'checked':''}> Seulement les arbres avec un choix à faire</label></form>
  ${vus.map(g=>`<section class="groupe"><h2>${g.nom}</h2>${g.arbres.map(i=>`<div class="defile"><ul class="arbre">${r(i)}</ul></div>`).join('')}</section>`).join('')}`;
  brancherListe();
}
/* Téléphone : la page d'une évolution se lit par onglets. */
const ONGLETS=[['choix','Choix'],['voies','Voies'],['temps','Temps'],['comparer','Comparer'],['reglages','Réglages']];
let onglet={id:'',k:'choix'};
function poserOnglets(){
  const z=$('#onglets'),l=ONGLETS.filter(([k])=>$(`[data-onglet=${k}]`)&&$$(`[data-onglet=${k}]`).some(e=>e.textContent.trim()));if(!z)return;
  if(!l.some(([k])=>k===onglet.k))onglet.k='choix';
  z.innerHTML=l.map(([k,n])=>`<button type="button" data-k="${k}" ${k===onglet.k?'aria-current="true"':''}>${n}</button>`).join('');
  $$('[data-onglet]').forEach(e=>e.classList.toggle('cache',e.dataset.onglet!==onglet.k));
  $$('button',z).forEach(b=>b.onclick=()=>changerOnglet(b.dataset.k));
}
function changerOnglet(k){onglet.k=k;poserOnglets();const z=$('#onglets');$(`[data-k=${k}]`,z).focus({preventScroll:true});const h=$('h1',page).offsetTop-12;if(scrollY>h)scrollTo(0,Math.max(0,h));}
page.addEventListener('click',e=>{const b=e.target.closest('[data-vers]');if(b)changerOnglet(b.dataset.vers);});
function evolution(id,k){
  if(!id||!U[id]){groupeTel=id==='groupe'&&k||'';if(groupeTel&&!petit.matches){etat.liste.groupe=groupeTel;}listeEvolutions();return;}
  const tel=petit.matches;if(onglet.id!==id)onglet={id,k:'choix'};
  const situe=etat.armee.length>0||ennemis().length>0,c=K.comparer(id,ctx(),{bascules:true}),u=U[id],a=c.branches.length>1&&window.AVIS[id],g=c.branches[0];
  let v='';
  if(c.verdict.type==='aucune') v=sansFiche(id).length?'<p><strong>Une seule évolution, propre à cette campagne.</strong></p>':`<p><strong>${u.nom} est au bout de son évolution.</strong> Chaque palier d’XP lui donne encore 3 PV et un soin complet, mais l’XP sert mieux à d’autres.</p>`;
  if(c.verdict.type==='unique') v=`<p><strong>Aucun choix à faire : ${u.nom} devient ${K.facultatives(id).length?'normalement':'toujours'} ${U[g.id].nom}.</strong></p><p>La vraie question est de savoir s’il mérite l’XP. <a href="#/armee">Compare-le au reste de ton armée</a>.</p>`;
  if(c.verdict.type==='net') v=`<p><strong>${situe?`Prends ${U[g.id].nom}`:`À première vue, ${U[g.id].nom}`}</strong>, d’après le calcul (${Math.round(g.note)} contre ${Math.round(c.branches[1].note)}).</p>`;
  if(c.verdict.type==='serre') v=`<p><strong>Les deux premiers choix se valent</strong> : ${U[g.id].nom} et ${U[c.branches[1].id].nom} sont à ${c.verdict.ecart<1?'moins d’un point':Math.round(c.verdict.ecart)+' points'} d’écart. Décide selon l’avis ci-dessous et ta façon de jouer.</p>`;
  if(c.branches.length>1&&!situe) v+='<p>Je ne connais encore ni ton armée ni tes ennemis : ce résultat est provisoire. <a href="#/armee">Renseigne ton armée</a>, puis indique tes ennemis '+(tel?'dans <button type="button" class="lien" data-vers="reglages">Réglages</button>':'ci-dessous')+'.</p>';
  else if(c.branches.length>1&&!etat.armee.length) v+='<p><a href="#/armee">Renseigne ton armée</a> pour que le calcul tienne compte des rôles qui te manquent.</p>';
  const gagne=situe&&c.verdict.type==='net',croissant=[...c.branches].reverse(),et=K.etages(id,ctx()),notes=Object.fromEntries(et.flatMap(e=>e.unites.map(n=>[n.id,n])));
  const prises=c.branches.length>0;
  page.innerHTML=`<p><a href="#/evolution">Toutes les évolutions</a></p><h1>${u.nom}</h1>${tel?'<nav class="onglets" id="onglets" aria-label="Parties de la page"></nav>':''}<div data-onglet="choix">${a?`<p>${a.resume}</p>`:''}</div>
  <div data-onglet="reglages">${champCampagne()}</div><div data-onglet="choix"><div class="verdict">${v}</div>${rappelCampagne(id)}</div>${tel?'':'<nav class="sommaire" aria-label="Dans cette page"></nav>'}
  ${prises?`<div data-onglet="voies"><h2>Toutes les voies, jusqu’au dernier niveau</h2><p>${c.branches.length>1?'<span class="large">Les niveaux montent de gauche à droite.</span><span class="etroit">Les niveaux montent en descendant, chacun décalé à droite du précédent.</span> À chaque embranchement, la voie la mieux notée est en bas.':'<span class="large">Les niveaux montent de gauche à droite.</span><span class="etroit">Les niveaux montent en descendant.</span>'} Le chiffre est la note de l’unité à ce niveau.</p>${arbreNote(id,notes,gagne?g.id:null)}</div><div id="temps" data-onglet="temps"></div>`:''}
  <div data-onglet="reglages">${blocContexte()}${c.branches.length>1?blocPoids():''}</div>
  <div data-onglet="choix">  ${c.branches.length>1?`<h2>Le prochain choix</h2><p>De la moins bien notée<span class="large">, à gauche,</span> à la mieux notée<span class="large">, à droite</span><span class="etroit">, plus bas</span>.</p>`:prises?'<h2>Le prochain niveau</h2>':''}
  <div class="branches">${croissant.map(b=>`<section class="branche ${gagne&&b===g?'gagne':''}"><header>${hex(b.id)}<div><h3>${U[b.id].nom}</h3><small>${gagne&&b===g?'<b>Conseillé.</b> ':''}Note ${Math.round(b.note)}${b.chemin.length>1?`, puis ${b.chemin.slice(1).map(i=>U[i].nom).join(', ')}`:', dernier niveau'}</small></div></header>
   ${a?`<div class="avis"><p><strong>Avis :</strong> ${a.quand[b.id]}</p></div>`:''}
   ${tel?'<details><summary>Notes, pouvoirs et combats</summary>':''}${jauge('Attaque',b.parts.attaque)}${jauge('Défense',b.parts.defense)}${jauge('Rôle',b.parts.role)}${jauge('Mobilité',b.parts.mobilite)}${jauge('Atouts',b.parts.atouts)}
   ${blocAtouts(b)}
   <h4>Au combat</h4><ul>${b.raisons.map(r=>`<li>${r}</li>`).join('')}</ul>${tel?'</details>':''}</section>`).join('')}</div>
  ${a?`<p class="note"><strong>Le piège :</strong> ${a.piege}</p>`:''}</div>
  <div data-onglet="comparer">${prises?tableauArbre(et):''}</div>
  <div data-onglet="choix">  ${c.branches.length>1?`<h2>Ce qui changerait le conseil</h2>${c.bascules.length?`<p>J’ai refait le calcul dans d’autres circonstances. ${U[g.id].nom} ne serait plus premier si :</p><ul>${c.bascules.map(b=>`<li>${b.texte} : ${U[b.gagnant].nom} passe devant${b.ecart<3?', de peu':''}.</li>`).join('')}</ul>`:`<p>J’ai refait le calcul contre chaque faction, de jour, de nuit, pour une campagne courte ou longue, et avec ses rôles déjà couverts : ${U[g.id].nom} reste premier. Ton style de jeu peut quand même justifier l’autre voie.</p>`}`:''}
  <details><summary>Comment la note est calculée</summary><p>Chaque évolution combat tous les ennemis indiqués, en attaque puis en défense, aux heures choisies, une fois en pleine santé et une fois avec 40 % des PV des deux côtés. La note d’attaque et de défense compare la part de PV prise à l’ennemi et la part perdue ; une mort pèse davantage. Les pouvoirs de combat, comme l’initiative ou la magie, sont donc compris dans ces deux notes.</p><p>« Rôle » compte le soin, le commandement, la magie, le ralentissement et les autres besoins d’une armée. « Atouts » ajoute ce que ces calculs ne voient pas : régénération, tirailleur, invisibilité, poison qui dure… Sa valeur est un jugement de ma part, pas une mesure.</p><p>Le prochain niveau compte pour ${Math.round(K.HORIZONS[etat.horizon].part*100)} %, la moyenne des niveaux suivants pour le reste. « Avis » est un texte rédigé, distinct du calcul.</p></details></div>`;
  if(prises) blocTemps(id);
  if(tel)poserOnglets();
  const titres=$$('h2',page);if(!tel&&titres.length>1){const s=$('.sommaire');s.innerHTML=`<span>Aller à :</span>${titres.map((h,n)=>`<button type="button" data-titre="${n}">${h.textContent.replace(/ \?$/,'').replace(/,.*/,'')}</button>`).join('')}`;
    $$('button',s).forEach(b=>b.onclick=()=>{const h=titres[b.dataset.titre];h.tabIndex=-1;h.scrollIntoView();h.focus({preventScroll:true});});}
  brancherContexte(()=>evolution(id));
}
function armee(){
  const r=etat.armee.length?K.classer(etat.armee,ctx()):[],manque=etat.armee.length?K.rolesManquants(etat.armee.map(u=>u.id)):[];
  const cibles=(ennemis().length?ennemis():['Elvish Fighter','Orcish Grunt','Spearman','Skeleton']).slice(0,5);
  page.innerHTML=`<h1>À qui donner l’XP ?</h1><p>Ajoute tes unités. Le carnet classe celles qui profiteront le plus du prochain coup fatal.</p>
  ${champCampagne()}
  <form class="reglages" data-form="membre"><div class="ligne">${champ('u','Unité')}<label>XP actuelle<input type="number" name="xp" min="0" value="0"></label><label>XP requise<input type="number" name="max" min="1" placeholder="auto"></label><label>PV actuels<input type="number" name="pv" min="1" placeholder="max"></label><button class="principal">Ajouter à l’armée</button></div><small>« XP requise » : recopie le chiffre du jeu s’il diffère. Il baisse avec le trait intelligent et peut changer selon la campagne.</small></form>
  ${blocContexte()}
  ${r.length?`<div class="verdict"><p>${r[0].fin?'Toutes tes unités sont au niveau maximum.':`<strong>Priorité : ${U[r[0].id].nom}</strong> (${r[0].xp} XP sur ${r[0].xpMax}).`}</p>${manque.length?`<p>Rôles qui manquent à ton armée : ${manque.map(k=>K.ROLES[k].nom).join(', ')}.</p>`:'<p>Tous les rôles de base sont couverts.</p>'}</div>
  ${r.map(m=>`<section class="rang">${hex(m.id)}<div><h3>${U[m.id].nom} <small>${m.xp} XP sur ${m.xpMax}</small></h3><div class="ligne suivi">${[['xp','XP',etat.armee[m.index].xp||0,0,''],['xpMax','XP requise',etat.armee[m.index].xpMax||'',1,m.xpMax],['pv','PV',etat.armee[m.index].pv||'',1,C.creer(U[m.id],{traits:m.traits}).pvMax]].map(([c,t,v,min,vide])=>`<label>${t}<input type="number" data-suivi="${m.index}-${c}" min="${min}" value="${v}" placeholder="${vide}"></label>`).join('')}</div><ul>${m.raisons.map(x=>`<li>${x}</li>`).join('')}</ul>
   ${m.fin?'':`<details><summary>Quelles cibles peut-il achever ?</summary><table><thead><tr><th scope="col">Ennemi</th><th scope="col">PV restants, au plus</th><th scope="col">Avec</th><th scope="col">Risque de mourir</th></tr></thead><tbody>${cibles.map(e=>{const s=K.seuilCoupFatal(m.id,e,{...ctx(),traits:m.traits,pv:m.pv,bonusHeure:0});return `<tr><th scope="row">${U[e].nom}</th>${s.pv?`<td>${s.pv}</td><td>${s.arme.nom}</td><td>${pc(s.mort)}</td>`:'<td colspan="3">Aucun coup fiable</td>'}</tr>`;}).join('')}</tbody></table><small>Seuil : au moins ${pc(K.CHANCE_VISEE)} de chance de tuer, à l’aube ou au crépuscule, sur le terrain choisi.</small></details>`}
   <p style="margin:10px 0 0">${m.choix?`<a href="#/evolution/${lien(m.id)}">Choisir son évolution</a> `:''}<button type="button" data-combattre="${m.index}">Simuler un combat</button> <button type="button" data-oter="${m.index}">Retirer</button></p></div>
   <div>${jauge('Proche du but',m.parts.proximite)}${jauge('Gain au combat',m.parts.gain)}${jauge('Rôle comblé',m.parts.role)}${jauge('Solidité',m.parts.solidite)}</div></section>`).join('')}
  <p style="margin-top:18px"><small>La priorité pèse ces quatre critères à ${Object.values(K.POIDS_XP).join(', ')} %. Elle ignore ton attachement à une unité et les pertes probables du prochain combat : à toi d’en juger.</small></p>`:'<p>Ton armée est vide. Ajoute une première unité ci-dessus ; elle restera enregistrée dans ce navigateur.</p>'}`;
  $('[data-form=membre]').onsubmit=e=>{e.preventDefault();const f=e.target,i=trouver(f.u.value);if(!i){f.u.setCustomValidity('Choisis une unité dans la liste.');f.u.reportValidity();f.u.oninput=()=>f.u.setCustomValidity('');return;}
   etat.armee.push({id:i,xp:+f.xp.value||0,...(+f.max.value?{xpMax:+f.max.value}:{}),...(+f.pv.value?{pv:+f.pv.value}:{})});garder();armee();$('[name=u]').focus();};
  $$('[data-combattre]').forEach(b=>b.onclick=()=>{const m=etat.armee[b.dataset.combattre];Object.assign(duel,{a:m.id,pa:m.pv||'',tra:m.traits||[],arme:null});garder();location.hash='#/combat';});
  // différé : la tabulation vers le champ suivant se termine avant de refaire la page
  $$('[data-suivi]').forEach(s=>s.onchange=()=>{const [i,c]=s.dataset.suivi.split('-'),m=etat.armee[i],v=Math.floor(+s.value||0),max=C.creer(U[m.id],{traits:m.traits}).pvMax;
    if(c==='xp') m.xp=Math.max(0,v); else if(v>0&&!(c==='pv'&&v>=max)) m[c]=v; else delete m[c];
    garder();setTimeout(()=>{const a=document.activeElement,k=a&&a.dataset.suivi,y=scrollY;armee();scrollTo(0,y);if(k)$(`[data-suivi="${k}"]`).focus({preventScroll:true});});});
  $$('[data-oter]').forEach(b=>b.onclick=()=>{const i=+b.dataset.oter,[m]=etat.armee.splice(i,1),y=scrollY;garder();armee();scrollTo(0,y);
    const a=document.createElement('div');a.className='annuler';a.innerHTML=`<span role="status">${U[m.id].nom} : retrait effectué.</span> <button type="button" class="principal">Annuler</button> <button type="button">Fermer</button>`;page.append(a);
    const [oui,non]=$$('button',a);oui.focus({preventScroll:true});oui.onclick=()=>{const y=scrollY;etat.armee.splice(i,0,m);garder();armee();scrollTo(0,y);$(`[data-oter="${i}"]`).focus({preventScroll:true});};non.onclick=()=>{a.remove();page.focus({preventScroll:true});};});
  brancherContexte(armee);
}
const duel=etat.duel={a:'Dwarvish Fighter',d:'Elvish Fighter',ta:'flat',td:'forest',pa:'',pd:'',h:'dawn',cmd:false,dos:false,len:false,arme:null,...etat.duel};
if(!U[duel.a]) duel.a='Dwarvish Fighter'; if(!U[duel.d]) duel.d='Elvish Fighter';
for(const t of ['ta','td']) if(!W.terrains[duel[t]]) duel[t]='flat'; if(!W.heures.some(h=>h.id===duel.h)) duel.h='dawn';
/* Le détail d'un échange : calcul d'un coup, déroulé, puis toutes les issues. */
function detailCoups(A,D,l,o){
  const num=x=>String(+x.toFixed(2)).replace('.',','),r=l.find(x=>x.arme.nom+x.arme.portee===duel.arme)||l[0],d=C.detail(A,D,r,o),fois=x=>x===1?'sans effet':`× ${num(x)}`;
  const deux=f=>`<td>${f(d.moi)}</td><td>${d.lui?f(d.lui):'–'}</td>`,effets=[...new Set([d.moi,d.lui].filter(Boolean).flatMap(x=>x.effets.map(e=>e[0])))];
  const lignes=[['Arme',x=>`${maj(x.arme.nom)}<small>${portee(x.arme.portee)}, ${W.types[x.arme.type]}</small>`],['Dégâts de base',x=>x.base],
    ...effets.map(n=>[maj(n),x=>{const e=x.effets.find(q=>q[0]===n);return e?fois(e[1]):'–';}]),
    ['Heure',x=>x.heure?plus(x.heure)+' %':'sans effet'],...(d.moi.chef?[['Chef à côté',x=>x.chef?plus(x.chef)+' %':'–']]:[]),
    ['Dégâts selon la résistance de la cible',x=>x.resistance?`${plus(-x.resistance)} %${x.inebranlable?'<small>doublée : inébranlable</small>':''}`:'sans effet'],
    ['Avant arrondi',x=>num(x.exact)],['Dégâts par touche',x=>`<b>${x.final}</b>`],
    ['Chance de toucher',x=>`<b>${x.chance} %</b><small>${x.raison==='terrain'?`la cible se défend à ${100-x.chanceTerrain} %`:`${x.raison}, au lieu de ${x.chanceTerrain} % sur ce terrain`}</small>`],
    ['Nombre de coups',x=>`${x.nombre}${x.nombre!==x.nombreBase?`<small>au lieu de ${x.nombreBase} : unité blessée</small>`:''}`],['Total si tout touche',x=>x.nombre*x.final]];
  const pas=C.derouler(r.parametres),vus=pas.slice(0,12),lent=[r.arme,r.riposte].some(w=>w&&C.a(w,'slow'));
  const issues=(c,u)=>{const m=new Map();r.etats.forEach(e=>{const v=Math.max(0,e[c]);m.set(v,(m.get(v)||0)+e.p);});let t=[...m].filter(x=>x[1]>1e-6);const tot=t.length;if(tot>10)t=t.sort((a,b)=>b[1]-a[1]).slice(0,10);t.sort((a,b)=>a[0]-b[0]);const reste=1-t.reduce((s,x)=>s+x[1],0);
    return t.map(([v,p])=>jauge(v?`${v} PV`:'Mort',p*100,c==='pvA'?'moi':'eux',pc(p))).join('')+(tot>10?`<p><small>Et ${tot-10} autres issues, ${pc(reste)} au total.</small></p>`:'');};
  $('#detail').innerHTML=`<h2>Le détail des coups</h2>${l.length>1?`<div class="ligne" role="group" aria-label="Arme à détailler">${l.map(x=>`<button type="button" data-arme="${x.arme.nom+x.arme.portee}" aria-pressed="${x===r}" class="${x===r?'principal':''}">${maj(x.arme.nom)}${x===l[0]?' (meilleure)':''}</button>`).join('')}</div>`:''}
  <h3>1. Ce que vaut un coup</h3><div class="defile"><table class="coup"><thead><tr><td></td><th scope="col">${hex(duel.a,'petit')}${A.nom}</th><th scope="col">${hex(duel.d,'petit','bleu')}${D.nom}${d.lui?', en riposte':''}</th></tr></thead><tbody>${lignes.map(([n,f])=>`<tr><th scope="row">${n}</th>${deux(f)}</tr>`).join('')}</tbody></table></div>
  ${d.lui?'':`<p>${D.nom} ne riposte pas : aucune arme de ${portee(r.arme.portee)}.</p>`}
  <p><small>L’heure et le chef s’additionnent, puis la résistance s’applique. Le résultat est arrondi au plus proche.${lent?' Une unité touchée par le ralentissement frappe ensuite deux fois moins fort : le déroulé en tient compte.':''}</small></p>
  <h3>2. Le déroulé, coup par coup</h3><div class="defile"><table class="deroule"><thead><tr><th scope="col">Coup</th><th scope="col">Qui frappe</th><th scope="col">S’il touche</th><th scope="col">Ennemi mort</th><th scope="col">Toi mort</th><th scope="col">PV ennemis, en moyenne</th><th scope="col">Tes PV, en moyenne</th></tr></thead><tbody>${vus.map((e,i)=>{const moi=e.qui==='A',x=moi?d.moi:d.lui;return `<tr><th scope="row">${i+1}</th><td><span class="qui">${hex(moi?duel.a:duel.d,'mini',moi?'rouge':'bleu')}${moi?A.nom:D.nom}</span></td><td>${x.final} dégâts, à ${x.chance} %</td><td>${pc(e.tue)}</td><td>${pc(e.mort)}</td><td>${virgule(e.pvD,1)}</td><td>${virgule(e.pvA,1)}</td></tr>`;}).join('')}</tbody></table></div>
  <p><small>Les chances de mort sont cumulées depuis le début. Le combat s’arrête dès qu’une unité meurt.${pas.length>12?` Seuls les 12 premiers coups sont montrés, sur ${pas.length} au plus.`:''}</small></p>
  <h3>3. Les issues possibles</h3><div class="duel"><div><h4>PV restants : ${A.nom}</h4>${issues('pvA')}</div><div><h4>PV restants : ${D.nom}</h4>${issues('pvD')}</div></div>`;
  $$('[data-arme]').forEach(b=>b.onclick=()=>{duel.arme=b.dataset.arme;garder();detailCoups(A,D,l,o);$('[data-arme][aria-pressed=true]').focus({preventScroll:true});});
}
/* Traits connus seulement pour une unité importée ou enregistrée avec eux. */
const desTraits=(l,b)=>l&&l.length?`<${b} class="traits">${l.map(x=>W.traits[x].nom).join(', ')}</${b}>`:'';
function combat(a,d){
  if(U[a]&&a!==duel.a) {duel.a=a;duel.pa='';duel.tra=[];duel.arme=null;} if(U[d]&&d!==duel.d){duel.d=d;duel.pd='';duel.trd=[];duel.cmdd=0;}
  garder();
  const h=W.heures.find(x=>x.id===duel.h),A=C.creer(U[duel.a],{terrain:duel.ta,pv:+duel.pa||undefined,commandement:duel.cmd===true?25:+duel.cmd||0,traits:duel.tra}),D=C.creer(U[duel.d],{terrain:duel.td,pv:+duel.pd||undefined,ralenti:duel.len,traits:duel.trd,commandement:duel.cmdd||0}),o={bonusHeure:h.bonus,dos:duel.dos};
  const l=A.attaques.map(w=>C.combat(A,D,{...o,arme:w})).sort((x,y)=>C.interet(y)-C.interet(x)),r=l[0];
  const camp=(c,t,id,u,te,pv)=>`<section class="camp ${c==='d'?'eux':''}"><div class="tete">${hex(id,'',c==='d'?'bleu':'rouge')}<div><h2>${t}</h2><small>${u.nom}, ${W.alignements[u.align]}</small>${desTraits(duel['tr'+c],'small')}</div></div><div class="ligne">${champ(c,'Unité',id,c==='d'?'bleu':'rouge')}${champTerrain('Terrain',`name="t${c}"`,te,{def:u.def,dep:U[id].dep})}<label>PV<input type="number" name="p${c}" min="1" max="${u.pvMax}" value="${pv}" placeholder="${u.pvMax}"></label></div><small>Défense ici : ${u.def[te]} %</small></section>`;
  /* Téléphone : deux fiches face à face, chaque valeur est un bouton. */
  const fiche=(c,t,id,u,te,pv)=>`<section class="camp ${c==='d'?'eux':''}"><input type="hidden" name="${c}" data-unite="${c==='d'?'bleu':'rouge'}" data-titre="${t}" value="${etiquette(id)}"><button type="button" class="qui-combat" data-choisir="${c}" aria-label="${t} : ${u.nom}. Changer">${hex(id,'',c==='d'?'bleu':'rouge')}<strong>${u.nom}</strong>${desTraits(duel['tr'+c],'small')}</button>${champTerrain(t+' : terrain',`name="t${c}"`,te,{def:u.def,dep:U[id].dep},true)}<button type="button" class="pv" data-pv="${c}"><span>PV</span><b>${pv||u.pvMax}</b> sur ${u.pvMax}</button></section>`;
  let avis='Cette unité n’a aucune attaque.';
  if(r){const v=C.interet(r);avis=v>.25?'Attaque : l’échange t’est nettement favorable.':v>.05?'Attaque plutôt favorable.':v>-.05?'Échange équilibré : attaque seulement si un autre allié peut conclure.':'Évite : tu risques d’y perdre plus que l’ennemi.';}
  const lim=r?C.limites(A,D,r.arme,r.riposte):[];
  const tel=petit.matches,aide=`${champCampagne()}<p><small>En ouvrant la liste des unités, tu trouves d’abord ton armée${adversaires().length?' et les adversaires du scénario':', et les adversaires de ton scénario si tu l’as choisi ci-dessus'}.</small></p>`,barreHeures=tel
   ?`<fieldset class="heures"><legend>Heure : <b>${h.nom}</b></legend>${W.heures.map(x=>`<label><input type="radio" name="h" value="${x.id}" aria-label="${x.nom}" ${x.id===duel.h?'checked':''}><img src="images/${x.img}" alt=""></label>`).join('')}</fieldset>`:'';
  const perte=(x,toi)=>{const v=virgule(Math.abs(x),1);return x<-.05?`${toi?"gagnes ":"gagne "}≈ ${v} PV`:`${toi?"":"perd "}≈ ${v} PV`;};
  const option=(n,t)=>`<label><input type="checkbox" name="${n}" ${duel[n]?'checked':''}><span>${t}</span></label>`;
  page.innerHTML=`<h1>Est-ce que j’attaque ?</h1>${tel?`<div class="verdict resultat" aria-live="polite"><p><strong>${avis}</strong></p>${r?`<p class="chiffres"><span><b class="tue">${pc(r.tue)}</b> de le tuer</span><span><b class="meurt">${pc(r.mort)}</b> de mourir</span></p><p class="arme"><b>${maj(r.arme.nom)}</b> : il ${perte((+duel.pd||D.pvMax)-r.pvMoyenDefenseur)}, toi ${perte((+duel.pa||A.pvMax)-r.pvMoyenAttaquant,1)}.</p>`:''}</div>
  <form id="duel" class="duel-tel"><div class="duel">${fiche('a','Ton unité',duel.a,A,duel.ta,duel.pa)}${fiche('d','L’ennemi',duel.d,D,duel.td,duel.pd)}</div>${barreHeures}<div class="options">${option('cmd','Chef à côté')}${option('dos','Allié derrière')}${option('len','Ralenti')}</div></form>
  `:`${aide}<form id="duel"><div class="duel">${camp('a','Ton unité',duel.a,A,duel.ta,duel.pa)}${camp('d','L’ennemi',duel.d,D,duel.td,duel.pd)}</div>
  <fieldset class="heures"><legend>Heure</legend>${W.heures.map(x=>`<label><input type="radio" name="h" value="${x.id}" ${x.id===duel.h?'checked':''}><img src="images/${x.img}" alt="">${x.nom}</label>`).join('')}</fieldset>
  <div class="ligne"><label><input type="checkbox" name="cmd" ${duel.cmd?'checked':''}> Un chef à côté (+${+duel.cmd>1?duel.cmd:25} %)</label><label><input type="checkbox" name="dos" ${duel.dos?'checked':''}> Un allié derrière l’ennemi</label><label><input type="checkbox" name="len" ${duel.len?'checked':''}> Ennemi déjà ralenti</label>${duel.cmdd?`<span>Un chef ennemi l’aide : +${duel.cmdd} %</span>`:''}</div></form>
  <div class="verdict ancre" aria-live="polite"><p><strong>${avis}</strong></p>${r?`<p>Meilleure arme : ${r.arme.nom}. Tu tues dans ${pc(r.tue)} des cas et tu meurs dans ${pc(r.mort)}.</p>`:''}</div>
`}${r?`${tel?'':jauge('Tuer l’ennemi',r.tue*100,'moi',pc(r.tue))+jauge('Mourir',r.mort*100,'eux',pc(r.mort))}
  ${tel?(r.premier==='defenseur'?'<p>Grâce à l’initiative, l’ennemi frappe en premier.</p>':''):`<p style="margin-top:16px">En moyenne, il te reste ${r.pvMoyenAttaquant.toFixed(1).replace('.',',')} PV sur ${A.pvMax}, et ${r.pvMoyenDefenseur.toFixed(1).replace('.',',')} sur ${D.pvMax} à l’ennemi. ${r.premier==='defenseur'?'Grâce à l’initiative, l’ennemi frappe en premier.':''}</p>`}
  <h2>Toutes tes armes</h2><div class="defile"><table><thead><tr><th scope="col">Arme</th><th scope="col">Tes coups</th><th scope="col">Sa riposte</th><th scope="col">Tuer</th><th scope="col">Mourir</th></tr></thead><tbody>${l.map(x=>`<tr><th scope="row">${maj(x.arme.nom)}<small>${[portee(x.arme.portee),W.types[x.arme.type],sp(x.arme)].filter(Boolean).join(', ')}</small></th><td>${x.nombre} × ${x.degats} à ${pc(x.chance)}</td><td>${x.riposte?`${x.nombreRiposte} × ${x.degatsRiposte} à ${pc(x.chanceRiposte)}`:'aucune'}</td><td>${pc(x.tue)}</td><td>${pc(x.mort)}</td></tr>`).join('')}</tbody></table></div>
  ${tel?`<details class="reglages" id="plier" ${duel.plie===false?'open':''}><summary>Voir le détail des coups</summary><div id="detail"></div></details>`:'<div id="detail"></div>'}
  ${lim.map(t=>`<p class="note">${t}</p>`).join('')}<p><small>Probabilités exactes, ${[duel.tra,duel.trd].some(x=>x&&x.length)?'avec les traits affichés':'sans les traits'}. Le choix de l’arme de riposte est une approximation de celui du jeu. Le conseil ne voit pas la suite du tour : regarde aussi où ton unité se retrouve.</small></p>`:''}${tel?`<h2>Ma campagne</h2>${aide}`:''}`;
  if(r) detailCoups(A,D,l,o);
  if($('#plier'))$('#plier').ontoggle=e=>{duel.plie=!e.target.open;garder();};
  $$('[data-pv]').forEach(b=>b.onclick=()=>reglerPv(b.dataset.pv,b.dataset.pv==='a'?A:D));
  const f=$('#duel'); f.onsubmit=e=>e.preventDefault();
  f.onchange=e=>{const n=e.target.name,v=e.target;if(n==='a'||n==='d'){const i=trouver(v.value);if(!i){v.setCustomValidity('Choisis une unité dans la liste.');v.reportValidity();v.oninput=()=>v.setCustomValidity('');return;}const m=n==='a'&&v.dataset.membre!==''&&etat.armee[v.dataset.membre];duel[n]=i;duel['p'+n]=m&&m.pv||'';duel['tr'+n]=m&&m.traits||[];if(n==='d')duel.cmdd=0;duel.arme=null;}
   else if(v.type==='checkbox') duel[n]=v.checked; else duel[n]=v.value;
   history.replaceState(history.state,'',`#/combat/${lien(duel.a)}/${lien(duel.d)}`);combat();const s=v.type==='radio'?`[name=h][value=${v.value}]`:`[name=${n}]`;viser(s);};
}
/* PV sans clavier : curseur et gros boutons ; le verdict se recalcule pendant le réglage. */
function reglerPv(c,u){
  const max=u.pvMax,lire=()=>+duel['p'+c]||max;
  ouvrirFeuille(`PV : ${u.nom}`,`<div class="regle"><button type="button" data-pas="-1" aria-label="Un PV de moins">−</button><output><b></b> sur ${max}</output><button type="button" data-pas="1" aria-label="Un PV de plus">+</button></div><input type="range" min="1" max="${max}" aria-label="PV"><div class="regle"><button type="button" data-part="4">Un quart</button><button type="button" data-part="2">Moitié</button><button type="button" data-part="1">Tous ses PV</button></div>`);
  const i=$('input',feuille),montrer=()=>{i.value=lire();$('output b',feuille).textContent=lire();};
  const mettre=v=>{v=Math.max(1,Math.min(max,Math.round(v)));if(v!==lire()){duel['p'+c]=v===max?'':v;const y=scrollY;combat();scrollTo(0,y);}montrer();};
  $$('[data-pas]',feuille).forEach(b=>b.onclick=()=>mettre(lire()+ +b.dataset.pas));$$('[data-part]',feuille).forEach(b=>b.onclick=()=>mettre(max/b.dataset.part));i.oninput=()=>mettre(+i.value);
  feuille.onclose=()=>{feuille.onclose=null;const b=$(`[data-pv=${c}]`);if(b)b.focus({preventScroll:true});};
  scrollTo(0,0);montrer();
}
/* Téléphone : recherche, armée et races d'abord ; une race ouvre sa liste, du plus faible au plus fort. */
function unitesTel(race,q){
  const R=RACES.find(x=>x.cle===race),rang=(a,b)=>U[a].niveau-U[b].niveau||U[a].nom.localeCompare(U[b].nom,'fr');
  if(R){const l=ORDRE.filter(i=>U[i].race===race),niv=[...new Set(l.map(i=>U[i].niveau))].sort();
    page.innerHTML=`<p><a href="#/unites">Toutes les races</a></p><h1>${R.nom}</h1>${niv.map(n=>`<h2 class="niveau">Niveau ${n}</h2>${grilleRaces(l.filter(i=>U[i].niveau===n).sort(rang).map(i=>tuile('unites/'+lien(i),i,U[i].nom,`${U[i].cout} or, ${U[i].pv} PV`)))}`).join('')}`;return;}
  page.innerHTML=`<h1>Unités</h1><form id="filtres"><label>Chercher par nom<input name="q" type="search" enterkeyhint="search" autocomplete="off"></label></form><p id="compte" aria-live="polite"></p><div id="resultats"></div>`;
  const i=$('#filtres input'),voir=()=>{const m=simple(i.value).split(/\s+/).filter(Boolean),l=m.length?ORDRE.filter(u=>m.every(x=>cherche.get(u).includes(x))).sort(rang):[];
    $('#compte').textContent=!m.length?'':l.length?nombre(l.length,'unité'):'Aucune unité ne correspond. Essaie le nom anglais.';
    $('#resultats').innerHTML=m.length?grilleRaces(l.map(u=>tuile('unites/'+lien(u),u,U[u].nom,`niveau ${U[u].niveau}`))):`${raccourcis('unites')}<h2>Par race</h2>${grilleRaces(RACES.map(x=>tuile('unites?race='+x.cle,x.modele,x.nom,nombre(x.n,'unité'))))}`;};
  i.value=q||(history.state&&history.state.q)||'';i.oninput=()=>{history.replaceState({...history.state,q:i.value},'');voir();};$('#filtres').onsubmit=e=>{e.preventDefault();i.blur();};voir();
}
function unites(id,q,race){
  if(U[id]) return fiche(id);
  if(petit.matches) return unitesTel(race,q);
  const f={race:race||'',niveau:'',...(history.state&&history.state.filtres),...(q?{q}:{})};f.q=f.q||'';
  page.innerHTML=`<h1>Unités</h1><form class="ligne" id="filtres"><label>Nom<input name="q" type="search" value=""></label><label>Peuple<select name="race"><option value="">Tous</option>${Object.entries(W.races).filter(([k])=>Object.values(U).some(u=>u.race===k)).map(([k,r])=>`<option value="${k}">${r.nom}</option>`).join('')}</select></label><label>Niveau<select name="niveau"><option value="">Tous</option>${[0,1,2,3,4,5].map(n=>`<option>${n}</option>`).join('')}</select></label></form><p id="compte" aria-live="polite"></p><ul class="grille" id="resultats"></ul>`;
  for(const k in f) $(`#filtres [name=${k}]`).value=f[k];
  const sans=t=>t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const voir=()=>{const l=Object.keys(U).filter(i=>(!f.q||sans(etiquette(i)).includes(sans(f.q)))&&(!f.race||U[i].race===f.race)&&(f.niveau===''||U[i].niveau===+f.niveau)).sort((a,b)=>U[a].niveau-U[b].niveau||U[a].nom.localeCompare(U[b].nom,'fr'));
   $('#compte').textContent=l.length?`${l.length} unité${l.length>1?'s':''}`:'Aucune unité ne correspond. Essaie le nom anglais ou retire un filtre.';$('#resultats').innerHTML=l.map(i=>`<li>${noeud(i,{taille:'petit'})}</li>`).join('');};
  $('#filtres').oninput=e=>{f[e.target.name]=e.target.value;history.replaceState({...history.state,filtres:f},'');voir();};$('#filtres').onsubmit=e=>e.preventDefault();voir();
}
function fiche(id){
  const u=U[id],par=Object.keys(U).filter(i=>U[i].evolutions.includes(id));let rac=id;const vus=new Set();while(!vus.has(rac)){vus.add(rac);const p=Object.keys(U).find(i=>U[i].evolutions.includes(rac));if(p)rac=p;}
  const pouv=[...u.capacites.map(c=>[c.nom,W.capacites[c.id]]),...u.attaques.flatMap(w=>w.speciales.map(s=>[s.nom,W.speciales[s.id]]))],uniq=[...new Map(pouv).entries()];
  page.innerHTML=`<p><a href="#/unites">Toutes les unités</a></p><div class="fiche"><div><h1>${u.nom}</h1><p>${u.en===u.nom?'':u.en+'. '}${W.races[u.race].nom}, niveau ${u.niveau}, ${W.alignements[u.align]}.</p>
  <div class="defile"><table><thead><tr><th scope="col">Coût</th><th scope="col">PV</th><th scope="col">Mouvement</th><th scope="col">XP requise</th></tr></thead><tbody><tr><td>${u.cout} or</td><td>${u.pv}</td><td>${u.pm}</td><td>${u.xp}</td></tr></tbody></table></div>
  <p>${u.evolutions.length?`<a class="bouton principal" href="#/evolution/${lien(id)}">${u.evolutions.length>1?'Choisir son évolution':'Voir son évolution'}</a> `:''}${u.attaques.length?`<a class="bouton" href="#/combat/${lien(id)}/Elvish%20Fighter">Simuler un combat</a>`:''}</p>${rappelCampagne(id)}
  <h2>Attaques</h2>${u.attaques.length?`<div class="defile"><table><tbody>${u.attaques.map(w=>`<tr><td><img src="images/${encodeURI(w.icone)}" alt="" width="44"></td><th scope="row">${maj(w.nom)}<small>${portee(w.portee)}</small></th><td>${w.degats}-${w.nombre}</td><td>${W.types[w.type]}</td><td>${sp(w)}</td></tr>`).join('')}</tbody></table></div>`:'<p>Aucune.</p>'}
  ${uniq.length?`<h2>Capacités</h2>${uniq.map(([n,c])=>`<p><strong>${maj(n)}.</strong> ${c.desc.replace(/\n+/g,' ')}</p>`).join('')}`:''}
  <h2>Résistances</h2>${Object.entries(u.res).map(([t,v])=>jauge(maj(W.types[t]),Math.abs(v),v<0?'moi':'',plus(v)+' %')).join('')}<p><small>En rouge, une faiblesse : l’unité subit plus de dégâts.</small></p></div>
  <aside>${u.portrait?`<img src="images/${encodeURI(u.portrait)}" alt="Portrait : ${u.nom}">`:hex(id,'grand')}</aside></div>
  <h2>Terrain</h2><div class="defile"><table><thead><tr><th scope="col">Terrain</th><th scope="col">Défense</th><th scope="col">Coût de déplacement</th></tr></thead><tbody>${Object.entries(W.terrains).filter(([t])=>u.dep[t]<99).sort((a,b)=>u.def[b[0]]-u.def[a[0]]).map(([t,n])=>`<tr><th scope="row"><img src="images/${n.img}" alt="" width="30" style="vertical-align:middle"> ${n.nom}</th><td>${u.def[t]} %</td><td>${u.dep[t]}</td></tr>`).join('')}</tbody></table></div>
  <h2>Arbre d’évolution</h2>${arbre(rac,[])}${par.length>1?`<p><small>Aussi issu de : ${par.map(i=>U[i].nom).join(', ')}.</small></p>`:''}
  ${u.traits.length?`<h2>Traits possibles</h2>${u.traits.map(t=>`<p><strong>${maj(W.traits[t].nom)}.</strong> ${W.traits[t].desc.split('\n')[0]}</p>`).join('')}`:''}${u.desc?`<h2>Histoire</h2><p>${u.desc.replace(/\n+/g,'</p><p>')}</p>`:''}`;
}
/* Le coach propose d'abord ce qui a été raté, en commençant par le thème le plus fragile. */
function prochaine(){
  const fragile={}; for(const x of SITUATIONS){const c=etat.coach[x.id]; if(c) fragile[x.theme]=(fragile[x.theme]||0)+(c.rates||0)-(c.ok?.5:0);}
  const rang=x=>-(fragile[x.theme]||0), rates=SITUATIONS.filter(x=>etat.coach[x.id]&&!etat.coach[x.id].ok), neuves=SITUATIONS.filter(x=>!etat.coach[x.id]);
  const ordre=PALIERS.map(p=>p.id), tri=l=>l.map((x,i)=>[x,i]).sort(([a,i],[b,j])=>rang(a)-rang(b)||ordre.indexOf(a.palier)-ordre.indexOf(b.palier)||i-j).map(x=>x[0]);
  // une situation ratée revient après une autre du même thème, si elle existe
  const r=tri(rates)[0]; if(r){const v=neuves.find(x=>x.theme===r.theme); return v||r;}
  return tri(neuves)[0];
}
function coach(id){
  const s=SITUATIONS.find(x=>x.id===id);
  if(!s){
    const faits=SITUATIONS.filter(x=>etat.coach[x.id]),rates=faits.filter(x=>!etat.coach[x.id].ok),suite=prochaine();
    page.innerHTML=`<h1>Le coach</h1><p>Décide, donne ta raison, puis vois ce que dit le calcul. La raison compte autant que le choix : une bonne décision prise au hasard ne se répète pas.</p>
    <div class="verdict"><p>${!faits.length?'Commence par la première situation.':rates.length?`À retravailler : ${[...new Set(rates.map(x=>THEMES[x.theme]))].join(', ')}.`:faits.length===SITUATIONS.length?'Toutes les situations sont réussies.':'Bon début, continue.'}</p>${suite?`<p><a class="bouton principal" href="#/coach/${suite.id}">${faits.length?'Continuer':'Commencer'} : ${suite.titre}</a></p>`:''}</div>
${PALIERS.map(p=>`<h2>${p.nom}</h2><div class="defile"><table class="pleine"><thead><tr><th scope="col">Situation</th><th scope="col">Thème</th><th scope="col">Résultat</th></tr></thead><tbody>${SITUATIONS.filter(x=>x.palier===p.id).map(x=>`<tr><th scope="row"><a href="#/coach/${x.id}">${x.titre}</a></th><td>${maj(THEMES[x.theme])}</td><td>${!etat.coach[x.id]?'À faire':etat.coach[x.id].ok?'Réussie':'À revoir'}</td></tr>`).join('')}</tbody></table></div>`).join('')}`; return;
  }
  const q=(n,t,l)=>`<fieldset class="choix"><legend>${t}</legend>${l.map((c,i)=>[c,i,Math.random()]).sort((a,b)=>a[2]-b[2]).map(([c,i])=>`<label><input type="radio" name="${n}" value="${i}" required><span>${c}</span></label>`).join('')}</fieldset>`;
  page.innerHTML=`<p><a href="#/coach">Toutes les situations</a></p><h1>${s.titre}</h1><div class="scene">${s.scene.moi.map(i=>hex(i)).join('')}<span>face à</span>${s.scene.eux.map(i=>hex(i,'','bleu')).join('')}</div><div style="max-width:68ch">${s.texte()}</div><br>
  <form id="rep">${q('choix','Ta décision',s.choix)}${q('raison','Ta raison principale',s.raisons)}<button class="principal">Voir l’analyse</button></form><div id="analyse" tabindex="-1" aria-live="polite"></div>`;
  $('#rep').onsubmit=e=>{e.preventDefault();const f=e.target,c=+f.choix.value,r=+f.raison.value,ok=c===s.bon,okr=r===s.bonneRaison;{const v=etat.coach[s.id]||{};etat.coach[s.id]={ok:ok&&okr,rates:(v.rates||0)+(ok&&okr?0:1)};}garder();
   [['choix',s.bon],['raison',s.bonneRaison]].forEach(([n,b])=>$$(`[name=${n}]`).forEach(i=>{i.disabled=true;const l=i.closest('label');if(+i.value===b)l.classList.add('juste');else if(i.checked)l.classList.add('faux');}));f.querySelector('button').hidden=true;
   const n=[prochaine()].find(x=>x&&x!==s),L=LECONS.find(l=>l.id===s.lecon);
   $('#analyse').innerHTML=`<div class="verdict"><p><strong>${ok&&okr?'Bonne décision, pour la bonne raison.':ok?'Bonne décision, mais pas pour la meilleure raison.':okr?`Ta raison est juste, mais elle mène à une autre décision : ${s.choix[s.bon]}.`:`Meilleure décision : ${s.choix[s.bon]}.`}</strong></p><p>${s.raisons[s.bonneRaison]}.</p>${s.jugement?'<p><small>Réponse fondée sur les règles et l’expérience, pas sur un calcul.</small></p>':''}</div>${s.analyse()}
   <h2>Et si ?</h2>${s.etsi.map(x=>`<details class="reglages"><summary>${x.q}</summary><p>${x.r.call(s)}</p></details>`).join('')}<p class="note"><strong>À retenir :</strong> ${s.principe}</p><p class="ligne">${L?`<a class="bouton" href="#/apprendre/${L.id}">Leçon : ${L.titre}</a>`:''}${s.strategie?`<a class="bouton" href="#/strategies/${s.strategie.split('/').map(lien).join('/')}">Stratégie liée</a>`:''}<button type="button" id="refaire">Recommencer</button>${n?`<a class="bouton principal" href="#/coach/${n.id}">Situation suivante</a>`:'<a class="bouton principal" href="#/coach">Voir mon bilan</a>'}</p>`;
   $('#refaire').onclick=()=>coach(id);$('#analyse').focus();};
}
function apprendre(id){
  const l=LECONS.find(x=>x.id===id);
  if(!l){page.innerHTML=`<h1>Apprendre</h1><p>Chaque leçon donne un principe, un exemple chiffré et un exercice à faire en jeu. Suis l’ordre, ou va droit à ce qui te pose problème.</p><p><strong>${LECONS.filter(x=>etat.lecons[x.id]).length} sur ${LECONS.length}</strong> lues et essayées.</p>${PALIERS.filter(p=>LECONS.some(x=>x.palier===p.id)).map(p=>{const s=LECONS.filter(x=>x.palier===p.id);return `<h2>${p.nom}</h2><p>${p.but}</p><ul>${s.map(x=>`<li><a href="#/apprendre/${x.id}">${x.titre}</a>${etat.lecons[x.id]?' (lue)':''}. ${x.resume}</li>`).join('')}</ul>`;}).join('')}`;return;}
  page.innerHTML=`<p><a href="#/apprendre">Toutes les leçons</a></p><h1>${l.titre}</h1><p>${l.resume}</p>${l.corps()}<p><label><input type="checkbox" id="lue" ${etat.lecons[l.id]?'checked':''}> Leçon lue et essayée en jeu</label></p>${SITUATIONS.filter(s=>s.lecon===l.id).map(s=>`<p><a class="bouton principal" href="#/coach/${s.id}">S’entraîner : ${s.titre}</a></p>`).join('')}${(v=>v?`<p><a href="#/apprendre/${v.id}">Leçon suivante : ${v.titre}</a></p>`:'')(LECONS[LECONS.indexOf(l)+1])}`;
  $('#lue').onchange=e=>{etat.lecons[l.id]=e.target.checked;garder();};
}

function strategies(type,id){
  const F=W.factions;
  if(type==='situation'){const s=SITUATIONS_STRAT.find(x=>x.id===id);if(s){
    const ex=SITUATIONS.filter(x=>x.strategie==='situation/'+id);
    page.innerHTML=`<p><a href="#/strategies">Toutes les stratégies</a></p><h1>${s.titre}</h1><p>${s.resume}</p><h2>Le plan</h2><ol class="plan">${s.plan.map(x=>`<li>${x}</li>`).join('')}</ol><h2>Les chiffres</h2>${s.chiffres()}<h2>Les erreurs à éviter</h2><ul>${s.erreurs.map(x=>`<li>${x}</li>`).join('')}</ul><p class="note"><strong>Quand changer d’avis :</strong> ${s.changer}</p><p class="ligne">${ex.map(x=>`<a class="bouton principal" href="#/coach/${x.id}">S’entraîner : ${x.titre}</a>`).join('')}${s.lecon?`<a class="bouton" href="#/apprendre/${s.lecon}">Leçon liée</a>`:''}</p>`;return;}}
  if((type==='armee'||type==='contre')&&F[id]){
    const moi=type==='armee',A=ARMEES[id],c=moi?A.jouer:A.contre,cle=moi?'adversaire':'camp',autre=etat[cle],mien=moi?id:autre,eux=moi?autre:id;
    const l=K.recruter(F[mien].recrues,F[eux].recrues,{heure:etat.heure,terrain:etat.terrain,terrainEnnemi:etat.terrainEnnemi}),ech=Math.max(...l.map(x=>Math.abs(x.bilan)),1);
    const ex=SITUATIONS.filter(x=>x.strategie===type+'/'+id);
    page.innerHTML=`<p><a href="#/strategies">Toutes les stratégies</a></p><h1>${moi?'Jouer les':'Battre les'} ${F[id].nom}</h1><p>${A.identite}</p><p class="ligne"><a class="bouton ${moi?'principal':''}" href="#/strategies/armee/${lien(id)}">C’est mon armée</a><a class="bouton ${moi?'':'principal'}" href="#/strategies/contre/${lien(id)}">C’est mon ennemi</a></p>
    <h2>Le plan</h2><ul>${c.plan.map(x=>`<li>${x}</li>`).join('')}</ul><h2>Les erreurs à éviter</h2><ul>${c.erreurs.map(x=>`<li>${x}</li>`).join('')}</ul>
    <h2>Quelles recrues envoyer ?</h2><div class="ligne"><label>${moi?'Contre':'Avec'}<select id="autre">${options(Object.fromEntries(Object.entries(F).map(([k,f])=>[k,f.nom])),autre)}</select></label><label>Heure des combats<select data-etat="heure">${options(Object.fromEntries(Object.entries(K.HEURES).map(([k,h])=>[k,maj(h.nom)])),etat.heure)}</select></label>${champTerrain('Ton terrain','data-etat="terrain"',etat.terrain)}${champTerrain('Terrain ennemi','data-etat="terrainEnnemi"',etat.terrainEnnemi)}</div>
    <div class="defile"><table><thead><tr><th scope="col">Recrue</th><th scope="col">Coût</th><th scope="col">Bilan par échange</th><th scope="col">Meilleure contre</th><th scope="col">À éviter contre</th></tr></thead><tbody>${l.map(x=>{const p=[...x.parEnnemi].sort((a,b)=>b.bilan-a.bilan);return `<tr><th scope="row"><a href="#/unites/${lien(x.id)}">${U[x.id].nom}</a></th><td>${U[x.id].cout}</td><td><span class="bilan"><i class="${x.bilan<0?'moi':''}" style="width:${Math.round(Math.abs(x.bilan)/ech*60)}px"></i>${plus(+x.bilan.toFixed(1)).replace('.',',')} or</span></td><td>${U[p[0].id].nom}</td><td>${U[p.at(-1).id].nom}</td></tr>`;}).join('')}</tbody></table></div>
    <p><small>Bilan : valeur en or des PV pris à l’ennemi, moins celle des PV perdus, en moyenne entre attaque et défense, contre toutes ses recrues. Le calcul ne compte ni les soins, ni le poison à retardement, ni le ralentissement, ni la vitesse : un soigneur ou un éclaireur mal classé reste utile. Prends-en un, puis remplis avec le haut du tableau.</small></p>
    ${moi?`<h2>À faire progresser en premier</h2><div class="grille">${A.progression.map(i=>noeud(i,{vers:'evolution',taille:'petit'})).join('')}</div>`:`<p><button type="button" id="ennemis">Utiliser ces ennemis dans le conseiller</button></p>`}
    ${ex.map(x=>`<p><a class="bouton principal" href="#/coach/${x.id}">S’entraîner : ${x.titre}</a></p>`).join('')}`;
    const refaire=()=>{garder();const y=scrollY;strategies(type,id);scrollTo(0,y);};
    $('#autre').onchange=e=>{etat[cle]=e.target.value;refaire();$('#autre').focus({preventScroll:true});};
    $$('[data-etat]').forEach(x=>x.onchange=()=>{etat[x.dataset.etat]=x.value;refaire();viser(`[data-etat=${x.dataset.etat}]`);});
    if($('#ennemis')) $('#ennemis').onclick=e=>{etat.ennemis=[...F[id].recrues];etat.source='liste';garder();e.target.textContent='Ennemis enregistrés';e.target.disabled=true;};
    return;
  }
  const carte=(h,t,p)=>`<a href="${h}"><h3>${t}</h3><p>${p}</p></a>`;
  page.innerHTML=`<h1>Stratégies</h1><h2>Selon la situation</h2><div class="decisions">${SITUATIONS_STRAT.map(s=>carte('#/strategies/situation/'+s.id,s.titre,s.resume)).join('')}</div><h2>Selon l’armée</h2><div class="defile"><table class="armees"><thead><tr><th scope="col">Armée</th><th scope="col">Son heure</th><th scope="col">Profil</th><th scope="col">Conseils</th></tr></thead><tbody>${Object.entries(F).map(([k,f])=>`<tr><th scope="row">${f.nom}</th><td>${ARMEES[k].heure}</td><td>${ARMEES[k].identite}</td><td><a href="#/strategies/armee/${lien(k)}">La jouer</a><br><a href="#/strategies/contre/${lien(k)}">La battre</a></td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- calculs, glossaire, à propos ---------- */
const entier=(v,max=999)=>Math.min(max,Math.max(0,Math.floor(+v||0)));
const pluriels=(n,m)=>`${n} ${m}${n>1?'s':''}`;
function calculs(id){
  const N=[1,2,3,4],def={or:100,villages:6,n1:6,n2:1,n3:0,n4:0,tours:5,base:Calculs.REGLAGES.base,parVillage:Calculs.REGLAGES.parVillage,soutien:Calculs.REGLAGES.soutien},v={...def,...etat.eco};
  const nb=(k,t)=>`<label>${t}<input type="number" name="${k}" min="0" max="999" value="${v[k]}"></label>`;
  page.innerHTML=`<h1>Calculs</h1><p>L’or de ton prochain tour, et l’XP qui manque à une unité.</p>
  <h2>Or et entretien</h2><form id="eco"><div class="ligne">${nb('or','Or actuel')}${nb('villages','Villages')}${nb('tours','Tours à prévoir')}</div>
  <div class="ligne">${N.map(n=>nb('n'+n,'Unités de niveau '+n)).join('')}${etat.armee.length?'<button type="button" id="reprendre">Reprendre mon armée</button>':''}</div>
  <p><small>Ne compte ni ton chef, ni les unités qui ont le trait loyal : elles ne coûtent rien. Les niveaux 0 non plus.</small></p>
  <details class="reglages"><summary>Réglages du scénario</summary><p>Certains scénarios changent ces valeurs. En jeu, elles sont dans Statut, onglet Paramètres du scénario.</p><div class="ligne">${nb('base','Revenu de base')}${nb('parVillage','Or par village')}${nb('soutien','Entretien payé par village')}</div></details></form><div id="bilan-or" aria-live="polite"></div>
  <h2>XP manquante</h2><form id="xp"><div class="ligne">${champ('u','Unité',id&&U[id]?id:(etat.armee[0]||{id:'Dwarvish Fighter'}).id)}<label>XP actuelle<input type="number" name="xp" min="0" value="0"></label><label>XP requise<input type="number" name="max" min="1" placeholder="auto"></label><label id="intel"><input type="checkbox" name="intelligent"> Trait intelligent</label></div></form><div id="bilan-xp" aria-live="polite"></div>`;
  const fe=$('#eco'),fx=$('#xp');
  const or=()=>{
    const r=Calculs.entretien({villages:v.villages,niveaux:N.reduce((t,n)=>t+n*v['n'+n],0),or:v.or,tours:v.tours,reglages:{base:v.base,parVillage:v.parVillage,soutien:v.soutien}}),s=x=>plus(x)+' or par tour';
    $('#bilan-or').innerHTML=`<div class="verdict"><p><strong>${s(r.net)}.</strong> ${r.brut} or de revenu, moins ${r.paye} d’entretien à payer.</p><p>${v.tours?`Dans ${pluriels(v.tours,'tour')}, sans rien acheter, tu auras ${String(r.orFinal).replace('-','−')} or.`:''}${r.vide!==null?` Ton or sera épuisé en ${pluriels(r.vide,'tour')}.`:''}</p></div>
    <div class="defile"><table><tbody><tr><th scope="row">Un village de plus</th><td>${s(r.villageDePlus)}</td></tr>${r.villageDeMoins===null?'':`<tr><th scope="row">Un village perdu</th><td>${s(r.villageDeMoins)}</td></tr>`}<tr><th scope="row">Une recrue de niveau 1 de plus</th><td>${r.recrueDePlus?s(r.recrueDePlus):'aucun entretien à payer'}</td></tr><tr><th scope="row">Entretien total</th><td>${pluriels(r.niveaux,'niveau').replace(/niveaus$/,'niveaux')}, dont ${Math.min(r.couvert,r.niveaux)} payés par tes villages</td></tr>${r.villagesPourCouvrir===null?'':`<tr><th scope="row">Pour ne rien payer</th><td>${pluriels(r.villagesPourCouvrir,'village')}</td></tr>`}</tbody></table></div><p><a href="#/apprendre/or-villages">Leçon : villages, revenu et entretien</a></p>`;};
  fe.onsubmit=fx.onsubmit=e=>e.preventDefault();
  fe.oninput=e=>{v[e.target.name]=entier(e.target.value);etat.eco=v;garder();or();};
  if($('#reprendre')) $('#reprendre').onclick=()=>{N.forEach(n=>{v['n'+n]=etat.armee.filter(m=>U[m.id].niveau===n).length;fe['n'+n].value=v['n'+n];});etat.eco=v;garder();or();};
  let u=trouver(fx.u.value);
  const reprendre=()=>{const m=etat.armee.find(x=>x.id===u);fx.xp.value=m?m.xp||0:0;fx.max.value=m&&m.xpMax?m.xpMax:'';fx.intelligent.checked=!!(m&&(m.traits||[]).includes('intelligent'));};
  const xp=()=>{
    const peut=U[u].traits.includes('intelligent');$('#intel').hidden=!peut;
    const regle=((W.campagnes[etat.campagne]||{regles:{}}).regles[u]||{}).xp,auto=C.creer({...U[u],xp:regle||U[u].xp},{traits:peut&&fx.intelligent.checked?['intelligent']:[]}).xpMax,max=entier(fx.max.value,9999)||auto,manque=max-entier(fx.xp.value,9999);
    fx.max.placeholder=auto;
    if(manque<=0){$('#bilan-xp').innerHTML='<p class="note">Cette XP suffit déjà : l’unité aurait dû monter de niveau. Vérifie les deux chiffres.</p>';return;}
    const l=Calculs.experience(manque),seul=l.find(x=>x.fatals===1),combat=l.find(x=>x.combats===1);
    $('#bilan-xp').innerHTML=`<div class="verdict"><p><strong>Il manque ${manque} XP</strong> à ${U[u].nom} (${max-manque} sur ${max}).</p><p>${combat?`Un simple combat contre un niveau ${combat.niveau} ou plus suffit, même sans tuer.`:seul?`Un seul coup fatal suffit contre un niveau ${seul.niveau} ou plus.`:'Aucun coup fatal ne suffit à lui seul, même contre un niveau 4.'}</p></div>
    <div class="defile"><table><thead><tr><th scope="col">Adversaire</th><th scope="col">XP par combat</th><th scope="col">XP par coup fatal</th><th scope="col">Combats seuls</th><th scope="col">Coups fatals seuls</th><th scope="col">Un coup fatal, puis…</th></tr></thead><tbody>${l.map(x=>`<tr><th scope="row">Niveau ${x.niveau}</th><td>${x.parCombat}</td><td>${x.parFatal}</td><td>${x.combats===null?'jamais':x.combats}</td><td>${x.fatals}</td><td>${x.puis===0?'plus rien':x.puis===null?'pas par des combats':pluriels(x.puis,'combat')}</td></tr>`).join('')}</tbody></table></div><p>${U[u].evolutions.length?`<a class="bouton" href="#/evolution/${lien(u)}">Préparer son évolution</a>`:'<small>Elle est déjà au dernier niveau : elle ne gagnera en général que 3 PV et un soin complet.</small>'}</p>`;};
  fx.onchange=e=>{if(e.target.name!=='u')return;const i=trouver(e.target.value);if(!i){e.target.setCustomValidity('Choisis une unité dans la liste.');e.target.reportValidity();return;}e.target.setCustomValidity('');u=i;reprendre();xp();};
  fx.oninput=e=>{if(e.target.name==='u')e.target.setCustomValidity('');else xp();};
  reprendre();or();xp();
}
function glossaire(){
  page.innerHTML='<h1>Glossaire</h1><p>Les mots du jeu en français et en anglais, pour t’y retrouver sur le wiki et les forums.</p><div class="ligne"><label>Chercher un mot ou une unité<input id="mot" type="search" size="28" autocomplete="off" placeholder="upkeep, donjon, grunt…"></label></div><p id="combien" role="status"></p><div id="mots"></div>';
  const lig=([fr,en,d,l])=>`<tr><th scope="row">${l?`<a href="${l}">${fr}</a>`:fr}</th><td lang="en">${en}</td><td>${d||''}</td></tr>`;
  const voir=()=>{
    const q=simple($('#mot').value.trim()),g=GLOSSAIRE.map(x=>({...x,mots:x.mots.filter(m=>!q||simple(m[0]+' '+m[1]).includes(q))}));
    if(q) g.push({titre:'Unités',mots:Object.keys(U).filter(i=>simple(U[i].nom+' '+U[i].en).includes(q)).sort(parForce).map(i=>[U[i].nom,U[i].en,`${W.races[U[i].race].nom}, niveau ${U[i].niveau}.`,'#/unites/'+lien(i)])});
    const n=g.reduce((t,x)=>t+x.mots.length,0);
    $('#combien').textContent=q?(n?`${n} résultat${n>1?'s':''}.`:'Aucun résultat. Essaie un mot plus court, en français ou en anglais.'):'Les unités apparaissent quand tu cherches leur nom.';
    $('#mots').innerHTML=g.filter(x=>x.mots.length).map(x=>`<h2>${x.titre}</h2>${x.jargon?'<p>Ces mots ne sont pas dans le jeu, mais tu les croiseras dans les guides.</p>':''}<div class="defile"><table class="mots"><thead><tr><th scope="col">Français</th><th scope="col">Anglais</th><th scope="col">Sens</th></tr></thead><tbody>${x.mots.map(lig).join('')}</tbody></table></div>`).join('');};
  $('#mot').oninput=voir;voir();
}
const LICENCES={'GNU GPL v2+':'<a href="licences/GPL-2.txt">GPL, version 2 ou ultérieure</a>','CC BY-SA 4.0':'<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">Creative Commons BY-SA 4.0</a>','CC0':'<a href="https://creativecommons.org/publicdomain/zero/1.0/deed.fr">CC0, domaine public</a>'};
function aPropos(){
  const par={},lic={};CREDITS.forEach(c=>{lic[c.licence]=(lic[c.licence]||0)+1;(c.auteurs.length?c.auteurs:['Auteur non indiqué dans le registre']).forEach(a=>{(par[a]=par[a]||[]).push(c);});});
  const gens=Object.entries(par).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'fr'));
  page.innerHTML=`<h1>À propos</h1><p>Ce carnet est un outil personnel et non officiel pour mieux jouer à <a href="https://www.wesnoth.org/">Battle for Wesnoth</a>. Il fonctionne sans internet ; seuls les liens vers d’autres sites en ont besoin.</p>
  <h2>D’où viennent les informations</h2><ul><li><strong>Les chiffres des unités</strong> sont lus dans les fichiers de la version ${W.version} installée sur cet ordinateur.</li><li><strong>Les probabilités</strong> sont calculées par le carnet avec les règles du jeu, sans tirage au hasard.</li><li><strong>Les conseils</strong> sont des avis rédigés pour ce carnet. Ils ne garantissent pas la victoire.</li></ul>
  <h2>Limites</h2><ul><li>Un scénario peut changer les règles, l’or ou l’XP : en cas d’écart, fie-toi au jeu.</li><li>Les calculs n’ont pas encore été comparés un à un avec la fenêtre « Calcul des dégâts » du jeu.</li></ul>
  <h2>Ce qui reste enregistré</h2><p>Ton armée, tes réglages et ta progression restent dans ce navigateur. Rien n’est envoyé.</p>
  <h2>Images et textes du jeu</h2><p>Ils appartiennent à leurs auteurs et sont distribués sous licence libre. Le registre officiel du jeu donne, pour les ${CREDITS.length} fichiers d’images utilisés ici :</p>
  <div class="defile"><table><tbody>${Object.entries(lic).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<tr><th scope="row">${LICENCES[k]||k}</th><td>${pluriels(n,'fichier')}</td></tr>`).join('')}</tbody></table></div>
  <p>Modifications : les unités ont été recolorées en rouge et en bleu, et les cases de terrain assemblées à partir de plusieurs images. Les autres images sont des copies. Les données, descriptions et traductions du jeu sont sous licence GPL, version 2 ou ultérieure.</p>
  <p class="note"><strong>Si tu veux publier ce carnet un jour :</strong> garde cette page, les textes de licence et les noms des auteurs. Ces licences imposent aussi des conditions de partage : relis-les avant de publier.</p>
  <h2>Polices</h2><p>Lato, de Łukasz Dziedzic, sous SIL Open Font License 1.1. Oldania ADF Std, d’Arkandis Digital Foundry, sous GPL avec exception pour les polices. <a href="licences/polices.txt">Lire les licences des polices</a>.</p>
  <h2>Auteurs des images</h2><p>Merci à ces artistes. Ouvre un nom pour voir ses fichiers. Une image peut avoir plusieurs auteurs.</p>${gens.map(([a,l],i)=>`<details class="reglages auteur" data-auteur="${i}"><summary>${a} (${l.length})</summary></details>`).join('')}`;
  $$('[data-auteur]').forEach(d=>d.ontoggle=()=>{if(d.open&&d.children.length===1)d.insertAdjacentHTML('beforeend',`<ul>${gens[d.dataset.auteur][1].map(c=>`<li>${c.fichier.replace(/\//g,'/<wbr>')} <small>${c.licence}</small></li>`).join('')}</ul>`);});
}

/* ---------- ma partie ---------- */
const net=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'); // noms venus du fichier
async function decompresser(octets){
  if(octets[0]!==0x1f||octets[1]!==0x8b) return new TextDecoder().decode(octets);
  if(!window.DecompressionStream) throw new Error('Ce navigateur est trop ancien pour lire une sauvegarde.');
  return new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
async function importer(octets,nom,date){
  const z=$('#message');
  try{
    let texte;try{texte=await decompresser(octets);}catch(e){throw new Error(/ancien/.test(e.message)?e.message:'Ce fichier est abîmé ou n’est pas une sauvegarde de Wesnoth.');}
    etat.partie={...Partie.extraire(texte),fichier:nom,date};garder();partie();scrollTo(0,0);
  }catch(e){if(z)z.innerHTML=`<p class="note">${net(e.message)}</p>`;}
}
/* Le site ouvert depuis le PC peut lire la copie préparée par outils/partie.py, rangée hors du site. */
function reprendre(){
  delete window.SAUVEGARDE;const s=document.createElement('script');s.src='../partie/derniere.js?'+Date.now();
  s.onload=()=>{s.remove();const d=window.SAUVEGARDE;if(d)importer(Uint8Array.from(atob(d.gz),c=>c.charCodeAt(0)),d.nom,d.date);};
  s.onerror=()=>{s.remove();$('#message').innerHTML='<div class="note"><p>Aucune sauvegarde n’est prête. Dans un terminal ouvert dans le dossier du carnet, lance :</p><p><code>python3 outils/partie.py --suivre</code></p><p>Laisse-le ouvert pendant que tu joues : chaque nouvelle sauvegarde sera prête à relire. Reviens ensuite ici et recommence.</p></div>';};
  document.head.append(s);
}
const local=location.protocol==='file:',SITE='https://amnesixledruide.github.io/carnet-wesnoth/';
/* ---------- passer la partie du PC au téléphone ---------- */
const surIcone=()=>matchMedia('(display-mode: standalone)').matches||!!navigator.standalone;
async function montrerCode(){
  const z=$('#pont');if(z.innerHTML){z.innerHTML='';$('#passer').setAttribute('aria-expanded','false');return;}
  $('#passer').setAttribute('aria-expanded','true');z.innerHTML='<p>Préparation du code…</p>';
  let q=null;try{q=Passage.code(etat.partie,SITE);}catch(e){}
  if(!z.isConnected)return;
  if(!q){z.innerHTML='<p class="note">Cette partie est trop grosse pour un QR code, même allégée.</p>';return;}
  z.innerHTML=`<div class="pont"><div class="code-qr">${QR.svg(q,'QR code de ta partie')}</div><div><h2>Passer la partie sur l’iPhone</h2><ol class="plan"><li>Ouvre l’appareil photo de l’iPhone et vise le code en entier.</li><li>Touche le lien qui apparaît : la partie s’ouvre dans Safari.</li><li>Tu utilises l’icône du carnet ? Dans Safari, touche « Copier pour l’icône du carnet ». Ouvre ensuite l’icône, va dans Ma partie et touche « Coller ma partie ».</li></ol>
  ${['','<p class="note">Partie allégée pour que le code reste lisible : les noms de tes unités et le rappel ne passent pas.</p>','<p class="note">Partie très allégée : sans la carte, le classement des attaques ne sera pas disponible sur l’iPhone.</p>'][q.niveau]}
  <p><small>La partie est écrite dans le code lui-même, elle n’est pas envoyée au site. Qui scanne ce code voit ta partie, et rien d’autre. </small></p><p><b>L’iPhone ne reconnaît pas le code ?</b> Copie le lien et envoie-le-toi, par exemple par message ou par e-mail. Il contient ta partie, comme le code.</p><p class="ligne"><button type="button" id="copier-lien">Copier le lien</button><span id="lien-copie" role="status"></span></p></div></div>`;
  $('#copier-lien').onclick=async()=>{let ok=true;try{await navigator.clipboard.writeText(SITE+'#/recevoir/'+q.chiffres);}catch(e){ok=false;}$('#lien-copie').textContent=ok?'Lien copié.':'Copie refusée par le navigateur.';};
  z.scrollIntoView({block:'nearest'});
}
/* Arrivée par le lien du QR code. Le code quitte aussitôt la barre d'adresse. */
async function ouvrirCode(chiffres){
  try{etat.partie=Passage.deballer(chiffres);toutVoir=false;garder();location.hash==='#/partie'?aller(0):location.replace('#/partie');$('#message').innerHTML='<p class="note recu">Partie reçue.</p>';return true;}
  catch(e){const m=$('#message');if(m)m.innerHTML=`<p class="note">${net(e.message)}</p>`;return false;}
}
function recevoir(c){history.replaceState(history.state,'','#/partie');partie();ouvrirCode(c||'');}
async function coller(){
  let t='';try{t=await navigator.clipboard.readText();}catch(e){$('#message').innerHTML='<p class="note">Le carnet n’a pas pu lire ce que tu as copié. Touche de nouveau « Coller ma partie », puis « Coller » dans la bulle qui apparaît.</p>';return;}
  const m=t.trim().match(/(\d{20,})$/);
  if(m)ouvrirCode(m[1]);else $('#message').innerHTML='<p class="note">Aucune partie copiée. Scanne d’abord le code avec l’appareil photo, puis touche « Copier pour l’icône du carnet » dans Safari.</p>';
}
const choixSauvegarde=()=>`<div class="ligne">${local?`<button type="button" class="principal" id="reprendre">${etat.partie?'Relire ma dernière sauvegarde':'Reprendre ma dernière sauvegarde'}</button>`:''}<label class="bouton fichier">${etat.partie?'Ouvrir une autre sauvegarde':'Choisir une sauvegarde'}<input type="file" id="fichier"></label>${etat.partie&&!tactile.matches?'<button type="button" id="passer" aria-expanded="false">Passer sur l’iPhone</button>':''}${!local&&tactile.matches?`<button type="button" id="coller" class="principal">Coller ma partie</button>${etat.partie&&!surIcone()?'<button type="button" id="copier" disabled>Copier pour l’icône du carnet</button>':''}`:''}</div><div id="message" role="status"></div><div id="pont"></div>`;
function brancherSauvegarde(){
  if($('#reprendre'))$('#reprendre').onclick=reprendre;
  if($('#passer'))$('#passer').onclick=montrerCode;
  if($('#coller'))$('#coller').onclick=coller;
  const c=$('#copier');
  if(c){const t=Passage.emballer(etat.partie);c.disabled=false;c.onclick=async()=>{let ok=true;try{await navigator.clipboard.writeText(t);}catch(e){ok=false;}$('#message').innerHTML=`<p class="note">${ok?'Copié. Ouvre le carnet avec son icône, va dans Ma partie, puis touche « Coller ma partie ».':'La copie a été refusée par le navigateur. Tu peux continuer ici, dans Safari.'}</p>`;};}
  $('#fichier').onchange=async e=>{const f=e.target.files[0];if(f)importer(new Uint8Array(await f.arrayBuffer()),f.name.replace(/\.gz$/,''),f.lastModified);};
}
const HEURE_PROCHE=h=>h?(W.heures.find(x=>x.id===h.id)||W.heures.find(x=>x.bonus===h.bonus)||W.heures[0]):W.heures[0];
/* Une unité de la sauvegarde, prête pour le moteur de combat, sur la case où elle se trouve. */
const enJeu=u=>{const b=U[u.id],t=(u.case&&Partie.terrainPour(b,u.case))||'flat';return C.creer(b,{traits:u.traits,pv:u.pv,terrain:t,ralenti:u.ralenti});};
function estimer(p,a,d){const s=Tour.situation(p,a,d,a.x,a.y);return C.combat(s.A,s.D,s.o);}
function versCombat(a,d,x=a.x,y=a.y){
  const p=etat.partie,s=Tour.situation(p,a,d,x,y),plein=(u,i)=>u.pv>=i.pvMax;
  Object.assign(duel,{a:a.id,d:d.id,ta:s.A.terrain,td:s.D.terrain,pa:plein(a,s.A)?'':a.pv,pd:plein(d,s.D)?'':d.pv,tra:a.traits,trd:d.traits,h:HEURE_PROCHE(p.heure).id,cmd:s.chef||false,cmdd:s.chefEnnemi,dos:s.dos,len:!!d.ralenti,arme:null});garder();location.hash='#/combat';
}
/* ---------- les attaques du tour ---------- */
const COTES=['au nord','au nord-est','au sud-est','au sud','au sud-ouest','au nord-ouest'];
const nomPartie=u=>U[u.id].nom+(u.nom?` <small>${net(u.nom)}</small>`:'');
const ouCase=a=>{const i=Tour.voisines(a.e.x,a.e.y).findIndex(([x,y])=>x===a.x&&y===a.y);return `${a.bouge?`Va en ${a.x},${a.y}`:`Reste en ${a.x},${a.y}`}, ${COTES[i]} de la cible (${terrains[a.s.A.terrain].toLowerCase()}, défense ${a.s.A.def[a.s.A.terrain]} %)`;};
const avisNote=n=>n>=.25?['Bonne attaque','bon']:n>=0?['Échange correct','moyen']:['À éviter','mauvais'];
function ligneAttaque(a,n,rang){
  const [avis,c]=avisNote(a.note);
  return `<li class="attaque ${c}"><div class="qui-quoi">${rang?`<b class="rang-attaque">${rang}</b>`:''}${hex(a.u.id,'mini')}<strong>${nomPartie(a.u)}</strong><span>attaque</span>${hex(a.e.id,'mini','bleu')}<strong>${U[a.e.id].nom} <small>${a.e.pv} PV</small></strong><em>${avis}</em></div>
  <p>${ouCase(a)}. Arme : ${a.r.arme.nom}.</p><p class="chances"><span><b class="tue">${pc(a.r.tue)}</b> le tuer</span><span><b class="meurt">${pc(a.r.mort)}</b> mourir</span><span><b>${Math.round(a.r.degatsMoyensInfliges)}</b> PV pris</span><span><b>${Math.round(a.r.degatsMoyensSubis)}</b> PV perdus</span></p>
  ${a.pour.length||a.contre.length?`<ul class="raisons">${a.pour.map(x=>`<li>${x}</li>`).join('')}${a.contre.map(x=>`<li class="contre">${x}</li>`).join('')}</ul>`:''}${a.autres&&a.autres.length?`<p><small>Ses autres cibles possibles : ${a.autres.map(b=>`${U[b.e.id].nom} (${b.e.pv} PV, ${avisNote(b.note)[0].toLowerCase()})`).join(', ')}.</small></p>`:''}<button type="button" data-voir="${n}">Ouvrir dans Combat</button></li>`;
}
function lignePlan(q){
  const chef=q.etapes.find(a=>a.u.chef);
  return `<li class="attaque"><div class="qui-quoi">${hex(q.e.id,'mini','bleu')}<strong>${U[q.e.id].nom} <small>${q.e.pv} PV</small></strong></div><p><b class="tue">${pc(q.tue)}</b> de le tuer à ${q.etapes.length===2?'deux':'trois'}, contre ${pc(q.seul)} au mieux avec une seule unité.</p>
  <ol>${q.etapes.map(a=>`<li><strong>${nomPartie(a.u)}</strong> : ${ouCase(a).replace(/^./,c=>c.toLowerCase())}, ${a.arme.nom}. <small>Cible morte à ce stade : ${pc(a.tueCumule)}. Risque pour elle : ${pc(a.mortIci)}.</small></li>`).join('')}</ol>${chef?'<p class="contre">Ton chef participe : sa mort ferait souvent perdre le scénario.</p>':''}</li>`;
}
/* Ce que vaut le choix du joueur, comparé au classement. */
function comparer(l,i){
  const a=l[i],m=l[0];if(!i)return `<strong>C’est aussi la première du classement.</strong> ${a.pour.join(' ')}`;
  if(m.note-a.note<.05)return `<strong>Très bon choix, numéro ${i+1} sur les ${l.length} attaques possibles.</strong> L’écart avec la première est trop faible pour compter : ta lecture du terrain peut trancher.`;
  const d=[];
  if(m.r.tue-a.r.tue>.05)d.push(`elle tue plus souvent (${pc(m.r.tue)} contre ${pc(a.r.tue)})`);
  if(a.r.mort-m.r.mort>.03)d.push(`elle risque moins de te coûter l’unité (${pc(m.r.mort)} contre ${pc(a.r.mort)})`);
  if(a.r.partSubie-m.r.partSubie>.05)d.push('elle te coûte moins de PV');
  if(m.r.partInfligee-a.r.partInfligee>.05)d.push('elle enlève une plus grande part de vie à la cible');
  if(a.menaces-m.menaces>=1)d.push(`elle t’expose à moins d’ennemis ensuite (${m.menaces} contre ${a.menaces})`);
  return `<strong>Ton choix est numéro ${i+1} sur les ${l.length} attaques possibles.</strong> ${d.length?`La première, ${U[m.u.id].nom} contre ${U[m.e.id].nom}, est mieux notée : ${d.length>1?d.slice(0,-1).join(', ')+' et '+d.at(-1):d[0]}.`:'La première gagne sur un ensemble de petits écarts.'} ${a.contre.join(' ')}`;
}
let toutVoir=false;
function attaquesDuTour(p){
  const z=$('#attaques');if(!z)return;
  if(!p.carte){z.innerHTML='<p class="note">Cette partie a été lue avant l’arrivée du classement. Relis ta sauvegarde pour voir les attaques possibles.</p>';return;}
  const l=Tour.attaques(p);
  if(!l.length){z.innerHTML='<p>Aucune de tes unités ne peut atteindre un ennemi visible ce tour-ci.</p>';return;}
  const poser=()=>{garder();attaquesDuTour(p);},c=p.choix||{};
  if(!c.vu){
    const us=p.moi.map((u,i)=>({u,i})).filter(o=>l.some(a=>a.u===o.u)),cibles=c.u===undefined?[]:l.filter(a=>a.u===p.moi[c.u]).sort((a,b)=>p.ennemis.indexOf(a.e)-p.ennemis.indexOf(b.e));
    z.innerHTML=`<p>Choisis d’abord la tienne, puis compare avec le classement. ${nombre(l.length,'attaque')} possible${l.length>1?'s':''}.</p><h3>Qui attaque ?</h3><ul class="cibles">${us.map(({u,i})=>`<li><button type="button" class="cible" data-qui="${i}" aria-pressed="${c.u===i}">${hex(u.id,'mini')}<span><strong>${nomPartie(u)}</strong><small>${u.pv} PV${u.chef?', chef':''}</small></span></button></li>`).join('')}</ul>
    ${cibles.length?`<h3 id="contre-qui">Contre qui ?</h3><ul class="cibles">${cibles.map(a=>`<li><button type="button" class="cible" data-contre="${l.indexOf(a)}">${hex(a.e.id,'mini','bleu')}<span><strong>${U[a.e.id].nom}</strong><small>${a.e.pv} PV, en ${a.e.x},${a.e.y}</small></span></button></li>`).join('')}</ul>`:''}<p class="ligne"><button type="button" id="voir-direct">Voir directement le classement</button></p>`;
    $$('[data-qui]',z).forEach(b=>b.onclick=()=>{p.choix={u:+b.dataset.qui};poser();$(`[data-qui="${b.dataset.qui}"]`).focus({preventScroll:true});$('#contre-qui').scrollIntoView({block:'nearest'});});
    $$('[data-contre]',z).forEach(b=>b.onclick=()=>{p.choix={...p.choix,e:p.ennemis.indexOf(l[+b.dataset.contre].e),vu:true};poser();$('#h-attaques').scrollIntoView();});
    $('#voir-direct').onclick=()=>{p.choix={vu:true};poser();$('#h-attaques').scrollIntoView();};return;
  }
  const i=c.e===undefined?-1:l.findIndex(a=>a.u===p.moi[c.u]&&a.e===p.ennemis[c.e]),q=Tour.plans(l).slice(0,3);
  const rang=a=>l.findIndex(b=>b.u===a.u&&b.e===a.e),montrees=toutVoir?l:Tour.parUnite(l).filter(a=>a.note>=0).slice(0,5),dangers=toutVoir?[]:l.filter(a=>a.note<-.2).slice(-2).reverse();
  z.innerHTML=`${i>=0?`<div class="verdict" role="status"><p>Ton choix : ${U[l[i].u.id].nom} contre ${U[l[i].e.id].nom}.</p><p>${comparer(l,i)}</p></div>`:''}
  ${montrees.length?`<p>${toutVoir?'Toutes les attaques possibles, de la mieux notée à la moins bonne. Une unité n’attaque qu’une fois par tour.':'La meilleure attaque de chaque unité, de la mieux notée à la moins bonne.'}</p><ol class="attaques">${montrees.map((a,n)=>ligneAttaque(a,rang(a),n+1)).join('')}</ol>`:'<p class="verdict"><strong>Aucune attaque ne vaut vraiment le coup.</strong> Tenir une bonne position ou te replier est sans doute préférable.</p>'}
  ${dangers.length?`<h3>À éviter</h3><ul class="attaques">${dangers.map(a=>ligneAttaque(a,l.indexOf(a))).join('')}</ul>`:''}
  ${q.length?`<h3>À plusieurs sur la même cible</h3><p>Attaque dans cet ordre. Si la cible meurt avant la fin, garde les suivantes pour autre chose. Une même unité peut figurer dans deux plans : à toi de choisir lequel.</p><ul class="attaques">${q.map(lignePlan).join('')}</ul>`:''}
  <p class="ligne">${l.length>montrees.length||toutVoir?`<button type="button" id="tout-voir">${toutVoir?'Réduire la liste':`Voir les ${l.length} attaques possibles`}</button>`:''}<button type="button" id="rechoisir">Choisir moi-même d’abord</button></p>
  <details><summary>Comment c’est classé, et ce que ça ignore</summary><p>Les chances de tuer et de mourir sont calculées exactement. Le classement, lui, est un jugement : part de vie prise moins part de vie perdue, bonus si tu tues ou montes de niveau, malus si tu risques de perdre l’unité (bien plus pour ton chef) ou si plusieurs ennemis visibles peuvent ensuite l’atteindre.</p><p>Il ne connaît ni l’objectif du scénario, ni ton intention de tenir un passage, ni les ennemis cachés. Il ne prévoit pas non plus ce que tu fais entre deux attaques : après chaque combat, la situation change.</p></details>`;
  $$('[data-voir]',z).forEach(b=>b.onclick=()=>{const a=l[+b.dataset.voir];versCombat(a.u,a.e,a.x,a.y);});
  if($('#tout-voir'))$('#tout-voir').onclick=()=>{toutVoir=!toutVoir;attaquesDuTour(p);};
  $('#rechoisir').onclick=()=>{p.choix={};toutVoir=false;poser();$('#h-attaques').scrollIntoView();};
}
function partie(){
  const p=etat.partie;
  if(!p){page.innerHTML=`<h1>Ma partie</h1><p>Le carnet lit ta sauvegarde pour retrouver tes unités, leurs PV, leur XP et les ennemis que tu vois. Il ne la modifie pas et ne l’envoie nulle part.</p>${tactile.matches?'<p>Ta sauvegarde est sur le PC ? Ouvre-y Ma partie, choisis « Passer sur l’iPhone », puis scanne le code avec l’appareil photo.</p>':''}${choixSauvegarde()}<p><small>Seul ce que tu as découvert est montré : ni les ennemis sous le voile ou le brouillard, ni ceux qui sont invisibles.</small></p>`;brancherSauvegarde();return;}
  const h=HEURE_PROCHE(p.heure),bonus=p.heure?p.heure.bonus:0,connu=u=>!!U[u.id],nomT=u=>{const t=connu(u)&&u.case&&Partie.terrainPour(U[u.id],u.case);return t?`${terrains[t].toLowerCase()}, défense ${U[u.id].def[t]} %`:'terrain inconnu';};
  const max=u=>connu(u)?C.creer(U[u.id],{traits:u.traits}):null,pvMax=u=>u.pvMax||(max(u)||{}).pvMax||u.pv,xpMax=u=>u.xpMax||(max(u)||{}).xpMax||0;
  const nomU=u=>connu(u)?U[u.id].nom:net(u.id),etats=u=>[u.chef&&'chef',u.poison&&'empoisonnement',u.ralenti&&'ralentissement'].filter(Boolean);
  const pres=u=>p.ennemis.map((e,i)=>({e,i,d:Partie.distance(u,e)})).sort((x,y)=>x.d-y.d);
  const lignes=p.moi.map((u,i)=>({u,i,l:pres(u)})).sort((x,y)=>y.l.filter(z=>z.d===1).length-x.l.filter(z=>z.d===1).length||(x.l[0]?x.l[0].d:99)-(y.l[0]?y.l[0].d:99));
  const contre=(u,i,z)=>{const ok=connu(u)&&connu(z.e),s=ok&&z.d===1&&p.carte&&U[u.id].attaques.length?estimer(p,u,z.e):null;
    return `<li><button type="button" class="cible" data-duel="${i}-${z.i}" ${ok&&p.carte&&U[u.id].attaques.length?'':'disabled'}>${hex(z.e.id,'mini','bleu')}<span><strong>${nomU(z.e)}</strong><small>${z.e.pv} PV, ${z.d===1?'au contact':`à ${z.d} cases`}</small></span>${s?`<span class="estime"><b class="tue">${pc(s.tue)}</b> le tuer<br><b class="meurt">${pc(s.mort)}</b> mourir</span>`:''}</button></li>`;};
  const carte=({u,i,l})=>{const proches=l.filter(z=>z.d===1),voir=proches.length?proches:l.slice(0,2),pm=pvMax(u),xm=xpMax(u);
    return `<section class="soldat">${hex(connu(u)?u.id:'Dwarvish Fighter','petit')}<div><h3>${nomU(u)}${u.nom?` <small>${net(u.nom)}</small>`:''}</h3><p><small>${[...u.traits.map(x=>W.traits[x].nom),...etats(u)].join(', ')||'aucun trait'} ; ${nomT(u)}</small></p>${jauge('PV',u.pv/pm*100,u.pv/pm<.35?'moi':'',`${u.pv}/${pm}`)}${xm?jauge('XP',u.xp/xm*100,'',`${u.xp}/${xm}`):''}${voir.length?`<ul class="cibles">${voir.map(z=>contre(u,i,z)).join('')}</ul>`:''}</div></section>`;};
  page.innerHTML=`<h1>${net(p.nomScenario||'Ma partie')}</h1><p class="resume-partie"><img src="images/${h.img}" alt=""> <span><b>Tour ${p.tour}${p.tours>0?` sur ${p.tours}`:''}</b>, ${p.heure&&p.heure.id===h.id?h.nom.toLowerCase():`heure propre au scénario (${plus(bonus)} % pour un loyal)`}. ${p.or} or, ${nombre(p.villages,'village')}.<br><small>${net(p.nomCampagne)}. Lu dans « ${net(p.fichier)} », ${new Date(p.date).toLocaleString('fr-FR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}.</small></span></p>
  ${choixSauvegarde()}
  <p class="ligne"><button type="button" id="appliquer" class="${local?'':'principal'}">Utiliser ces unités et ces ennemis dans tout le carnet</button></p>
  <h2 id="h-attaques">Les attaques de ce tour</h2><div id="attaques"></div>
  <h2>Tes unités</h2><p>Celles qui touchent un ennemi d’abord, avec le résultat d’une attaque depuis leur case. Choisis une cible pour ouvrir le combat complet.</p>${lignes.map(carte).join('')||'<p>Aucune unité sur la carte.</p>'}
  ${p.rappel.length?`<h2>Au rappel</h2>${grilleRaces(p.rappel.map(u=>connu(u)?tuile('evolution/'+lien(u.id),u.id,U[u.id].nom,`${u.xp}/${xpMax(u)} XP`):`<li>${nomU(u)}</li>`))}`:''}
  <h2>Ennemis visibles</h2>${p.ennemis.length?`<div class="defile"><table><thead><tr><th scope="col">Ennemi</th><th scope="col">PV</th><th scope="col">Case</th><th scope="col">Terrain</th></tr></thead><tbody>${[...p.ennemis].sort((a,b)=>a.pv/pvMax(a)-b.pv/pvMax(b)).map(u=>`<tr><th scope="row"><span class="qui">${connu(u)?hex(u.id,'mini','bleu'):''}${nomU(u)}</span></th><td>${u.pv} sur ${pvMax(u)}</td><td>${u.x},${u.y}</td><td>${nomT(u)}</td></tr>`).join('')}</tbody></table></div>`:'<p>Aucun ennemi en vue.</p>'}
  <p><small>Du plus blessé au plus solide. Les ennemis sous le voile ou le brouillard, ou invisibles, ne figurent pas ici. ${p.zones?'Ce scénario a des zones où l’heure est différente : vérifie le bonus dans le jeu. ':''}</small></p>`;
  brancherSauvegarde();attaquesDuTour(p);
  $$('[data-duel]').forEach(b=>b.onclick=()=>{const [i,j]=b.dataset.duel.split('-');versCombat(p.moi[i],p.ennemis[j]);});
  $('#appliquer').onclick=()=>{
    const avant=JSON.stringify(['armee','ennemis','campagne','scenario','source'].map(k=>[k,etat[k]])),c=W.campagnes[p.campagne];
    etat.armee=[...p.moi,...p.rappel].filter(connu).map(u=>({id:u.id,xp:u.xp,...(u.xpMax?{xpMax:u.xpMax}:{}),...(u.pv<pvMax(u)?{pv:u.pv}:{}),traits:u.traits}));
    etat.ennemis=[...new Set(p.ennemis.filter(connu).map(u=>u.id))];etat.campagne=c?p.campagne:'';etat.scenario=c&&c.scenarios.some(s=>s.id===p.scenario)?p.scenario:'';etat.source='liste';garder();
    const a=document.createElement('div');a.className='annuler';a.innerHTML=`<span role="status">Mon armée : ${nombre(etat.armee.length,'unité')}.</span> <a class="bouton principal" href="#/armee">À qui donner l’XP ?</a> <button type="button">Annuler</button>`;
    $$('.annuler').forEach(x=>x.remove());page.append(a);$('button',a).onclick=()=>{Object.assign(etat,Object.fromEntries(JSON.parse(avant)));garder();a.remove();};
  };
}

/* ---------- lecture sans réseau ---------- */
const servi=/^https?:$/.test(location.protocol)&&'serviceWorker' in navigator&&'caches' in window;
if(servi) navigator.serviceWorker.register('sw.js').catch(()=>{});
if(servi){const l=document.createElement('link');l.rel='manifest';l.href='carnet.webmanifest';document.head.append(l);} // inutile, et refusé, en ouverture depuis un dossier
const adresse=f=>new URL(f.split('/').map(encodeURIComponent).join('/')+'?'+FICHIERS.liste[f],location.href.split('#')[0]).href;
function telephone(){
  const mo=Math.round(FICHIERS.poids/1e6),tous=Object.keys(FICHIERS.liste),installe=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  page.innerHTML=`<h1>Lire sur iPhone, même sans réseau</h1>${servi?`
  ${installe?'':'<h2>Installer le carnet</h2><ol class="plan"><li>Ouvre cette page dans Safari.</li><li>Touche le bouton Partager, puis « Sur l’écran d’accueil ».</li><li>Ouvre le carnet avec sa nouvelle icône, puis reviens ici pour garder les images.</li></ol>'}
  <h2>Garder tout le carnet</h2><p>Les textes et les calculs sont gardés tout seuls. Pour avoir aussi toutes les images, télécharge-les une fois : environ ${mo} Mo, de préférence en Wi-Fi.</p>
  <p><button type="button" class="principal" id="tout">Tout télécharger</button></p><p id="avance" role="status"></p><progress id="jauge" max="${tous.length}" value="0" hidden aria-label="Téléchargement"></progress>
  <p><small>Si le téléphone manque de place, il peut effacer ces fichiers. Il suffit alors de recommencer avec du réseau.</small></p>`
  :'<p>Ce carnet est ouvert depuis un dossier de ton ordinateur : il marche déjà sans internet. Sur l’iPhone, ouvre cette adresse dans Safari :</p><p><code>'+SITE+'</code></p>'}
  <h2>Ce qui ne suit pas</h2><p>Ton armée, tes réglages et ta progression restent sur chaque appareil. L’iPhone démarre donc avec un carnet vide.</p><h2>Ta partie en cours</h2><p>Elle peut passer du PC à l’iPhone. Sur le PC, ouvre <a href="#/partie">Ma partie</a>, puis « Passer sur l’iPhone », et scanne le code.</p>`;
  if(!servi) return;
  const b=$('#tout'),dire=t=>{if(b.isConnected)$('#avance').textContent=t;},manque=async()=>{const c=await caches.open('carnet'),la=new Set((await c.keys()).map(r=>r.url));return tous.filter(f=>!la.has(adresse(f)));};
  const bilan=async()=>{const m=await manque();if(!b.isConnected)return;b.hidden=!m.length;dire(m.length?`${tous.length-m.length} fichiers gardés sur ${tous.length}.`:'Tout est gardé : le carnet complet s’ouvre sans réseau.');};
  b.onclick=async()=>{
    b.disabled=true;$('#jauge').hidden=false;if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
    const c=await caches.open('carnet'),file=await manque();let fait=tous.length-file.length,rates=0;
    const suivant=async()=>{let f;while((f=file.shift())){try{const r=await fetch(adresse(f));if(!r.ok)throw 0;await c.put(adresse(f),r);fait++;}catch(e){rates++;if(rates>20)file.length=0;}if(b.isConnected)$('#jauge').value=fait;dire(`${fait} sur ${tous.length}`);}};
    await Promise.all(Array.from({length:6},suivant));
    if(!b.isConnected)return;b.disabled=false;$('#jauge').hidden=true;
    if(rates){b.textContent='Reprendre le téléchargement';dire(`Téléchargement incomplet : ${fait} fichiers sur ${tous.length}. Vérifie le réseau ou la place libre, puis reprends. Rien n’est perdu.`);}else bilan();
  };
  bilan();
}

/* ---------- navigation ---------- */
const ROUTES={'':accueil,partie,recevoir,evolution,armee,combat,coach,apprendre,strategies,unites,calculs,glossaire,telephone,'a-propos':aPropos};
const NAV=[['partie','Ma partie'],['evolution','Évolutions'],['armee','Mon armée'],['combat','Combat'],['coach','Coach'],['apprendre','Apprendre'],['strategies','Stratégies'],['unites','Unités']];
/* Téléphone : cinq rubriques en bas ; « Apprendre » réunit tout ce qui se lit, avec un sous-menu en haut. */
const BARRE=[['combat','Combat','attaques/attacks-sword-human.png'],['evolution','Évolutions','icone/180.png'],['armee','Armée','terrains/castle.png'],['unites','Unités','bleu/'+encodeURIComponent(U['Elvish Fighter'].img)],['apprendre','Apprendre','heures/dawn.png']];
const LIRE=[['apprendre','Leçons'],['strategies','Stratégies'],['coach','Coach'],['glossaire','Glossaire'],['calculs','Calculs']];
function barre(r){
  const lire=LIRE.some(([k])=>k===r),s=$('#sous-menu');
  $('#barre').innerHTML=BARRE.map(([k,n,i])=>`<a href="#/${k}" ${k===r?'aria-current="page"':lire&&k==='apprendre'?'aria-current="true"':''}><img src="images/${i}" alt="">${n}</a>`).join('');
  s.hidden=!lire;s.innerHTML=lire?LIRE.map(([k,n])=>`<a href="#/${k}" ${k===r?'aria-current="page"':''}>${n}</a>`).join(''):'';
  const ici=$('[aria-current]',s);if(ici)s.scrollLeft=ici.offsetLeft-(s.clientWidth-ici.offsetWidth)/2;
}
/* Sur petit écran, un tableau trop large devient une pile de fiches : chaque valeur porte le nom de sa colonne. */
const petit=matchMedia('(max-width:700px),(max-width:1000px) and (max-height:480px)');
function empiler(){
  $$('.defile>table',page).forEach(t=>{
    t.classList.remove('pile');if(!petit.matches||t.matches('.arbre-table,.coup')||!t.tHead||t.tHead.rows.length>1) return;
    if(!t.matches('.mots')&&t.parentNode.scrollWidth<=t.parentNode.clientWidth+1) return;
    const n=[...t.tHead.rows[0].cells].map(c=>c.textContent);
    $$('tbody tr',t).forEach(l=>[...l.cells].forEach((c,i)=>{c.dataset.nom=n[i]||'';}));t.classList.add('pile');
  });
}
new MutationObserver(empiler).observe(page,{childList:true,subtree:true});
addEventListener('resize',empiler);petit.addEventListener('change',()=>{if(/^#?\/?(combat|evolution|unites|$)/.test(location.hash))aller(scrollY);});document.fonts.ready.then(empiler);
/* Chaque étape de l'historique garde sa position : le retour arrière te remet où tu étais. */
let premier=true,cle=null;history.scrollRestoration='manual';
const places=(()=>{try{return JSON.parse(sessionStorage.getItem('places')||'{}');}catch(e){return {};}})();
addEventListener('scroll',()=>{if(cle)places[cle]=scrollY;},{passive:true});
addEventListener('pagehide',()=>{try{sessionStorage.setItem('places',JSON.stringify(places));}catch(e){}});
function aller(garde){
  const connu=history.state&&history.state.cle,y=typeof garde==='number'?garde:connu?places[connu]||0:0;
  cle=null;if(!connu) history.replaceState({...history.state,cle:Date.now().toString(36)+Math.random().toString(36).slice(2,6)},'');
  const [chemin,req]=location.hash.replace(/^#\/?/,'').split('?'),[r,...a]=chemin.split('/').map(x=>{try{return decodeURIComponent(x);}catch(e){return x;}});
  $('#nav').innerHTML=NAV.map(([k,n])=>`<a href="#/${k}" ${k===r?'aria-current="page"':''}>${n}</a>`).join('');
  barre(r);if(feuille.open) feuille.close();if(choisir.open) choisir.close();
  if(r==='unites'){const p=new URLSearchParams(req||'');unites(a[0],p.get('q'),p.get('race'));}
  else if(ROUTES[r]) ROUTES[r](...a);
  else page.innerHTML='<h1>Page introuvable</h1><p>Cette adresse ne mène nulle part. <a href="#/">Revenir à l’accueil</a>.</p>';
  const t=$('h1',page);document.title=(r&&t?t.firstChild.textContent+' – ':'')+'Carnet de stratégie Wesnoth';
  if(!premier&&typeof garde!=='number')page.focus({preventScroll:true}); premier=false;scrollTo(0,y);cle=history.state.cle;places[cle]=y;
}
/* Changer de campagne : les règles changent, la page est refaite sans bouger. */
function refaire(s){garder();const y=scrollY;aller(y);viser(s);}
function jouer(k){etat.campagne=K.campagne(k);etat.scenario='';refaire('[data-campagne]');}
page.addEventListener('change',e=>{if(e.target.matches('[data-campagne]'))jouer(e.target.value);else if(e.target.matches('[data-scenario]')){etat.scenario=e.target.value;etat.source='scenario';refaire('[data-scenario]');}});
page.addEventListener('click',e=>{const b=e.target.closest('[data-activer]');if(b)jouer(b.dataset.activer);});
/* ---------- apparence : un thème, de jour ou de nuit ---------- */
const STYLES=[['carte','Carte ancienne','L’ocre de la carte de Wesnoth, le bois la nuit'],['jeu','Interface du jeu','Les panneaux bleu nuit bordés de bronze'],['pierre','Pierre et forge','Le gris de la roche et l’orange de la braise']];
const MOMENTS=[['jour','Jour'],['nuit','Nuit'],['','Comme l’appareil']],sombre=matchMedia('(prefers-color-scheme: dark)');
const styleActif=()=>STYLES.some(s=>s[0]===etat.style)?etat.style:'carte',momentActif=()=>['jour','nuit'].includes(etat.theme)?etat.theme:sombre.matches?'nuit':'jour';
const echantillon=(s,m)=>`<span class="echantillon" data-style="${s}" data-theme="${m}" aria-hidden="true"><i></i><i></i><i></i></span>`;
function habiller(){
  const r=document.documentElement,s=styleActif(),m=momentActif();r.dataset.style=s;r.dataset.theme=m;
  $('meta[name=theme-color]').content=getComputedStyle(r).getPropertyValue('--bande').trim();
  const b=$('#theme');b.innerHTML=`${echantillon(s,m)}<b>Thème</b>`;b.setAttribute('aria-label',`Choisir le thème. Actuel : ${STYLES.find(x=>x[0]===s)[1]}, ${m}`);
}
function choisirTheme(){
  const corps=()=>`<div class="apparence" role="group" aria-label="Thème">${STYLES.map(([k,n,d])=>`<button type="button" data-style-k="${k}" aria-pressed="${k===styleActif()}">${echantillon(k,momentActif())}<span><strong>${n}</strong><small>${d}</small></span></button>`).join('')}</div><div class="moments" role="group" aria-label="Moment">${MOMENTS.map(([k,n])=>`<button type="button" data-moment="${k}" aria-pressed="${k===(['jour','nuit'].includes(etat.theme)?etat.theme:'')}">${n}</button>`).join('')}</div>`;
  ouvrirFeuille('Thème du carnet',`<div id="apparence">${corps()}</div>`);
  // le changement se voit tout de suite, la fenêtre reste ouverte pour comparer
  $('#apparence').onclick=e=>{const b=e.target.closest('button');if(!b)return;const s=b.dataset.styleK;if(s)etat.style=s;else etat.theme=b.dataset.moment;garder();habiller();$('#apparence').innerHTML=corps();$(s?`[data-style-k="${s}"]`:`[data-moment="${b.dataset.moment}"]`,feuille).focus();};
}
$('#theme').onclick=choisirTheme;sombre.addEventListener('change',()=>{habiller();});habiller();
$('#version').textContent=W.version; addEventListener('hashchange',()=>aller()); aller();
})();
