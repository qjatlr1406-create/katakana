importScripts("./app-name.js");
// 앱 파일을 폰에 보관해서 데이터 없이도 열리게 한다.
// 앱을 고쳐서 다시 올릴 때마다 CACHE_VERSION을 올려야 폰에 새 버전이 들어간다(v1 → v2 → …).
const CACHE_VERSION = "v1";
const CACHE = `${self.APP_NAME}-${CACHE_VERSION}`;
const FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.webmanifest",
  "./app-name.js",
  "./js/main.js",
  "./js/kana.js",
  "./js/deck.js",
  "./js/words.js",
  "./js/speech.js",
  "./js/storage.js",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];
// 규칙 R5: 이름이 정확히 <앱 이름>-v<숫자>인 것만 지운다. 같은 주소의 다른 앱 보관함은 건드리지 않는다.
const MINE = new RegExp(`^${self.APP_NAME}-v\\d+$`);

self.addEventListener("install", (event) => {
  // cache: "reload" = 브라우저에 남아 있는 옛 파일을 쓰지 않고 서버에서 새로 받는다
  // (GitHub Pages는 파일을 10분 동안 브라우저에 보관하라고 보내기 때문)
  const fresh = FILES.map((f) => new Request(f, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => MINE.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // 자기 보관함(CACHE)에서만 꺼낸다. caches.match는 이 주소의 모든 보관함을 뒤지므로,
  // 이름이 다른 옛 보관함(이름을 정하기 전에 열어 본 것 등)에 든 옛 파일이 먼저 나올 수 있다.
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        if (req.mode === "navigate") return cache.match("./index.html").then((page) => page || fetch(req));
        return fetch(req);
      }),
    ),
  );
});
