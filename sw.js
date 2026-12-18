const CACHE_PREFIX='meu-financeiro-shell-';
const CACHE_NAME=CACHE_PREFIX+'v1';

self.addEventListener('install',event=>{
  self.skipWaiting();
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    try{
      const response=await fetch(request);
      if(response&&response.ok)await cache.put(request,response.clone());
      return response;
    }catch(error){
      return await cache.match(request)
        ||await cache.match(new URL('./',self.registration.scope).href)
        ||new Response('Você está offline e esta página ainda não foi armazenada neste aparelho.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
