/* QR code (ISO/IEC 18004), correction L, versions 1 à 40 : un texte suivi de chiffres. Aucun accès à la page. */
(function(racine){
'use strict';
const ECC=[0,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30];
const BLOCS=[0,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25];
/* Nombre total d'octets d'une version, puis ceux qui restent pour les données. */
function total(v){let n=(16*v+128)*v+64;if(v>1){const a=Math.floor(v/7)+2;n-=(25*a-10)*a-55;if(v>6)n-=36;}return Math.floor(n/8);}
const capacite=v=>total(v)-ECC[v]*BLOCS[v];
function reperes(v){
  if(v===1)return [];
  const n=Math.floor(v/7)+2,pas=Math.floor((v*8+n*3+5)/(n*4-4))*2,l=[6];
  for(let i=n-2;i>=0;i--)l.push(v*4+10-i*pas);
  return l;
}
/* Reed-Solomon dans GF(256), polynôme 0x11D. */
function fois(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;}
function diviseur(n){
  const r=Array(n).fill(0);r[n-1]=1;let g=1;
  for(let i=0;i<n;i++){for(let j=0;j<n;j++){r[j]=fois(r[j],g);if(j+1<n)r[j]^=r[j+1];}g=fois(g,2);}
  return r;
}
function correction(donnees,n){
  const d=diviseur(n),r=Array(n).fill(0);
  for(const b of donnees){const f=b^r.shift();r.push(0);d.forEach((c,i)=>{r[i]^=fois(c,f);});}
  return r;
}
function bits(texte,chiffres,v){
  const b=[],mettre=(x,n)=>{for(let i=n-1;i>=0;i--)b.push((x>>>i)&1);},o=new TextEncoder().encode(texte);
  if(o.length){mettre(4,4);mettre(o.length,v<10?8:16);o.forEach(x=>mettre(x,8));}
  if(chiffres){mettre(1,4);mettre(chiffres.length,v<10?10:v<27?12:14);for(let i=0;i<chiffres.length;i+=3){const s=chiffres.slice(i,i+3);mettre(+s,s.length*3+1);}}
  return b;
}
/* Découpe en blocs, ajoute la correction, entrelace. */
function octets(b,v){
  const cap=capacite(v),d=[];b=b.slice();
  for(let i=0;i<4&&b.length<cap*8;i++)b.push(0);
  while(b.length%8)b.push(0);
  for(let i=0;i<b.length;i+=8)d.push(b.slice(i,i+8).reduce((x,y)=>x*2+y,0));
  for(let x=0xEC;d.length<cap;x^=0xEC^0x11)d.push(x);
  const n=BLOCS[v],long=cap%n,court=Math.floor(cap/n),l=[],s=[];let k=0;
  for(let i=0;i<n;i++){const t=court+(i>=n-long?1:0),m=d.slice(k,k+t);k+=t;l.push([m,correction(m,ECC[v])]);}
  for(let i=0;i<=court;i++)for(const [m] of l)if(i<m.length)s.push(m[i]);
  for(let i=0;i<ECC[v];i++)for(const [,e] of l)s.push(e[i]);
  return s;
}
const MASQUES=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
function bch(v,n,poly){let r=v;for(let i=0;i<n;i++)r=(r<<1)^((r>>>(n-1))*poly);return v<<n|r;}
const format=m=>bch(8|m,10,0x537)^0x5412,version=v=>bch(v,12,0x1F25); // 8 = niveau L

function grille(v){
  const n=v*4+17,g=Array.from({length:n},()=>Array(n).fill(0)),fixe=Array.from({length:n},()=>Array(n).fill(false));
  const poser=(x,y,c)=>{if(x>=0&&y>=0&&x<n&&y<n){g[y][x]=c?1:0;fixe[y][x]=true;}};
  for(let i=0;i<n;i++){poser(6,i,i%2===0);poser(i,6,i%2===0);}
  for(const [a,b] of [[3,3],[n-4,3],[3,n-4]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const d=Math.max(Math.abs(x),Math.abs(y));poser(a+x,b+y,d!==2&&d!==4);}
  const r=reperes(v),f=r.length-1;
  r.forEach((a,i)=>r.forEach((b,j)=>{if((i===0&&j===0)||(i===0&&j===f)||(i===f&&j===0))return;for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)poser(a+x,b+y,Math.max(Math.abs(x),Math.abs(y))!==1);}));
  if(v>6){const q=version(v);for(let i=0;i<18;i++){const a=n-11+i%3,b=Math.floor(i/3);poser(a,b,q>>>i&1);poser(b,a,q>>>i&1);}}
  ecrireFormat(poser,n,0);
  return {n,g,fixe,poser};
}
function ecrireFormat(poser,n,m){
  const q=format(m),b=i=>q>>>i&1;
  for(let i=0;i<=5;i++)poser(8,i,b(i));
  poser(8,7,b(6));poser(8,8,b(7));poser(7,8,b(8));
  for(let i=9;i<15;i++)poser(14-i,8,b(i));
  for(let i=0;i<8;i++)poser(n-1-i,8,b(i));
  for(let i=8;i<15;i++)poser(8,n-15+i,b(i));
  poser(8,n-8,1);
}
/* Parcours en zigzag des cases libres. */
function* chemin(n,fixe){
  for(let d=n-1;d>=1;d-=2){if(d===6)d=5;for(let v=0;v<n;v++)for(let j=0;j<2;j++){const x=d-j,y=((d+1)&2)===0?n-1-v:v;if(!fixe[y][x])yield [x,y];}}
}
function penalite(g){
  const n=g.length;let p=0,noirs=0;
  const ligne=s=>{let x=0;for(const m of s.match(/0+|1+/g))if(m.length>4)x+=m.length-2;
    for(let i=s.indexOf('1011101');i>=0;i=s.indexOf('1011101',i+1)){const a=('0000'+s).slice(i,i+4),b=(s+'0000').slice(i+7,i+11);if(a==='0000')x+=40;if(b==='0000')x+=40;}return x;};
  for(let i=0;i<n;i++){const s=g[i].join('');p+=ligne(s)+ligne(g.map(l=>l[i]).join(''));noirs+=g[i].reduce((a,b)=>a+b,0);}
  for(let y=1;y<n;y++)for(let x=1;x<n;x++){const s=g[y][x]+g[y-1][x]+g[y][x-1]+g[y-1][x-1];if(s===0||s===4)p+=3;}
  return p+Math.floor(Math.abs(noirs*20/(n*n)-10))*10;
}
/* → {version, modules:[[0|1…]…]} ou null si c'est trop long. */
function creer(texte,chiffres=''){
  let v=1,b;for(;v<=40;v++){b=bits(texte,chiffres,v);if(b.length<=capacite(v)*8)break;}
  if(v>40)return null;
  const {n,g,fixe}=grille(v),d=octets(b,v);let i=0;
  for(const [x,y] of chemin(n,fixe)){g[y][x]=i<d.length*8?d[i>>>3]>>>(7-(i&7))&1:0;i++;}
  let mieux=null;
  for(let m=0;m<8;m++){
    const h=g.map((l,y)=>l.map((c,x)=>fixe[y][x]?c:c^(MASQUES[m](x,y)===0?1:0)));ecrireFormat((x,y,c)=>{h[y][x]=c?1:0;},n,m);
    const p=penalite(h);if(!mieux||p<mieux.p)mieux={p,h,m};
  }
  return {version:v,masque:mieux.m,modules:mieux.h};
}
/* Image nette à toute taille, avec la marge blanche obligatoire de 4 modules. */
function svg(q,titre){
  const n=q.modules.length;let d='';
  q.modules.forEach((l,y)=>{for(let x=0;x<n;x++)if(l[x]){let w=1;while(l[x+w])w++;d+=`M${x+4} ${y+4}h${w}v1h-${w}z`;x+=w;}});
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="${titre}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n+8}v${n+8}H0z"/><path d="${d}"/></svg>`;
}
racine.QR={creer,svg,capacite,total,reperes,correction,format,version,grille,chemin,MASQUES,ECC,BLOCS};
})(typeof window!=='undefined'?window:globalThis);
