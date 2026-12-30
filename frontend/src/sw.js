import { ExpirationPlugin } from "workbox-expiration";
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

// App shell: the built JS, CSS, HTML and images. API requests match no route in
// this file, so they always go straight to the network and are never stored.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), { denylist: [/^\/api\//] })
);

registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com",
  new StaleWhileRevalidate({ cacheName: "font-styles" })
);
registerRoute(
  ({ url }) => url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: "font-files",
    plugins: [new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  })
);

// Sent by the "Reload" button when a new version is waiting.
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

function readPayload(data) {
  try {
    return data?.json() ?? {};
  } catch {
    return { body: data.text() };
  }
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event.data);
  event.waitUntil(
    self.registration.showNotification(payload.title || "Trackit", {
      body: payload.body || "",
      icon: payload.icon || "/pwa-192x192.png",
      badge: payload.badge || "/badge-96x96.png",
      // A newer reminder replaces the older one, but still alerts.
      tag: payload.tag || "trackit",
      renotify: true,
      data: { url: payload.url || "/" },
    })
  );
});

// Only paths inside this app may be opened from a notification.
function toAppPath(rawUrl) {
  try {
    const url = new URL(rawUrl || "/", self.location.origin);
    return url.origin === self.location.origin ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
}

async function openApp(path) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const existing = windows.find((client) => client.focused) || windows[0];
  if (!existing) return self.clients.openWindow(path);

  // The page changes route itself, so unsaved state outside the route survives.
  existing.postMessage({ type: "NAVIGATE", url: path });
  return existing.focus();
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openApp(toAppPath(event.notification.data?.url)));
});
