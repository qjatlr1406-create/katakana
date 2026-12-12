# 가타카나 앱 2차 구현 계획: 여행 단어 카드

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 글자 카드 옆에 [단어] 쪽을 더한다. 여행 단어 133개(가타카나 84 + 히라가나 49)를 같은 카드 방식으로 익히게 하고, 여행 전에 올린다.

**Architecture:**
- `js/deck.js`에 `createDeck(목록)`을 더해 1차의 나오는 순서 규칙을 단어 목록에도 쓴다.
- 새 파일 `js/words.js`는 단어 목록을 들고, 읽는 법과 도움 줄을 1차 글자 표(`js/kana.js`)에서 만든다.
- `js/main.js`는 쪽(글자/단어)마다 상태와 저장 키를 따로 두고, 버튼으로 바꾼다.
- 저장은 `js/storage.js`(+`removeMine`), 데이터 없이 열기는 `sw.js`(v2)가 맡는다.

**Tech Stack:**
- HTML·CSS·자바스크립트 모듈, 빌드 도구 없음
- Node 22 `node --test`
- Playwright: 이미 설치되어 있다. `require("playwright")`로 쓰고, `playwright install`은 하지 않는다.

**Spec:** `docs/superpowers/specs/2026-12-12-katakana-words-design.md` (1차는 `2026-12-12-katakana-app-design.md`). 앱끼리 규칙은 `CLAUDE.md`에 있다.

## Global Constraints
- **저장 키**
  - `katakana:v1`: 글자. 모양을 그대로 둔다.
  - `katakana:words:v1`: 단어. 깨진 원본은 `katakana:corrupt:words:v1`.
  - `katakana:mode:v1`: `"kana"`나 `"words"`. 다른 값이면 글자 쪽.
- **캐시**는 `katakana-v2`다. 이미 배포했으므로 v1에서 올린다.
- **앱 틀에서 온 검사는 고치지 않는다**: `tests/rules.test.js`, `tests/storage.test.js`, `tests/name.test.js`, `e2e/pages-server.cjs`, `e2e/sw-update.cjs`, `e2e/neighbors.cjs`.
  - `js/storage.js`에는 `removeMine`을 더하기만 한다. 있는 함수는 그대로 두고, `clearMine`도 남긴다(이웃 검사가 직접 부른다).
- **R3**: `js/` 안에서 `localStorage`·`sessionStorage`·`indexedDB`라는 낱말은 `js/storage.js`에만 쓴다. 주석도 마찬가지다.
- **R4**: 저장소의 `.clear(`는 쓰지 않는다.
- 새 `js/` 파일은 만드는 Task에서 바로 `sw.js` `FILES`에 넣는다. `tests/offline.test.js`가 확인한다.
- **지원**: iOS 15.4 이상 Safari, 요즘 안드로이드 Chrome.
  - `light-dark()`, `toSorted`·`toSpliced`·`with`, `Object.groupBy`, 컨테이너 단위(`cqw`)는 쓰지 않는다.
- **크기**: 버튼 높이는 44px 이상이다(`정답 보기`·`알았어요`·`몰랐어요`는 60px). 가장 좁은 폭은 360px이다.
- **화면 문구(그대로)**
  - 쪽 버튼: `글자`, `단어`
  - 바퀴: `이번 바퀴 N / 133`(단어 쪽), `이번 바퀴 N / 104`(글자 쪽)
  - 약한 줄: `약한 단어 N`, `약한 글자 N`
  - 뜻 줄: `<뜻> · <묶음>`
  - 시트(글자 쪽): `글자 기록을 지울까요? 단어 기록은 그대로예요. 지운 기록은 되돌릴 수 없어요.`
  - 시트(단어 쪽): `단어 기록을 지울까요? 글자 기록은 그대로예요. 지운 기록은 되돌릴 수 없어요.`
  - 도움 줄: 설계 문구 그대로(Task 2의 시험에 있음)
