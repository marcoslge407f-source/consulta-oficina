// SERVICE WORKER - CONSULTA OFICINA (funciona sem internet)
const CACHE = 'consulta-oficina-v10';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './mecanico.html', './html-to-image.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // dados do Supabase não passam pelo cache
  // rede primeiro (pega versão nova do app), cache se estiver sem internet
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});

// ===== AVISOS (notificação com o app fechado) =====
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'CONSULTA OFICINA', body: e.data ? e.data.text() : '' }; }
  const titulo = d.title || 'CONSULTA OFICINA';
  e.waitUntil(Promise.all([
    self.registration.showNotification(titulo, { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'aviso', renotify: true, vibrate: [180, 90, 180], data: { url: d.url || './#analista' } }),
    (d.n && self.navigator && 'setAppBadge' in self.navigator) ? self.navigator.setAppBadge(d.n).catch(() => {}) : Promise.resolve()
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || './#analista', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) { c.focus(); return c.navigate ? c.navigate(alvo) : null; }
    return self.clients.openWindow(alvo);
  }));
});
