// Diapasón — con internet carga siempre la última versión (y la guarda); sin internet, o si la red tarda
// más de 4 s, abre la copia guardada. Solo toca su propia caché: GuitarStudio y Matribox Hub viven en el mismo sitio.
const C='diapason-v1';
const BASE=['./','index.html','app.js','manifest.webmanifest','icon-192.png','icon-512.png','favicon-48.png','apple-touch-icon.png',
  'fonts/archivo-100-900.woff2','fonts/doto-100-900.woff2','fonts/ibm-plex-mono-500.woff2','fonts/ibm-plex-mono-600.woff2','fonts/ibm-plex-mono-700.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('diapason-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return; // Google va directo a la red
  const copy=()=>caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?c.match('index.html'):undefined)));
  if(/\.(woff2|png)$/.test(u.pathname)){e.respondWith(copy().then(r=>r||fetch(e.request)));return}
  const net=fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request.mode==='navigate'?'index.html':e.request,k))}return r});
  const slow=new Promise(ok=>setTimeout(()=>copy().then(r=>r&&ok(r)),4000));
  e.respondWith(Promise.race([net.then(r=>r.ok?r:copy().then(c=>c||r)),slow]).catch(()=>copy().then(r=>r||Response.error())));
});