- **공개 저장소**다. 여행지·날짜·가족 이야기·개인 링크·이메일·모델 이름을 쓰지 않는다.
- **브랜치**는 `ccr-f887c32d-ozyxm9`이다.
  - 커밋 메시지는 한국어로 쓰고, 끝에 `Co-Authored-By`·`Claude-Session` 두 줄을 붙인다.
  - `main`은 검사 네 개가 통과한 뒤 올린다(사용자 허락 받음).

## Review Focus
1. **지금 폰에 쌓인 글자 기록**(1차 코드가 저장한 것)은 새 버전에서 그대로 읽히고 이어진다. → Task 1 fixture 시험
2. **한쪽 [기록 지우기]**는 다른 쪽 기록과 다른 쪽 깨진 원본을 건드리지 않는다. 다시 열어도 그대로다. → Task 3 시험, Task 4 시나리오 C
3. **쪽을 바꾼 뒤**의 정답 보기·소리·알았어요/몰랐어요·키보드는 지금 보이는 쪽의 지금 카드에 간다. 정답을 본 채로 바꾸면 앞면부터 보인다. → Task 4 시나리오 A·B
4. **긴 것이 360px에 들어간다**: 가장 긴 단어(9자), 그 단어의 읽는 법·뜻·도움 줄, 약한 단어 칩 133개. → Task 2 시험(9자 이하), Task 4 시나리오 D
5. **두 군데 열어 둔 화면**은 단어 기록도 맞추고 쪽끼리 섞지 않는다. 쪽 저장이 이상하면 경고 없이 글자 쪽으로 열린다. → Task 4 시나리오 E·F

---

### Task 1: 같은 순서 규칙을 다른 목록에도 (`createDeck`)

**Files:**
- Create: `tests/fixtures/letters-v1.json` (지금 코드로 만든 글자 기록)
- Modify: `js/deck.js`
- Test: `tests/deck.test.js` (끝에 시험 4개를 더한다)

**Interfaces:**
- Produces:
  - `createDeck(chars: string[]) → { newState(rng), answer(state, knew, rng), restoreState(raw), weakChars(state) }`. 1차 규칙 그대로를 `chars`에 쓴다.
    - 빈 목록이나 겹친 항목이 있으면 `Error`를 던진다.
    - 카드와 기록의 `char` 자리에는 목록의 항목(글자나 단어)이 들어간다.
  - 지금 내보내는 `newState`·`answer`·`restoreState`·`weakChars`는 `createDeck(KANA.map((k) => k.char))`의 것을 그대로 내보낸다(`export const { … } = createDeck(…)`).
  - `AGAIN_AFTER`(3)·`EXTRA_GAP`(10)는 그대로다.

- [ ] **Step 1: 지금 코드로 글자 기록 하나를 만들어 둔다** (`js/deck.js`를 고치기 전에)

`tests/deck.test.js`의 `seeded`(mulberry32)를 시드 2024로 쓴다. `newState` 뒤 `answer`를 40번 부른다(`knew = i % 5 !== 0`). 결과를 `JSON.stringify(state, null, 2)`로 `tests/fixtures/letters-v1.json`에 쓴다. 쓰는 스크립트는 저장소 밖(임시 폴더)에 둔다.
Expected: 파일이 생기고, 지금 코드의 `restoreState`가 그 내용을 받아 준다(null 아님).

- [ ] **Step 2: 실패하는 시험을 쓴다** (`tests/deck.test.js` 끝, import 줄에 `createDeck` 더하기)

```js
import { readFileSync } from "node:fs";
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
```

- [ ] **Step 3: 실패하는지 본다**

Run: `node --test tests/deck.test.js`
Expected: FAIL. `does not provide an export named 'createDeck'`.

- [ ] **Step 4: `createDeck(chars)`를 `js/deck.js`에 만든다**
  - 지금의 `CHARS`·`IN_TABLE`과, 이것을 쓰는 함수(`appendRound`·`fits`·`insertAgain`·`isCard`·`restoreState`)를 `createDeck` 안으로 옮긴다.
  - 목록마다 따로 갖게 한다.
  - 맨 위 주석은 '카드의 char 자리에는 글자나 단어'로 고친다.

