// Service worker: stores all files of the web app on the device, so that it works offline.
// build.ps1 replaces cc88d96b68fa2e5e1dd6409f with a hash of the files. A new version is therefore
// downloaded in the background and shown the next time the app is opened.

const CACHE_PREFIX = "potbot-";
const CACHE_NAME = CACHE_PREFIX + "cc88d96b68fa2e5e1dd6409f";
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (event) => {
  const requests = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(requests))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  // Other apps can share the same web address, so delete only old PotBot versions.
  const isOldVersion = (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME;
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter(isOldVersion).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // Every page request gets the one page of this app.
  const wanted = event.request.mode === "navigate" ? "./" : event.request;
  event.respondWith(
    caches.open(CACHE_NAME)
      .then((cache) => cache.match(wanted))
      .then((stored) => stored || fetch(event.request)),
  );
});
