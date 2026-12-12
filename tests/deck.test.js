import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KANA } from "../js/kana.js";
import { AGAIN_AFTER, EXTRA_GAP, newState, answer, restoreState, weakChars, createDeck } from "../js/deck.js";

/** 시드가 있는 무작위 함수(mulberry32). 같은 시드면 늘 같은 순서 */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const cards = (s) => [s.current, ...s.queue];
const roundCards = (s, r) => cards(s).filter((c) => c.round === r && c.kind !== "again");
const repeats = (chars) => chars.filter((c, i) => i > 0 && c === chars[i - 1]);
const gaps = (list, char) => list.map((c, i) => (c.char === char ? i : -1)).filter((i) => i >= 0);
/** 같은 글자 두 장 사이에 끼어 있는 카드 수 */
const between = (list, char) => {
  const [a, b] = gaps(list, char);
  return b - a - 1;
};
/** 다음 바퀴의 첫 카드가 나올 때까지 답한다. decide(card)가 true면 알았어요 */
function playRound(s, rng, decide = () => true) {
  const r = s.round.no;
  while (s.current.kind === "again" || s.current.round <= r) s = answer(s, decide(s.current), rng);
  return s;
}
/** 지금 카드를 몰랐어요로 하고 알았어요를 AGAIN_AFTER번 누른다. 그 사이에 나온 글자도 돌려준다 */
function missAndWait(s, rng) {
  s = answer(s, false, rng);
  const shown = [];
  for (let i = 0; i < AGAIN_AFTER; i += 1) {
    shown.push(s.current.char);
    s = answer(s, true, rng);
  }
  return { s, shown };
}

test("a new round holds each of the 104 letters once as a round card", () => {
  const s = newState(seeded(1));
  const all = cards(s);
  assert.equal(all.length, 104);
  assert.ok(all.every((c) => c.kind === "round" && c.round === 1));
  assert.deepEqual(new Set(all.map((c) => c.char)), new Set(KANA.map((k) => k.char)));
  assert.deepEqual(s.round, { no: 1, seen: 0, known: 0, missed: 0 });
});

test("each round comes in a new order", () => {
  const rng = seeded(2);
  let s = newState(rng);
  const first = cards(s).map((c) => c.char);
  s = playRound(s, rng);
  assert.notDeepEqual(roundCards(s, 2).map((c) => c.char), first);
});

test("a missed letter comes back as an again card after three other cards", () => {
  const rng = seeded(3);
  const s0 = newState(rng);
  const c = s0.current.char;
  const { s, shown } = missAndWait(s0, rng);
  assert.equal(shown.length, AGAIN_AFTER);
  assert.ok(!shown.includes(c), `${c} came back early: ${shown}`);
  assert.deepEqual([s.current.char, s.current.kind], [c, "again"]);
});

test("missing the again card brings it back after three more cards", () => {
  const rng = seeded(4);
  let s = newState(rng);
  const c = s.current.char;
  ({ s } = missAndWait(s, rng));
  assert.deepEqual([s.current.char, s.current.kind], [c, "again"]);
  let shown;
  ({ s, shown } = missAndWait(s, rng));
  assert.ok(!shown.includes(c), `${c} came back early: ${shown}`);
  assert.deepEqual([s.current.char, s.current.kind], [c, "again"]);
});

test("knowing an again card keeps the letter weak", () => {
  const rng = seeded(5);
  let s = newState(rng);
  const c = s.current.char;
  ({ s } = missAndWait(s, rng));
  assert.equal(s.current.kind, "again");
  s = answer(s, true, rng);
  assert.equal(s.stats[c].weak, true);
});

test("a weak letter clears only when known on a round or extra card of a later round", () => {
  const rng = seeded(6);
  let s = newState(rng);
  const c = s.current.char;
  // 바퀴 1: c의 바퀴 카드는 몰랐어요, 다시 카드는 알았어요
  s = playRound(s, rng, (card) => !(card.char === c && card.kind === "round"));
  assert.equal(s.stats[c].weak, true);
  // 바퀴 2: c의 첫 바퀴·덤 카드는 몰랐어요, 나머지 c 카드는 알았어요
  let missed = 0;
  s = playRound(s, rng, (card) => {
    if (card.char !== c || card.kind === "again" || missed > 0) return true;
    missed += 1;
    return false;
  });
  assert.equal(missed, 1);
  assert.equal(s.stats[c].weak, true);
  // 바퀴 3: c의 첫 바퀴·덤 카드에서 알았어요
  while (!(s.current.char === c && s.current.kind !== "again")) s = answer(s, true, rng);
  assert.equal(s.current.round, 3);
  s = answer(s, true, rng);
  assert.equal(s.stats[c].weak, false);
});

