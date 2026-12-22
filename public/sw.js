// Recibe los avisos con la página cerrada. No guarda páginas ni archivos: PulsoLook siempre se carga de la red.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const ventanas = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });

self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    let a = {};
    try { a = e.data.json(); } catch {}
    const url = new URL(a.ruta || "./", self.registration.scope);
    const abiertas = await ventanas();
    for (const v of abiertas) v.postMessage("pulsolook:avisos");
    // Si ya está mirando esa conversación no hace falta avisarle. En Safari siempre hay que mostrar el aviso o quita el permiso.
    const safari = !/Chrome|Chromium|Firefox/.test(self.navigator.userAgent);
    if (!safari && abiertas.some((v) => v.focused && new URL(v.url).pathname + new URL(v.url).search === url.pathname + url.search)) return;
    await self.registration.showNotification(a.titulo || "PulsoLook", {
      body: a.cuerpo || "", tag: a.tema, renotify: !!a.tema && a.tema.startsWith("chat-"),
      icon: new URL("app/icono-192.png", self.registration.scope).href, badge: new URL("app/insignia.png", self.registration.scope).href, data: url.href,
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = e.notification.data;
    const [v] = await ventanas();
    if (v) {
      try { await v.focus(); if (await v.navigate(url)) return; } catch {}
    }
    await self.clients.openWindow(url);
  })());
});