- [ ] **Step 5: 통과하는지 본다**

Run: `node --test tests/deck.test.js` → 21개 PASS.
Run: `npm test` → 59개 PASS.

- [ ] **Step 6: 커밋**

`git add js/deck.js tests/deck.test.js tests/fixtures/letters-v1.json` 뒤 커밋한다. 메시지: `feat: 같은 순서 규칙을 다른 목록에도(createDeck)`.

---

### Task 2: 단어 목록과 읽는 법 (`js/words.js`)

**Files:**
- Create: `js/words.js`
- Create: `tests/words.test.js`
- Modify: `sw.js` (`FILES`에 `"./js/words.js"`, `"./js/deck.js"` 다음)

**Interfaces:**
- Consumes:
  - `KANA`, `kanaOf(char) → {char, ko, ro} | undefined` (`js/kana.js`)
  - `createDeck` (Task 1, 시험에서만)
- Produces:
  - `GROUPS`: `["먹을 것", "마실 것", "가게", "교통·숙소", "표지판", "자주 보는 말"]` (얼린 배열)
  - `WORDS`: 얼린 배열이고, 항목은 얼린 `{ word, meaning, group }`이다.
    - 133개다. 설계의 목록과 순서 그대로, 가타카나 묶음 다섯 다음에 히라가나 묶음이 온다.
    - 뜻은 설계 글 그대로다. 예: `커피`, `라멘 면 아주 꼬들하게`, `(라멘 면) 꼬들하게`.
  - `wordOf(word) → 항목 | undefined`
  - `readingOf(word) → string`: 한글 읽는 법이다. 읽을 수 없으면 `Error`를 던진다.
  - `tipsOf(word) → string[]`: 도움 줄이다.

- [ ] **Step 1: 실패하는 시험을 쓴다** (`tests/words.test.js`)

