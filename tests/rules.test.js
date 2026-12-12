// 앱끼리 서로 건드리지 않게 하는 규칙(CLAUDE.md R1~R7) 코드 검사.
// 이름은 app-name.js에서 읽으므로, 이 틀로 만든 새 앱에서도 고치지 않고 그대로 통한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import "../app-name.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(join(ROOT, file), "utf8");

const STORAGE_CLEAR = /\b\w*[sS]torage\s*(?:\.\s*clear|\[\s*["']clear["']\s*\])\s*\(/;
const BROWSER_STORAGE = /\b(?:localStorage|sessionStorage|indexedDB)\b/;
const CACHE_WIPE = /\bcaches\s*(?:\.\s*(?:delete|keys)|\[\s*["'](?:delete|keys)["']\s*\])\s*\(/;

/** 앱 코드 파일: app-name.js, sw.js, 그리고 js/ 아래의 모든 .js */
function appCodeFiles() {
  const js = readdirSync(join(ROOT, "js"), { recursive: true })
    .filter((f) => f.endsWith(".js"))
    .map((f) => join("js", f));
  return ["app-name.js", "sw.js", ...js];
}

/** sw.js를 Node vm에서 돌려 activate(옛 보관함 정리) 단계만 실행해 본다 */
async function runActivate(root, makeKeys) {
  const handlers = {}, deleted = [];
  let keys = [];
  const g = {
    caches: { keys: async () => keys, delete: async (k) => { deleted.push(k); return true; } },
    clients: { claim: async () => {} },
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: () => {},
  };
  g.self = g;
  const ctx = vm.createContext(g);
  g.importScripts = (...ps) => ps.forEach((p) => vm.runInContext(readFileSync(join(root, p), "utf8"), ctx));
  vm.runInContext(readFileSync(join(root, "sw.js"), "utf8"), ctx);
  const cache = vm.runInContext("CACHE", ctx);
  keys = makeKeys(cache);
  let done;
  handlers.activate({ waitUntil: (p) => { done = p; } });
  await done;
  return { cache, deleted };
}

/**
 * sw.js의 fetch 처리기를 Node vm에서 돌린다. makeStores(지금 보관함 이름) → { 보관함 이름: { 주소: 내용 } }.
 * 가짜 caches.match는 진짜 브라우저처럼 모든 보관함을 만든 차례대로 뒤져 처음 찾은 것을 준다.
 * 돌려주는 함수에 요청을 넣으면 서비스 워커가 내준 답(내용, 또는 인터넷에서 받으면 "network")이 나온다.
 */
async function runFetch(root, base, makeStores) {
  const handlers = {}, stores = new Map();
  const location = new URL("sw.js", base);
  const keyOf = (req, opts) => {
    const u = new URL(typeof req === "string" ? req : req.url, location.href);
    if (opts?.ignoreSearch) u.search = "";
    return u.href;
  };
  const store = (name) => ({ match: async (req, opts) => stores.get(name)?.get(keyOf(req, opts)) });
  const g = {
    URL,
    location,
    caches: {
      open: async (name) => { if (!stores.has(name)) stores.set(name, new Map()); return store(name); },
      match: async (req, opts) => {
        for (const name of stores.keys()) {
          const hit = await store(name).match(req, opts);
          if (hit) return hit;
        }
      },
    },
    fetch: async () => "network",
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: () => {},
  };
  g.self = g;
  const ctx = vm.createContext(g);
  g.importScripts = (...ps) => ps.forEach((p) => vm.runInContext(readFileSync(join(root, p), "utf8"), ctx));
  vm.runInContext(readFileSync(join(root, "sw.js"), "utf8"), ctx);
  for (const [name, files] of Object.entries(makeStores(vm.runInContext("CACHE", ctx)))) {
    stores.set(name, new Map(Object.entries(files)));
  }
  return (request) => {
    let answer;
    handlers.fetch({ request, respondWith: (p) => { answer = p; } });
    return answer;
  };
}

const cacheVersion = () => read("sw.js").match(/CACHE_VERSION\s*=\s*"([^"]*)"/)?.[1];

test("the storage-clear check catches clear() on storages but not on maps", () => {
  assert.ok(STORAGE_CLEAR.test("localStorage.clear()"));
  assert.ok(STORAGE_CLEAR.test('sessionStorage["clear"]()'));
  assert.ok(STORAGE_CLEAR.test("storage.clear()"));
  assert.ok(!STORAGE_CLEAR.test("pins.clear()"));
});

test("app code never clears a whole storage (R4)", () => {
  const offenders = appCodeFiles().filter((f) => STORAGE_CLEAR.test(read(f)));
  assert.deepEqual(offenders, []);
});

test("only js/storage.js touches browser storage (R3)", () => {
  const offenders = appCodeFiles().filter((f) => f !== join("js", "storage.js") && BROWSER_STORAGE.test(read(f)));
  assert.deepEqual(offenders, []);
});

test("the cache-wipe check catches caches.delete/keys but not one cache's own entries", () => {
  assert.ok(CACHE_WIPE.test("caches.keys()"));
  assert.ok(CACHE_WIPE.test('self.caches.delete("x")'));
  assert.ok(CACHE_WIPE.test('caches["delete"](k)'));
  assert.ok(!CACHE_WIPE.test("cache.delete(req)"));
});

test("only sw.js deletes or lists caches (R5)", () => {
  // 페이지 코드가 caches.keys()로 훑어 지우면 같은 주소의 다른 앱 보관함까지 지워진다
  const offenders = appCodeFiles().filter((f) => f !== "sw.js" && CACHE_WIPE.test(read(f)));
  assert.deepEqual(offenders, []);
});

test("sw.js deletes only its own older <APP_NAME>-v<number> caches (R5)", async () => {
  const A = globalThis.APP_NAME;
  const { cache, deleted } = await runActivate(ROOT, (current) => [`${A}-v0`, current, `${A}-x-v1`, "neighbor-v1", `${A}-v1x`]);
  assert.equal(cache, `${A}-${cacheVersion()}`);
  assert.deepEqual(deleted, [`${A}-v0`]);
});

test("sw.js answers only from its own cache, even when an older cache holds the same files", async () => {
  const A = globalThis.APP_NAME;
  const base = `https://example.github.io/${A}/`;
  const files = (body) => ({ [base]: body, [`${base}index.html`]: body, [`${base}style.css`]: body });
  // 이름을 정하기 전에 열어 본 옛 보관함(old-name-v1)이 먼저 만들어져 있다. 이름이 달라 정리되지 않는다.
  const ask = await runFetch(ROOT, base, (current) => ({ "old-name-v1": files("old"), [current]: files("new") }));
  assert.equal(await ask({ method: "GET", url: base, mode: "navigate" }), "new");
  assert.equal(await ask({ method: "GET", url: `${base}style.css?v=2`, mode: "no-cors" }), "new");
  assert.equal(await ask({ method: "GET", url: `${base}plan/2027`, mode: "navigate" }), "new");
});

test("CACHE_VERSION looks like v<number> (R5)", () => {
  assert.match(cacheVersion() ?? "", /^v\d+$/);
});

test("the service worker is registered as ./sw.js with no scope option (R6)", () => {
  const calls = appCodeFiles()
    .filter((f) => f.startsWith("js"))
    .flatMap((f) => [...read(f).matchAll(/serviceWorker\.register\(([^)]*)\)/g)].map((m) => m[1].trim()));
  assert.ok(calls.length >= 1, "서비스 워커 등록을 찾지 못함");
  for (const arg of calls) assert.equal(arg, '"./sw.js"');
});

test("the manifest keeps start_url and scope inside the app folder (R1)", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
});
