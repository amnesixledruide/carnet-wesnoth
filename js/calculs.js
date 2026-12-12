/* Calculs d'or et d'XP. Aucun accès à la page. */
(function(racine){
'use strict';
const W=racine.WESNOTH,C=racine.Combat,K=W.constantes;
const REGLAGES={base:K.base_income,parVillage:K.village_income,soutien:K.village_support};
/* niveaux : somme des niveaux des unités qui coûtent un entretien. */
function revenu(villages,niveaux,r={}){
  const x={...REGLAGES,...r},couvert=villages*x.soutien,paye=Math.max(0,niveaux-couvert);
  return {brut:x.base+villages*x.parVillage,couvert,paye,net:x.base+villages*x.parVillage-paye};
}
function entretien({villages,niveaux,or=0,tours=0,reglages={}}){
  const r=revenu(villages,niveaux,reglages),s={...REGLAGES,...reglages};
  return {...r,niveaux,villageDePlus:revenu(villages+1,niveaux,reglages).net-r.net,villageDeMoins:villages?revenu(villages-1,niveaux,reglages).net-r.net:null,
    recrueDePlus:revenu(villages,niveaux+1,reglages).net-r.net,villagesPourCouvrir:s.soutien>0?Math.ceil(niveaux/s.soutien):null,orFinal:or+r.net*tours,
    vide:r.net<0?Math.ceil(or/-r.net):null};
}
/* Ce qui manque, selon le niveau de l'adversaire : combats seuls, coups fatals seuls, ou un coup fatal puis des combats. */
function experience(manque){
  return [0,1,2,3,4].map(niveau=>{const f=C.xpMort(niveau),apres=Math.max(0,manque-f);
    return {niveau,parCombat:niveau,parFatal:f,combats:niveau?Math.ceil(manque/niveau):null,fatals:Math.ceil(manque/f),puis:apres===0?0:niveau?Math.ceil(apres/niveau):null};});
}
racine.Calculs={REGLAGES,revenu,entretien,experience};
})(typeof window!=='undefined'?window:globalThis);