시드 무작위 함수 `seeded`는 `tests/deck.test.js`의 것을 그대로 옮겨 쓴다.

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { GROUPS, WORDS, wordOf, readingOf, tipsOf } from "../js/words.js";
import { createDeck } from "../js/deck.js";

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
  for (const bad of ["", "ンア", "ーア", "ッア", "アッ", "アッー", "スプーン", "ア・", "・ア", "ヴ", "漢字", "コーひー", "abc"]) {
    assert.throws(() => readingOf(bad), undefined, bad);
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
```

- [ ] **Step 2: 실패하는지 본다**

Run: `node --test tests/words.test.js`
Expected: FAIL. `Cannot find module …/js/words.js`.

- [ ] **Step 3: `js/words.js`를 만든다**
  - **목록**: `[묶음, [[단어, 뜻], …]]` 꼴로 설계 순서대로 적고 얼린다.
  - **`toKatakana(s)`**: ぁ(U+3041)~ゖ(U+3096)에 0x60을 더한다.
  - **`COMBOS`**: 외래어용 작은 글자 14개다. `{ko, ro}`이고 설계 값 그대로다(ファ 화 fa … ジェ 제 je).
  - **`units(word)`**: 아래 차례로 단어를 조각으로 나눈다. `readingOf`와 `tipsOf`가 함께 쓴다.

```
- 빈 글이거나, 가타카나(+ー・)만도 히라가나만도 아니면 → throw
- 히라가나면 가타카나로 바꿔 읽되, 도움 줄의 기호는 원래 글자(っ, ん, う)를 쓴다
- 앞에서부터:
  1. 두 글자가 글자 표(キャ 등)에 있으면 → 그 한글
  2. 두 글자가 COMBOS에 있으면 → 그 한글 (도움: 작은 글자)
  3. ー → '-'. 앞 조각이 한글 음절이어야 한다
  4. ッ → 앞 음절에 받침 ㅅ. 앞이 받침 없는 음절이고, 바로 뒤가 1·2·7번 조각이어야 한다
  5. ン → 앞 음절에 받침 ㄴ. 앞이 받침 없는 음절이어야 한다
  6. 히라가나 단어에서 ウ이고 앞 조각의 로마자가 o나 u로 끝나면 → '-' (도움: 길게 읽는 う)
  7. 한 글자가 글자 표에 있으면 → 그 한글
  8. ・ → ' '. 맨 앞·맨 끝이 아니고 바로 앞이 ・가 아니어야 한다
  9. 그 밖 → throw
- 받침 더하기: 음절 코드 c에서 (c − 0xAC00) % 28 === 0일 때만 c + 19(ㅅ) 또는 c + 4(ㄴ)
```

  - **`readingOf`**: 조각의 한글을 이어 붙인다.
  - **`tipsOf`**: 히라가나 줄을 맨 앞에 두고, 기호 줄은 처음 나온 차례로 한 번씩 넣는다.

- [ ] **Step 4: 통과하는지 본다**

Run: `node --test tests/words.test.js` → 9개 PASS.
Run: `npm test` → `sw.js FILES holds every file …`만 FAIL(`./js/words.js`).

- [ ] **Step 5: `sw.js` `FILES`에 `"./js/words.js"`를 넣는다**

Run: `npm test` → 68개 PASS.

- [ ] **Step 6: 커밋**

`git add js/words.js tests/words.test.js sw.js` 뒤 커밋한다. 메시지: `feat: 여행 단어 133개와 읽는 법(js/words.js)`.

---

### Task 3: 이 앱 키를 골라 지우기 (`removeMine`)

**Files:**
- Modify: `js/storage.js` (끝에 함수 하나를 더한다. 있는 함수는 고치지 않는다)
- Create: `tests/remove.test.js` (앱 틀의 `tests/storage.test.js`는 고치지 않는다)

**Interfaces:**
- Produces: `removeMine(storage, ...names: string[]) → number`
  - `keyFor(name)`인 키만 지우고, 지운 수를 돌려준다.
  - `removeItem`이 예외를 던지면 그 키는 건너뛴다. 이 함수는 예외를 밖으로 던지지 않는다.

- [ ] **Step 1: 실패하는 시험을 쓴다**

맨 위에 `globalThis.APP_NAME = "katakana";`를 둔다. 가짜 저장소는 `map`·`length`·`key`·`getItem`·`setItem`·`removeItem`을 갖추고, `clear()`는 부르면 바로 실패하게 만든다.

```js
test("removeMine removes only the named keys of this app", () => {
  const s = fakeStorage({ "katakana:words:v1": "1", "katakana:corrupt:words:v1": "2", "katakana:v1": "3", "katakana:mode:v1": "4", "neighbor:x": "5", "katakana-x:k": "6" });
  assert.equal(removeMine(s, "words:v1", "corrupt:words:v1"), 2);
  assert.deepEqual([...s.map.keys()].sort(), ["katakana-x:k", "katakana:mode:v1", "katakana:v1", "neighbor:x"]);
  assert.equal(removeMine(s, "words:v1"), 0);
});

test("removeMine keeps going when the storage refuses", () => {
  const s = fakeStorage({ "katakana:v1": "1", "katakana:corrupt:v1": "2" });
  s.removeItem = (k) => { if (k === "katakana:v1") throw new Error("denied"); s.map.delete(k); };
  assert.equal(removeMine(s, "v1", "corrupt:v1"), 1);
  assert.deepEqual([...s.map.keys()], ["katakana:v1"]);
});
```

- [ ] **Step 2: 실패하는지 본다**

Run: `node --test tests/remove.test.js`
Expected: FAIL. `does not provide an export named 'removeMine'`.

- [ ] **Step 3: `removeMine`을 `js/storage.js` 끝에 만든다**

설명 주석에 R4를 적는다: '이 앱 키 중 이름을 받은 것만 지운다'.

- [ ] **Step 4: 통과하는지 본다**

Run: `npm test` → 70개 PASS(규칙 검사 포함).

- [ ] **Step 5: 커밋**

메시지: `feat: 이 앱 키를 골라 지우는 removeMine`.

---

### Task 4: 화면: [글자]·[단어] 쪽

**Files:**
- Modify: `index.html`, `style.css`, `js/main.js`
- Test: `e2e/smoke.cjs` (시나리오 A~F를 마지막 시나리오 '새 버전이 들어와도 기록 그대로' 앞에 더한다)

**Interfaces:**
- Consumes:
  - `createDeck` (Task 1)
  - `WORDS`, `wordOf`, `readingOf`, `tipsOf` (Task 2)
  - `removeMine` (Task 3)
  - 있는 것: `openStorage`·`loadJson`·`saveJson`·`keyFor`, `createSpeaker`, `KANA`·`kanaOf`, 글자 덱 함수
- Produces (화면 검사가 쓰는 것):
  - `#mode-kana`·`#mode-words`: 버튼이고, `aria-pressed`가 `"true"`/`"false"`다. `.modes` 묶음 안에 두고, `h1` 바로 아래에 놓는다.
  - `#tips`: `ul`이다. `#answer` 안 `#ro` 다음에 둔다. 단어 쪽이고 도움 줄이 있을 때만 보이며, 줄마다 `li` 하나다.
  - `#clear-text`: 시트의 문구 `p`다.
  - 앞면 `#kana`: 단어 쪽이면 클래스 `word`이고, `--len`(글자 수)을 단다. 글자 쪽은 1차 그대로다(두 글자면 `two`).

- [ ] **Step 1: 실패하는 시나리오를 쓴다** (`e2e/smoke.cjs`)

**준비**: `main()` 안에서 다음을 둔다.
- `words`: `js/words.js`를 `import`한 것
- `wordDeck = deck.createDeck(words.WORDS.map((w) => w.word))`
- `N = words.WORDS.length`
- `WORDS_KEY = `${APP}:words:v1``, `MODE_KEY = `${APP}:mode:v1``

**도우미**:
- `seedWords(page, word, edit = (s) => s)`: 단어 상태를 하나 만든다. `word`가 있으면 그 단어를 지금 카드로 바꾼다. `edit`을 거친 상태를 `WORDS_KEY`에 저장하고, `MODE_KEY`를 `"words"`로 해 둔 뒤 새로고침한다.
- `tipsText(page)`: `#tips li`의 글들
- `expectAnswerFits(page)`: `#ko`·`#ro`·`#tips`의 상자가 카드 안에 있고, 화면이 옆으로 넘치지 않는지 본다. `expectFits`와 같은 방식이다.
- `fakeSpeech`: 지금 '소리 듣기' 시나리오에 있는 가짜 음성 넣기 스크립트를 함수로 꺼낸 것

**시나리오 A**: 단어 쪽: 앞면엔 단어만, 정답 보기에 읽는 법·뜻·도움, 소리
```js
await page.goto(url);  // ctx.addInitScript(fakeSpeech)
assert.equal(await page.getAttribute("#mode-kana", "aria-pressed"), "true");
await page.click("#mode-words");
assert.equal(await page.getAttribute("#mode-words", "aria-pressed"), "true");
assert.equal(await text(page, "#round"), `이번 바퀴 0 / ${N}`);
await expectFront(page);
assert.equal(await shown(page, "#tips"), false, "앞면에 도움 줄이 보임");
assert.ok(words.wordOf(await kanaText(page)), "단어 목록에 없는 카드");
await seedWords(page, "チェックイン");
await page.click("#reveal");
assert.deepEqual([await page.locator("#ko").textContent(), await page.locator("#ro").textContent()], ["쳇쿠인", "체크인 · 교통·숙소"]);
assert.deepEqual(await tipsText(page), words.tipsOf("チェックイン"));
await page.click("#speak");
assert.deepEqual(await page.evaluate(() => window.__spoken), [["チェックイン", "ja-JP"]]);
await shot(page, "word-back.png");
await page.click("#yes");
assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`);
await expectFront(page);
assert.equal(await shown(page, "#tips"), false);
await page.click("#mode-kana");
const letter = await kanaText(page);
await page.click("#reveal"); await page.click("#speak");
assert.deepEqual((await page.evaluate(() => window.__spoken)).at(-1), [letter, "ja-JP"], "글자 쪽으로 바꾼 뒤 소리가 단어를 읽음");
```

**시나리오 B**: 글자·단어 기록이 따로 이어지고, 쪽을 바꾸면 그 쪽 카드 앞면부터, 다시 열면 마지막 쪽
```js
await respond(page, true); await respond(page, false);
const letter = await kanaText(page);
await page.click("#reveal");
await page.click("#mode-words");
await expectFront(page);
assert.equal(await text(page, "#round"), `이번 바퀴 0 / ${N}`);
assert.equal(await shown(page, "#weak"), false, "단어 쪽에 글자의 약한 줄이 보임");
const word = await kanaText(page);
await page.click("#reveal"); await page.keyboard.press("ArrowLeft");
assert.equal(await text(page, "#weak-count"), "약한 단어 1");
assert.deepEqual(await weakLetters(page), [word]);
await page.click("#mode-kana");
assert.equal(await kanaText(page), letter);
await expectFront(page);
assert.deepEqual([await text(page, "#round"), await text(page, "#weak-count")], ["이번 바퀴 2 / 104", "약한 글자 1"]);
await page.reload();
assert.equal(await page.getAttribute("#mode-kana", "aria-pressed"), "true", "마지막에 본 글자 쪽으로 안 열림");
await page.click("#mode-words"); await page.reload();
assert.equal(await page.getAttribute("#mode-words", "aria-pressed"), "true", "마지막에 본 단어 쪽으로 안 열림");
assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`);
```

