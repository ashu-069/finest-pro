const CACHE_NAME = "finnest-shell-v1";
const SHELL_ASSETS = [
    "/",
    "/index.html",
    "/login.html",
    "/register.html",
    "/dashboard.html",
    "/css/style.css",
    "/css/responsive.css",
    "/css/auth.css",
    "/css/dashboard.css",
    "/js/config.js",
    "/js/app.js",
    "/js/auth.js",
    "/js/dashboard.js",
    "/manifest.json",
    "/assets/icon-192.svg",
    "/assets/icon-512.svg"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
        return; // Always network-only for live API calls
    }

    if (url.origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(req)
            .then((networkResp) => {
                if (networkResp && networkResp.status === 200) {
                    const clone = networkResp.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
                }
                return networkResp;
            })
            .catch(() => caches.match(req))
    );
});
