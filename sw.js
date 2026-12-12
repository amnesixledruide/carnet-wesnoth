/* Lecture sans réseau. Chaque fichier est rangé sous « chemin?empreinte » : une mise à jour ne retélécharge que ce qui a changé. */
const VERSION='532f785f2a75';
importScripts('donnees/fichiers.js?'+VERSION);
const CACHE='carnet',RACINE=new URL('./',self.location).pathname,L=FICHIERS.liste,LISTE='donnees/fichiers.js';
const cle=f=>new URL(f.split('/').map(encodeURIComponent).join('/')+'?'+(f===LISTE?VERSION:L[f]),self.location).href;
const essentiels=[LISTE,...Object.keys(L).filter(f=>!/^(images|licences)\//.test(f)||/^images\/(heures|icone|terrains)\//.test(f))];
async function garder(c,f){
  const k=cle(f);if(await c.match(k)) return;
  const r=await fetch(k,{cache:'no-cache'});if(!r.ok) throw new Error(f+' : '+r.status);
  await c.put(k,r);
}
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>Promise.all(essentiels.map(f=>garder(c,f)))));});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE),bons=new Set([LISTE,...Object.keys(L)].map(cle));
  for(const r of await c.keys()) if(!bons.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(RACINE)) return;
  const f=decodeURIComponent(u.pathname.slice(RACINE.length))||'index.html';if(f!==LISTE&&!L[f]) return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),k=cle(f),la=await c.match(k);if(la) return la;
    const r=await fetch(k);if(r.ok) await c.put(k,r.clone());
    return r;
  })());
});
