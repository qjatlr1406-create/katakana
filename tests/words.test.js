import { test } from "node:test";
import assert from "node:assert/strict";
import { GROUPS, WORDS, wordOf, readingOf, tipsOf } from "../js/words.js";
import { createDeck } from "../js/deck.js";

/** 시드가 있는 무작위 함수(mulberry32). tests/deck.test.js와 같다 */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KATAKANA = /^[ァ-ヶ・ー]+$/;
const HIRAGANA = /^[ぁ-ゖ]+$/;
const LONG_U = "う 오·우 소리 뒤의 う는 앞 소리를 길게 읽어요";
const N_TIP = (g) => `${g} 단어 안에서는 앞 글자의 받침(ㄴ)이에요`;

test("the word list holds 84 katakana and 49 hiragana words in six groups, none longer than 9", () => {
  assert.deepEqual(GROUPS, ["먹을 것", "마실 것", "가게", "교통·숙소", "표지판", "자주 보는 말"]);
  assert.equal(WORDS.filter((w) => KATAKANA.test(w.word)).length, 84);
  assert.equal(WORDS.filter((w) => HIRAGANA.test(w.word)).length, 49);
  assert.equal(WORDS.length, 133);
  assert.equal(new Set(WORDS.map((w) => w.word)).size, 133);
  assert.ok(Object.isFrozen(WORDS) && Object.isFrozen(GROUPS));
  for (const w of WORDS) {
    assert.ok(Object.isFrozen(w) && GROUPS.includes(w.group) && w.meaning.trim() !== "", w.word);
    assert.ok([...w.word].length <= 9, `${w.word}: 9자보다 김`);
  }
});

test("every word gets a Hangul reading", () => {
  for (const { word } of WORDS) assert.match(readingOf(word), /^[가-힣 -]+$/, word);
});

test("readings join the letter table's Hangul", () => {
  const cases = {
    "コーヒー": "코-히-", "チケット": "치켓토", "ラーメン": "라-멘", "カフェラテ": "카훼라테",
    "インフォメーション": "인훠메-숀", "ドン・キホーテ": "돈 키호-테", "ミネラルウォーター": "미네라루워-타-",
    "とんかつ": "톤카츠", "いらっしゃいませ": "이랏샤이마세", "てんぷら": "텐푸라", "ありがとう": "아리가토-",
    "しょうゆ": "쇼-유", "ふつう": "후츠-", "ちゃんぽん": "챤폰", "うどん": "우돈", "おおもり": "오오모리", "ゆ": "유",
  };
  for (const [word, reading] of Object.entries(cases)) assert.equal(readingOf(word), reading, word);
});

test("a long う only follows an o or u sound, and only in hiragana", () => {
  assert.equal(readingOf("おう"), "오-");
  assert.equal(readingOf("いう"), "이우");
  assert.equal(readingOf("オウ"), "오우");
});

test("readingOf refuses what it cannot read", () => {
  for (const bad of ["", "ンア", "ーア", "コーー", "ッア", "アッ", "アッー", "アッ・イ", "スプーン", "ア・", "・ア", "ア・・イ", "ヴ", "漢字", "コーひー", "abc"]) {
    assert.throws(() => readingOf(bad), /^Error: 읽는 법을 만들 수 없는 단어: /, bad);
  }
});

test("tips name only what the word holds, once each, in the order they first appear", () => {
  assert.deepEqual(tipsOf("トイレ"), []);
  assert.deepEqual(tipsOf("コーヒー"), ["ー 앞 소리를 길게 읽어요"]);
  assert.deepEqual(tipsOf("チェックイン"), [
    "チェ 체: 작은 ェ는 앞 글자에 붙여 한 소리로 읽어요",
    "ッ 작은 ツ는 다음 소리 앞에서 잠깐 멈춰요(받침 ㅅ)",
    N_TIP("ン"),
  ]);
  assert.deepEqual(tipsOf("ドン・キホーテ"), [N_TIP("ン"), "・ 단어 사이를 띄어 읽어요", "ー 앞 소리를 길게 읽어요"]);
});

test("a hiragana word first shows its katakana spelling and names its marks in hiragana", () => {
  assert.deepEqual(tipsOf("ありがとう"), ["히라가나 단어예요 · 가타카나로 쓰면 アリガトウ", LONG_U]);
  assert.deepEqual(tipsOf("いらっしゃいませ"), ["히라가나 단어예요 · 가타카나로 쓰면 イラッシャイマセ", "っ 작은 つ는 다음 소리 앞에서 잠깐 멈춰요(받침 ㅅ)"]);
  assert.deepEqual(tipsOf("うどん"), ["히라가나 단어예요 · 가타카나로 쓰면 ウドン", N_TIP("ん")]);
  assert.deepEqual(tipsOf("すし"), ["히라가나 단어예요 · 가타카나로 쓰면 スシ"]);
});

test("wordOf finds a word's entry", () => {
  assert.deepEqual(wordOf("コーヒー"), { word: "コーヒー", meaning: "커피", group: "마실 것" });
  assert.deepEqual(wordOf("ありがとう"), { word: "ありがとう", meaning: "고마워요", group: "자주 보는 말" });
  assert.equal(wordOf("없는 말"), undefined);
});

test("the word deck shows every word once a round and never the same word twice in a row", () => {
  const d = createDeck(WORDS.map((w) => w.word));
  const rng = seeded(41);
  let s = d.newState(rng);
  assert.equal([s.current, ...s.queue].length, 133);
  const shown = [s.current.char];
  for (let i = 0; i < 1500; i += 1) {
    s = d.answer(s, rng() < 0.6, rng);
    shown.push(s.current.char);
  }
  assert.deepEqual(shown.filter((c, i) => i > 0 && c === shown[i - 1]), []);
});
