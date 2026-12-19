// App del Flat-Hunter: primer la xarxa (sempre la versió més nova) i, si no hi ha connexió, la còpia desada.
const CACHE='pisos-v24';
const SHELL=['./','index.html','data.js','calles.js','barris.js','hipoteca.js','firebase-config.js','sync.js','leaflet.js','leaflet.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // fotos i vídeos dels portals: directes
  const key=u.pathname.endsWith('/data.js')?new Request(u.origin+u.pathname):e.request; // data.js?v=... -> una sola entrada
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(key,cp))}return r}).catch(()=>caches.match(key).then(r=>r||caches.match('index.html'))));
});
