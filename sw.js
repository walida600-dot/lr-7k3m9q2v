/* Service worker for the hosted copy of the legal registry.
   - Page loads: network first, cached copy only when offline (never a stale page while online).
   - Assets: cache first, refreshed in the background.
   - Cache name carries a version; old caches are deleted on activate. */
var CACHE_VERSION = 'v1';
var CACHE = 'lr-' + CACHE_VERSION;
var SCOPE = self.registration.scope;
var INDEX = new URL('index.html', SCOPE).href;
var ROOT = SCOPE;
var ASSETS = [
  ROOT,
  INDEX,
  new URL('manifest.json', SCOPE).href,
  new URL('icon-192.png', SCOPE).href,
  new URL('icon-512.png', SCOPE).href
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){ return c.addAll(ASSETS); }).then(function(){
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        if (k !== CACHE && k.indexOf('lr-') === 0) return caches.delete(k);
        return null;
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;

  /* page navigations: try the network so a new build is picked up at once, fall back to the cache offline */
  if (req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(function(res){
        if (res && res.status === 200){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(INDEX, copy); });
        }
        return res;
      }).catch(function(){
        return caches.match(INDEX, { ignoreSearch: true }).then(function(r){
          return r || caches.match(ROOT, { ignoreSearch: true });
        });
      })
    );
    return;
  }

  /* assets: cache first, then network, storing what comes back */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.status === 200 && res.type === 'basic'){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
