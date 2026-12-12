import { test } from "node:test";
import assert from "node:assert/strict";
import { KANA, kanaOf } from "../js/kana.js";

test("the table has the design's 104 letters in its order", () => {
  assert.equal(KANA.length, 104);
  assert.deepEqual(
    [0, 45, 46, 65, 66, 70, 71, 103].map((i) => [KANA[i].char, KANA[i].ko, KANA[i].ro]),
    [["ア", "아", "a"], ["ン", "응", "n"], ["ガ", "가", "ga"], ["ボ", "보", "bo"], ["パ", "파", "pa"], ["ポ", "포", "po"], ["キャ", "캬", "kya"], ["ピョ", "표", "pyo"]],
  );
});

test("no letter appears twice and no field is blank", () => {
  assert.equal(new Set(KANA.map((k) => k.char)).size, 104);
  for (const k of KANA) {
    assert.match(k.char, /^[ァ-ヺ]{1,2}$/);
    assert.match(k.ko, /^[가-힣]$/);
    assert.match(k.ro, /^[a-z]+$/);
  }
});

test("readings follow the design's spelling", () => {
  const read = (c) => [kanaOf(c).ko, kanaOf(c).ro];
  assert.deepEqual(
    ["シ", "チ", "ツ", "フ", "ン", "ヲ", "ジ", "ヂ", "ヅ", "チャ", "ジャ"].map(read),
    [["시", "shi"], ["치", "chi"], ["츠", "tsu"], ["후", "fu"], ["응", "n"], ["오", "wo"], ["지", "ji"], ["지", "ji"], ["즈", "zu"], ["챠", "cha"], ["쟈", "ja"]],
  );
});

test("the table cannot be changed by accident, and unknown letters are not found", () => {
  assert.ok(Object.isFrozen(KANA) && KANA.every((k) => Object.isFrozen(k)));
  assert.equal(kanaOf("あ"), undefined);
});