**시나리오 C**: 한쪽 기록 지우기는 다른 쪽을 건드리지 않음
- 글자 쪽: 몰랐어요 1장
- 단어 쪽: 몰랐어요 1장
- 깨진 원본 두 키를 넣어 둔다: `${APP}:corrupt:words:v1`=`x`, `${APP}:corrupt:v1`=`y`
- 단어 쪽에서 지우기:
  - `#clear-text`가 단어 쪽 문구 그대로다
  - 지운 뒤 `이번 바퀴 0 / ${N}`, `#weak`가 숨겨짐
  - 단어 깨진 원본은 `null`, 글자 깨진 원본은 `y`
- 단어 쪽에서 알았어요 1장 → `1 / ${N}`
- 글자 쪽으로 바꾸기: `이번 바퀴 1 / 104`, `약한 글자 1`
- 글자 쪽에서 지우기:
  - `#clear-text`가 글자 쪽 문구 그대로다
  - 지운 뒤 `0 / 104`
- 새로고침
- 단어 쪽으로 바꾸기: 아직 `이번 바퀴 1 / ${N}`

**시나리오 D**: 긴 단어와 약한 단어 칩이 360px에 들어감(어두운 모드). `open({ ...NARROW, colorScheme: "dark" })`로 연다.
- 가장 긴 글자 수의 단어마다:
  - `seedWords(page, word)`
  - 앞면 `expectFits`
  - 정답 보기 뒤 `expectFits`와 `expectAnswerFits`