test("a weak letter gets one extra card in the next round, more than EXTRA_GAP cards from its round card", () => {
  const rng = seeded(8);
  let s = newState(rng);
  const c = s.current.char;
  s = playRound(s, rng, (card) => !(card.char === c && card.kind === "round"));
  const next = roundCards(s, 2);
  assert.equal(next.length, 105);
  assert.deepEqual(next.filter((card) => card.char === c).map((card) => card.kind).sort(), ["extra", "round"]);
  assert.ok(between(next, c) > EXTRA_GAP, `only ${between(next, c)} cards between`);
});

test("missing the last card of a round still brings it back after three cards", () => {
  const rng = seeded(9);
  let s = newState(rng);
  while (s.queue.length > 0) s = answer(s, true, rng);
  const c = s.current.char;
  ({ s } = missAndWait(s, rng));
  assert.deepEqual([s.current.char, s.current.kind], [c, "again"]);
  assert.equal(s.lastShuffled, 2);
});

test("a letter that turns weak after the next round was shuffled gets its extra card from the round after", () => {
  const rng = seeded(10);
  let s = newState(rng);
  while (s.queue.length > 1) s = answer(s, true, rng);
  const a = s.current.char;
  s = answer(s, false, rng);
  assert.equal(s.lastShuffled, 2);
  const b = s.current.char;
  assert.deepEqual([s.current.kind, s.current.round], ["round", 1]);
  s = answer(s, false, rng);
  assert.equal(s.lastShuffled, 2);
  const count = (r, char) => roundCards(s, r).filter((card) => card.char === char).length;
  assert.equal(count(2, a), 2);
  assert.equal(count(2, b), 1);
  s = playRound(s, rng, (card) => !(card.char === b && card.kind === "round"));
  assert.equal(count(3, b), 2);
});

test("the same letter never comes twice in a row", () => {
  const rng = seeded(7);
  let s = newState(rng);
  const shown = [s.current.char];
  for (let i = 0; i < 1500; i += 1) {
    s = answer(s, rng() >= 0.3, rng);
    shown.push(s.current.char);
  }
  assert.deepEqual(repeats(shown), []);
});

test("a new round never starts with the letter that came just before it", () => {
  const zero = () => 0; // 이 무작위 함수로 섞으면 늘 イ가 맨 앞에 온다
  const s0 = newState(zero);
  assert.equal(s0.current.char, "イ");
  s0.queue = []; // イ가 이번 바퀴의 마지막 카드
  for (const knew of [true, false]) {
    const s = answer(s0, knew, zero);
    assert.equal(s.current.round, 2);
    assert.notEqual(s.current.char, "イ", knew ? "after knowing" : "after missing");
  }
});

test("the round counter counts round cards only", () => {
  const rng = seeded(11);
  let s = newState(rng);
  const c = s.current.char;
  s = answer(s, false, rng);
  assert.deepEqual(s.round, { no: 1, seen: 1, known: 0, missed: 1 });
  for (let i = 0; i < AGAIN_AFTER; i += 1) s = answer(s, true, rng);
  assert.equal(s.current.kind, "again");
  const before = { ...s.round };
  s = answer(s, false, rng);
  assert.deepEqual(s.round, before);
  assert.deepEqual([s.stats[c].seen, s.stats[c].missed], [2, 2]);
});

test("a finished round is reported once and the new round counts from zero", () => {
  const rng = seeded(12);
  let n = 0;
  let s = playRound(newState(rng), rng, () => (n += 1) % 5 !== 0);
  assert.equal(s.finished.no, 1);
  assert.equal(s.finished.known + s.finished.missed, 104);
  assert.deepEqual(s.round, { no: 2, seen: 0, known: 0, missed: 0 });
  s = answer(s, true, rng);
  assert.equal(s.finished, null);
});

