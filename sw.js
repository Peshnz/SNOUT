/* Keeps a copy of the app so it opens with no signal. When online, the newest files are used and saved. */
const CACHE='snout-10';
const FILES=["./", "style.css", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "fonts/chakra-petch-600.woff2", "fonts/chakra-petch-700.woff2", "fonts/dm-mono-400.woff2", "fonts/dm-mono-500.woff2", "fonts/montserrat-300.woff2", "fonts/saira-400.woff2", "fonts/saira-500.woff2", "fonts/saira-600.woff2"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('snout-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE),old=await c.match(e.request,{ignoreSearch:true});
  const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r;});
  if(!old)return net;
  net.catch(()=>{});
  return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),2500))]);   /* slow signal: open the saved copy */
 })());
});