- 마지막 것은 `word-long-360-dark.png`로 찍는다.
- 133개를 모두 약한 단어로 심는다. 글자 쪽 시나리오 '약한 글자 104개도 두 줄 안에'와 같은 방식이다.
  - `약한 단어 133`
  - 칩은 두 줄 이하, 보인 칩과 +n의 합이 133
  - 옆으로 넘치지 않음

**시나리오 E**: 두 군데 열어 둔 화면이 단어 기록도 맞춤
- a: 단어 쪽으로 바꾼다
- c: 연다(`another()`) → 단어 쪽으로 열린다
- a: 알았어요, 몰랐어요
- c: `waitText(c, "#round", `이번 바퀴 2 / ${N}`, "열어 둔 다른 화면이 단어 기록을 따라오지 않음")`
- c: 글자 쪽으로 바꾸면 `이번 바퀴 0 / 104`(단어 기록이 섞이지 않음). 알았어요 1장.
- a: 글자 쪽으로 바꾸면 `waitText(a, "#round", "이번 바퀴 1 / 104", …)`

**시나리오 F**: 쪽 저장이 이상해도 글자 쪽으로 열림
- `MODE_KEY`에 `"x"`, `{bad`, `5`를 하나씩 넣고 새로고침한다.
- 매번 볼 것:
  - `#mode-kana`가 `aria-pressed="true"`
  - `#warning`이 숨겨짐
  - `이번 바퀴 0 / 104`