test("with all 104 letters weak the next round has 208 cards, each pair more than EXTRA_GAP apart", () => {
  const rng = seeded(13);
  const s0 = newState(rng);
  s0.queue = [];
  s0.stats = Object.fromEntries(
    KANA.map((k) => [k.char, { seen: 1, known: 0, missed: 1, weak: true, weakRound: 1, lastMissed: 1 }]),
  );
  const s = answer(s0, false, rng);
  const next = roundCards(s, 2);
  assert.equal(next.length, 208);
  for (const k of KANA) assert.ok(between(next, k.char) > EXTRA_GAP, `${k.char}: only ${between(next, k.char)} cards between`);
  assert.deepEqual(repeats(cards(s).map((c) => c.char)), []);
});

test("answer leaves the given state unchanged", () => {
  const rng = seeded(14);
  const s = newState(rng);
  const before = JSON.stringify(s);
  answer(s, false, rng);
  answer(s, true, rng);
  assert.equal(JSON.stringify(s), before);
});

test("a saved state comes back the same, other shapes come back null", () => {
  const rng = seeded(15);
  let s = newState(rng);
  for (let i = 0; i < 30; i += 1) s = answer(s, i % 4 !== 0, rng);
  assert.deepEqual(restoreState(JSON.parse(JSON.stringify(s))), s);
  const changed = (change) => {
    const t = JSON.parse(JSON.stringify(s));
    change(t);
    return t;
  };
  const someChar = Object.keys(s.stats)[0];
  const shapes = {
    null: null,
    "empty object": {},
    string: "x",
    "version 2": changed((t) => { t.version = 2; }),
    "unknown letter": changed((t) => { t.current.char = "あ"; }),
    "unknown kind": changed((t) => { t.queue[0].kind = "bonus"; }),
    "weak not true/false": changed((t) => { t.stats[someChar].weak = "yes"; }),
    "round 0": changed((t) => { t.round.no = 0; }),
  };
  for (const [name, raw] of Object.entries(shapes)) assert.equal(restoreState(raw), null, name);
});

test("weakChars lists weak letters, most recently missed first", () => {
  const rng = seeded(16);
  let s = newState(rng);
  const a = s.current.char;
  s = answer(s, false, rng);
  const b = s.current.char;
  s = answer(s, false, rng);
  assert.deepEqual(weakChars(s), [b, a]);
});

/** 1차 코드가 저장한 글자 기록(tests/fixtures/letters-v1.json). 지금 폰에 쌓인 기록과 같은 모양이다 */
const LETTERS_V1 = JSON.parse(readFileSync(new URL("./fixtures/letters-v1.json", import.meta.url), "utf8"));
const WORDLIKE = Array.from({ length: 30 }, (_, i) => `w${i}`);

test("a letter record saved by the first version still loads and plays on", () => {
  assert.deepEqual(restoreState(structuredClone(LETTERS_V1)), LETTERS_V1);
  assert.equal(answer(LETTERS_V1, true, seeded(31)).tick, LETTERS_V1.tick + 1);
});

test("createDeck runs the same rules on another list", () => {
  const d = createDeck(WORDLIKE);
  const rng = seeded(32);
  let s = d.newState(rng);
  assert.equal(cards(s).length, 30);
  assert.deepEqual(new Set(cards(s).map((c) => c.char)), new Set(WORDLIKE));
  const missed = s.current.char;
  s = d.answer(s, false, rng);
  while (s.current.kind === "again" || s.current.round <= 1) s = d.answer(s, true, rng);
  assert.equal(roundCards(s, 2).filter((c) => c.char === missed).length, 2, "약한 항목의 덤 카드가 없음");
  const shown = [s.current.char];
  for (let i = 0; i < 1500; i += 1) {
    s = d.answer(s, rng() < 0.7, rng);
    shown.push(s.current.char);
  }
  assert.deepEqual(repeats(shown), []);
  assert.deepEqual(d.restoreState(structuredClone(s)), s);
  assert.ok(d.weakChars(s).every((c) => WORDLIKE.includes(c)));
});

test("each deck accepts only records of its own list", () => {
  const d = createDeck(WORDLIKE);
  assert.equal(d.restoreState(newState(seeded(33))), null);
  assert.equal(restoreState(d.newState(seeded(34))), null);
});

test("createDeck refuses an empty list or a repeated item", () => {
  assert.throws(() => createDeck([]));
  assert.throws(() => createDeck(["a", "b", "a"]));
});
