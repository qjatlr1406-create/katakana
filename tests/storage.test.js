import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { keyFor, loadJson, saveJson, clearMine, openStorage } from "../js/storage.js";

/** 진짜 Storage처럼 순번 key(i)를 쓰고, 지우면 순번이 당겨진다. clear()는 부르면 바로 실패한다. */
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { throw new Error("clear() must never be called (R4)"); },
  };
}

/** 브라우저가 사이트 저장을 막아서 localStorage를 꺼내기만 해도 오류가 나는 창 */
function blockedWindow() {
  const win = {};
  Object.defineProperty(win, "localStorage", { get() { throw new Error("SecurityError: The operation is insecure."); } });
  return win;
}

const READ_FAIL = "브라우저 저장소를 쓸 수 없어요. 기록이 저장되지 않을 수 있어요.";
const CORRUPT = "저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요.";
const BLOCKED = "이 브라우저가 저장을 막고 있어요. 지금 기록은 앱을 닫으면 사라져요.";

const hadName = "APP_NAME" in globalThis;
const originalName = globalThis.APP_NAME;
beforeEach(() => {
  globalThis.APP_NAME = "demo-app";
});
afterEach(() => {
  if (hadName) globalThis.APP_NAME = originalName;
  else delete globalThis.APP_NAME;
});

test("keyFor prefixes the app name", () => {
  assert.equal(keyFor("state"), "demo-app:state");
});

test("keyFor throws when APP_NAME is missing or malformed", () => {
  delete globalThis.APP_NAME;
  assert.throws(() => keyFor("x"), /APP_NAME/);
  globalThis.APP_NAME = "Bad Name";
  assert.throws(() => keyFor("x"), /APP_NAME/);
});

test("loadJson returns the fallback and no warning when nothing is saved", () => {
  assert.deepEqual(loadJson(fakeStorage(), "state", { n: 0 }), { value: { n: 0 }, warning: null });
});

test("saveJson then loadJson round-trips under the prefixed key", () => {
  const s = fakeStorage();
  assert.equal(saveJson(s, "state", { n: 3 }), true);
  assert.equal(s.map.get("demo-app:state"), '{"n":3}');
  assert.deepEqual(loadJson(s, "state", { n: 0 }), { value: { n: 3 }, warning: null });
});

test("loadJson keeps corrupt data aside and warns", () => {
  const s = fakeStorage({ "demo-app:state": "{broken" });
  assert.deepEqual(loadJson(s, "state", { n: 0 }), { value: { n: 0 }, warning: CORRUPT });
  assert.equal(s.map.get("demo-app:corrupt:state"), "{broken");
});

test("loadJson survives a storage whose getItem throws", () => {
  const s = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => {} };
  assert.deepEqual(loadJson(s, "state", { n: 0 }), { value: { n: 0 }, warning: READ_FAIL });
});

test("saveJson returns false when storage refuses", () => {
  const s = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  assert.equal(saveJson(s, "state", { n: 1 }), false);
});

test("clearMine removes every own key even when the storage re-indexes", () => {
  // 내 키 둘이 붙어 있어야 '지우면서 순번대로 돌기'가 하나를 건너뛰는 실수를 잡는다
  const s = fakeStorage({
    "demo-app:a": "1",
    "demo-app:b": "1",
    "neighbor:x": "1",
    "demo-app-x:k": "1",
    "demo-app:c": "1",
    "demo-app:corrupt:a": "1",
    "travel-app:v1": "1",
  });
  assert.equal(clearMine(s), 4);
  assert.deepEqual([...s.map.keys()], ["neighbor:x", "demo-app-x:k", "travel-app:v1"]);
});

test("openStorage uses the browser's localStorage when it is available", () => {
  const fake = fakeStorage();
  assert.deepEqual(openStorage({ localStorage: fake }), { storage: fake, warning: null });
});

test("openStorage falls back to memory with a warning when the browser blocks storage", () => {
  const { storage, warning } = openStorage(blockedWindow());
  assert.equal(warning, BLOCKED);
  assert.equal(saveJson(storage, "state", { n: 2 }), true);
  assert.deepEqual(loadJson(storage, "state", { n: 0 }), { value: { n: 2 }, warning: null });
});

test("clearMine works on the memory fallback", () => {
  const { storage } = openStorage(blockedWindow());
  saveJson(storage, "a", 1);
  saveJson(storage, "b", 2);
  storage.setItem("neighbor:x", "1");
  assert.equal(clearMine(storage), 2);
  assert.equal(storage.getItem("neighbor:x"), "1");
  assert.equal(storage.getItem("demo-app:a"), null);
});