- [ ] **Step 2: 실패하는지 본다**

Run: `node e2e/smoke.cjs`
Expected: 새 시나리오 A~F가 FAIL(`#mode-words`가 없음). 1차 16개는 PASS. 마지막 줄 `FAIL 6개`.

- [ ] **Step 3: 화면을 만든다**
  - **`index.html`**
    - `h1` 아래에 `.modes`를 둔다(`role="group"`, `aria-label="공부할 것"`). 그 안에 `#mode-kana`(`글자`), `#mode-words`(`단어`)를 둔다.
    - `#answer` 안에 `#tips`를 둔다.
    - 시트 문구 `p`에 `id="clear-text"`를 단다.
  - **`style.css`**
    - `.modes`: 두 칸이고, 높이 44px 이상이다. 지금 쪽은 노란 바탕(`--hi`/`--hi-ink`), 다른 쪽은 `--soft`다.
    - `.kana.word`: 글자 수 `--len`으로 나눈다. 쓸 수 있는 폭은 `min(100vw, 520px)`에서 `.app` 좌우 여백(`max(16px, env(safe-area-inset-*))`)과 카드 안 여백 36px, 여유 8px을 뺀 것이다. 가로 화면의 노치 여백도 들어간다. 가장 크게는 88px이다.
    - 단어 쪽 읽는 법(`.answer.word .ko`): `clamp(24px, 7vw, 34px)`
    - `.tips`: 목록 표시 없음, 14px, `--mute` 색, 가운데 정렬
  - **`js/main.js`**
    - 쪽 둘(`kana`, `words`)을 같은 모양으로 둔다: 저장 이름(`"v1"`/`"words:v1"`), 덱, 전체 수, 약한 줄 이름, 시트 문구, `state`, `lastStored`.
    - 1차의 `load`·`save`·`syncFromStorage`·`respond`·지우기를 '지금 쪽'(또는 두 쪽 모두)에 쓰게 바꾼다.
    - 쪽 읽기: `loadJson(storage, "mode:v1", "kana")`. 값이 `"kana"`/`"words"`가 아니면 `"kana"`이고, 경고는 띄우지 않는다.
    - 쪽 바꾸기: 저장(`saveJson`, 실패해도 그대로 진행), 앞면으로, 소리 안내 지우기, 다시 그리기. 지금 쪽을 다시 누르면 아무것도 하지 않는다.
    - 지우기: `removeMine(storage, side.name, `corrupt:${side.name}`)` → 새 상태 → 저장 → 다시 그리기. 시트를 열 때 `#clear-text`를 그 쪽 문구로 바꾼다.
    - `storage` 알림: 키가 `null`이거나 두 쪽 키 중 하나면 두 쪽 모두 맞춘다. `visibilitychange`도 두 쪽 모두 맞춘다.
    - 단어 쪽 정답 면: `#ko`=`readingOf`, `#ro`=`${meaning} · ${group}`, `#tips`=`tipsOf`. 앞면에서는 `#ko`·`#ro`를 비우고 `#tips`를 숨긴다.
    - 소리는 지금 쪽의 지금 카드를 읽는다.
    - `localStorage`라는 낱말은 쓰지 않는다(R3).

- [ ] **Step 4: 통과하는지 본다**

Run: `SHOTS_DIR=<임시 폴더> node e2e/smoke.cjs` → 22개 PASS, `ALL PASS`.
그다음 스크린샷 `word-back.png`, `word-long-360-dark.png`를 직접 본다.

