var CACHE = "ortho-clinic-v6";
var ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

self.addEventListener("install", function(e){
  /* بنضيف كل ملف لوحده عشان لو ملف واحد ناقص التثبيت ما يفشلش كله */
  e.waitUntil(
    caches.open(CACHE)
      .then(function(c){ return Promise.all(ASSETS.map(function(a){ return c.add(a).catch(function(){}); })); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = new URL(req.url);
  if(url.origin !== location.origin) return;

  /* فتح الصفحة: الإنترنت الأول (عشان التحديثات توصل)، ولو بطيء أكتر من 4 ثواني أو مفيش نت نفتح من الكاش */
  if(req.mode === "navigate"){
    var network = fetch(req).then(function(r){
      /* مانخزنش غير الردود السليمة، عشان صفحة 404 أو صفحة واي فاي ماتحلّش مكان البرنامج */
      if(r && r.ok && r.type === "basic"){
        var copy = r.clone();
        caches.open(CACHE).then(function(c){ c.put("./index.html", copy); });
      }
      return r;
    });
    var timer = new Promise(function(_, reject){ setTimeout(reject, 4000); });
    e.respondWith(
      Promise.race([network, timer]).catch(function(){
        return caches.match("./index.html")
          .then(function(r){ return r || caches.match("./"); })
          .then(function(r){ return r || network; });
      })
    );
    return;
  }

  /* باقي الملفات: من الكاش فورًا، وبنحدّثها في الخلفية */
  e.respondWith(caches.match(req).then(function(hit){
    var fresh = fetch(req).then(function(res){
      if(res && res.ok && res.type === "basic"){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
      }
      return res;
    }).catch(function(){ return hit; });
    return hit || fresh;
  }));
});
