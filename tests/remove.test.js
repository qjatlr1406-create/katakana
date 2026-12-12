// removeMine: 이 앱 키 중 이름을 받은 것만 지운다(규칙 R4). 앱 틀의 tests/storage.test.js와 따로 둔다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { removeMine } from "../js/storage.js";

globalThis.APP_NAME = "katakana";

/** 진짜 Storage처럼 순번 key(i)를 쓴다. clear()는 부르면 바로 실패한다. */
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

test("removeMine removes only the named keys of this app", () => {
  const s = fakeStorage({ "katakana:words:v1": "1", "katakana:corrupt:words:v1": "2", "katakana:v1": "3", "katakana:mode:v1": "4", "neighbor:x": "5", "katakana-x:k": "6" });
  assert.equal(removeMine(s, "words:v1", "corrupt:words:v1"), 2);
  assert.deepEqual([...s.map.keys()].sort(), ["katakana-x:k", "katakana:mode:v1", "katakana:v1", "neighbor:x"]);
  assert.equal(removeMine(s, "words:v1"), 0);
});

test("removeMine keeps going when the storage refuses", () => {
  const s = fakeStorage({ "katakana:v1": "1", "katakana:corrupt:v1": "2" });
  s.removeItem = (k) => {
    if (k === "katakana:v1") throw new Error("denied");
    s.map.delete(k);
  };
  assert.equal(removeMine(s, "v1", "corrupt:v1"), 1);
  assert.deepEqual([...s.map.keys()], ["katakana:v1"]);
});