- [ ] **Step 5: 일부러 망가뜨려 시나리오가 잡는지 본다** (하나씩 되돌린다)
  - 지우기를 `clearMine`으로 → 시나리오 C FAIL
  - `storage` 알림을 글자 키만 → 시나리오 E FAIL
  - 쪽을 저장하지 않음 → 시나리오 B FAIL
  - `.kana.word` 크기 규칙 없앰 → 시나리오 D FAIL

- [ ] **Step 6: 나머지 검사**

Run: `npm test` → 70개 PASS. `node e2e/sw-update.cjs` → PASS. `node e2e/neighbors.cjs` → PASS.

- [ ] **Step 7: 커밋**

메시지: `feat: 단어 쪽([글자]·[단어] 버튼, 읽는 법·뜻·도움, 쪽별 기록)`.

---

### Task 5: 올릴 준비 (`sw.js` v2, 사용법, 규칙 문서)

**Files:**
- Modify: `sw.js` (`CACHE_VERSION = "v2"`), `README.md`, `CLAUDE.md`

- [ ] **Step 1: 고친다**
  - **`sw.js`**: `CACHE_VERSION`을 `"v2"`로 한다.
  - **`README.md`** '쓰는 법'에 단어 카드 문단을 넣는다.
    - 위의 [단어]를 누르면 여행 단어 카드가 나온다.
    - 소리 내어 바르게 읽었으면 [알았어요]를 누른다.
    - 정답 면 아래 줄이 ー·ッ·ン이나 히라가나 읽는 법을 알려 준다.
    - [기록 지우기]는 지금 보는 쪽만 지운다.
  - **`CLAUDE.md`**
    - '이 앱'에 저장 키 네 개를 적는다(`katakana:v1`, `katakana:words:v1`, `katakana:mode:v1`, 깨진 원본 `katakana:corrupt:<이름>`).
    - 설계 문서 두 개도 적는다.
    - '고쳐 올릴 때'의 '기록 지우기는 `clearMine`으로만'을 다음으로 바꾼다: '지울 때는 이 앱 키만 지운다(`clearMine`, 쪽별은 `removeMine`). `removeMine`은 이 앱이 `js/storage.js`에 더한 것이다.'

- [ ] **Step 2: 검사 네 개와 개인 정보 찾기**

Run: `npm test` → 70개 PASS.
Run: `node e2e/smoke.cjs` → 22개 PASS, `ALL PASS`.
Run: `node e2e/sw-update.cjs` → `PASS 새 버전이 들어감`.
Run: `node e2e/neighbors.cjs` → `PASS 이웃 앱의 기록과 보관함이 그대로임`.
Run: 바뀐 파일에서 여행지·날짜·이메일·모델 이름을 찾는다 → 없음.

- [ ] **Step 3: 커밋하고 브랜치를 올린다**

메시지: `chore: v2로 올릴 준비(캐시 v2, 사용법, 규칙 문서)`.
`git -c push.negotiate=true push origin ccr-f887c32d-ozyxm9`

---

## 마지막 검토와 올리기
1. 리뷰 꾸러미를 만들고(`review-package`), 가장 유능한 모델의 새 검토자 한 명이 전체를 검토한다. Critical·Important는 한 번에 고친다. 각각 실패하는 시험을 먼저 쓰고, 고친 뒤 전체 검사를 다시 돌린다.
2. 검사 네 개를 다시 돌려 모두 통과하는지 본다.
3. `main`에 올린다: `git fetch --depth=50 origin main && git merge-base --is-ancestor origin/main HEAD && git -c push.negotiate=true push origin HEAD:main`. `merge-base`가 실패하면 멈추고 사용자에게 알린다.
4. `gh api "repos/qjatlr1406-create/katakana/actions/runs?per_page=5"`에서 새 커밋의 'pages build and deployment'가 `completed success`인지 본다.
5. 사용자에게 알린다.
   - [단어] 버튼이 안 보이면 앱을 완전히 닫았다 다시 연다.
   - 단어 몇 개를 읽고 소리를 들어 본다.
   - 글자 기록이 그대로인지 본다.
