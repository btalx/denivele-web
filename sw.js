const release = {"version":"270262b0fca7","assets":{"offline.html":"sha256-Tj2LWaQtzJiUdDCKSH/1rX4n0oBkqw6lhvIacVaY/P8=","offline.css":"sha256-axSmiIHc96Z8daDn4PymK9YPMyhpdSKKHJh/vbGdB+s=","access-data.js":"sha256-Sf0mUs7KAxQlwNYCNztuWHobbid1lJ4WwUditrvzqcI=","manifest.webmanifest":"sha256-OxbonHmtUdmsYbQWk7xB5/I74TyI060kVKzZle2wIXQ=","icon-192.png":"sha256-/sEtmDL4aU736dtM3d+KZeOnq2rQ2UOn5ERPaQWRvP0=","icon-512.png":"sha256-z3W8zf4V/upvd1MK7mpBkSCMTDbWiGVYkXGLhzf96OQ=","offline.js":"sha256-3fTM7An0xUqzc9t+00OFUMhH7PGsobszcQfhZZdTC34="}};
const developmentFiles = [
  "offline.html",
  "offline.css",
  "offline.js",
  "offline-map.js",
  "guidance.js",
  "language.js",
  "course.js",
  "saved-routes.js",
  "access.js",
  "access-data.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];
const scope = self.registration.scope;
const cachePrefix = "denivele-offline:" + scope + ":";
const cacheName = cachePrefix + (release?.version ?? "development");
const files =
  release?.assets ?? Object.fromEntries(developmentFiles.map((name) => [name, ""]));
const assets = new Map(
  Object.entries(files).map(([name, integrity]) => [
    new URL(name, scope).href,
    integrity,
  ]),
);
const offline = new URL("offline.html", scope).href;
const index = new URL("index.html", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const requests = Array.from(assets, ([url, integrity]) =>
        new Request(url, {
          cache: "no-store",
          credentials: "omit",
          mode: "same-origin",
          redirect: "error",
          integrity,
        }),
      );
      const cache = await caches.open(cacheName);
      await cache.addAll(requests);
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function cached(url) {
  return (await caches.open(cacheName)).match(url);
}

async function openApp(request) {
  let response;
  try {
    response = await fetch(request, { cache: "no-store" });
    if (![502, 503, 504].includes(response.status)) return response;
  } catch {
    // The device or the origin is offline.
  }
  return (await cached(offline)) ?? response ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("Authorization")) return;
  const url = new URL(request.url);
  if (assets.has(url.href)) {
    event.respondWith(
      cached(url.href).then((response) => response ?? fetch(request)),
    );
  } else if (request.mode === "navigate") {
    url.search = "";
    if (url.href === scope || url.href === index) event.respondWith(openApp(request));
  }
});

self.addEventListener("push", (event) => {
  const analysis=event.data?.text()==="analysis";
  event.waitUntil(self.registration.showNotification("Dénivelé", {
    body: analysis?"Your review is ready":"Training scheduled today",
    tag: analysis?"analysis":"session",
    data: analysis?"home":"calendar",
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL(
    event.notification.data === "calendar" ? "?view=calendar" : "./", scope
  ).href));
});
