const version='train-tracker-pages-v1'
const files=['./','index.html','style.css','app.js','tracking.js','data.js','Roboto.ttf'].map(x=>new URL(x,self.registration.scope).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||!files.includes(req.url))return
 e.respondWith((async()=>{const c=await caches.open(version);try{const r=await fetch(req);if(r.ok)await c.put(req,r.clone());return r}catch{return c.match(req)}})())
})
