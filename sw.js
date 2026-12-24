const CACHE='menucache-web-v3';
const SHELL=['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./catalog-fallback.json','./lib/catalog.js','./lib/variants.js','./lib/order.js','./lib/prices.js','./lib/shared-order.js','./lib/shared-model.js','./lib/qr.js','./vendor/qrcode-generator.js','./vendor/jsqr.js','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('menucache-web-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));
  }else if(SHELL.some(path=>new URL(path,self.registration.scope).href===u.href)){
    e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));
  }
});
