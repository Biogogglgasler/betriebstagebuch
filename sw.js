// Legt die App auf dem Gerät ab, damit sie ohne Internet startet. Daten von GitHub laufen hier nie durch.
const V='betriebstagebuch-7aa8f9b14a62',D=['./','plattform.js','manifest.webmanifest','icons/192.png','icons/512.png','icons/180.png','fonts/b400.woff2','fonts/b500.woff2','fonts/b600.woff2','fonts/s600.woff2','fonts/s700.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(D.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('betriebstagebuch-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(V).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
