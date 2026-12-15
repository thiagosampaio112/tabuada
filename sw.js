// Funciona offline. AUMENTE VERSION a cada publicação: é isso que dispara a atualização nos celulares.
const PREFIXO = "tabuada-v";
const VERSION = PREFIXO + "3";
const ARQUIVOS = ["./", "./index.html", "./style.css", "./app.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  // cache: "reload" ignora o cache HTTP, para nunca misturar arquivos novos com antigos
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // só apaga caches da tabuada: outros sites no mesmo domínio têm os deles
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXO) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    // ignoreSearch: links compartilhados às vezes ganham "?fbclid=..." no fim
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); }
    catch (erro) {
      if (e.request.mode === "navigate") return c.match("./index.html");
      throw erro;
    }
  })());
});
