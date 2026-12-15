// Versão de despedida: só serve a página que leva ao novo endereço.
const V = "tabuada-v9";
self.addEventListener("install", e => e.waitUntil(
  caches.open(V).then(c => c.addAll([new Request("./index.html", { cache: "reload" })])).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tabuada-v") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.mode === "navigate") e.respondWith(caches.match("./index.html").then(r => r || fetch(e.request)));
});
