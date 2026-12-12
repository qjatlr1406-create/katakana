# 가타카나 앱 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 가타카나 104자를 카드로 익히는 폰 앱을 `https://qjatlr1406-create.github.io/katakana/`에 올린다.

**Architecture:** 앱 틀(`app-template`)로 막 만든 저장소다. 화면 하나(`index.html`, `js/main.js`)가 작은 모듈 셋을 부른다: 글자 표(`js/kana.js`), 나오는 순서(`js/deck.js`, 무작위 함수를 인자로 받는 순수 함수), 소리(`js/speech.js`, 창 객체를 인자로 받음). 저장은 앱 틀의 `js/storage.js`, 데이터 없이 열기는 앱 틀의 `sw.js`를 그대로 쓴다.

**Tech Stack:** HTML·CSS·자바스크립트 모듈(빌드 도구 없음), Node 22 `node --test`, Playwright(이미 설치됨. `require("playwright")`, `playwright install`은 하지 않는다).

**Spec:** `docs/superpowers/specs/2026-12-12-katakana-app-design.md`(Task 1에서 넣는다). 앱끼리 규칙은 `CLAUDE.md`와 `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`. 모양은 연습 화면(이 저장소 밖의 한 파일짜리 페이지)을 따른다(글자 표 `K`, CSS, 소리 코드).

## Global Constraints
- 앱 이름 `katakana`. 저장 키 `katakana:v1`, 깨진 원본은 `katakana:corrupt:v1`. 캐시 `katakana-v<n>`(지금 `v1`, 아직 어느 폰에도 없음). 서비스 워커 범위는 기본값.
- 앱 틀 규칙 R1~R7. 앱 틀에서 온 검사와 부품은 고치지 않는다: `tests/rules.test.js`, `tests/storage.test.js`, `tests/name.test.js`, `e2e/pages-server.cjs`, `e2e/sw-update.cjs`, `e2e/neighbors.cjs`, `js/storage.js`. `sw.js`는 `FILES`와 `CACHE_VERSION`만 고친다.
- `e2e/pages-server.cjs`의 `makeSite`는 `sw.js`의 `FILES`에 있는 파일만 올린다. 그래서 새 `js/` 파일은 만드는 Task에서 바로 `FILES`에 넣는다(Task 2의 `tests/offline.test.js`가 확인).
- 저장은 `js/storage.js`의 `openStorage`·`loadJson`·`saveJson`·`clearMine`으로만 한다.
- 지원: iOS 15.4 이상 Safari, 요즘 안드로이드 Chrome. `light-dark()`, `toSorted`·`toSpliced`·`with`, `Object.groupBy`는 쓰지 않는다.
- 웹 글꼴 없이 폰 글꼴만 쓴다. 어두운 모드는 `@media (prefers-color-scheme: dark)`로 나눈다.
- 색: 바탕 `#c4331f`, 카드 `#fffaf3`, 카드 글자 `#1c1714`, 한글 정답 `#c4331f`, 로마자 `#857a72`, 노란 버튼 `#ffd23f`(글자 `#1c1714`), 소리 버튼 `rgba(255,255,255,.17)`. 어두운 모드: 바탕 `#3a110b`, 카드 `#231b18`, 카드 글자 `#f5ede5`, 한글 정답 `#ff7358`, 로마자 `#a99d94`.
- 버튼 높이 44px 이상, `정답 보기`·`알았어요`·`몰랐어요`는 60px. 가장 좁은 폭 360px.
- 화면 문구(그대로): `가타카나`, `이번 바퀴 N / 104`, `알았어요 N · 몰랐어요 N`, `정답 보기`, `소리 듣기`, `몰랐어요`, `알았어요`, `약한 글자 N`, `기록 지우기`, `한 바퀴 다 봤어요 · 알았어요 N · 몰랐어요 N`. 소리 안내: `이 폰에서는 소리를 낼 수 없어요`, `일본어 음성이 없어 소리가 어색할 수 있어요`.
- 글자 표는 설계의 104자를 설계의 순서로 쓴다(기본 46 · 점 20 · 동그라미 5 · 작은 ャュョ 33).
- 공개 저장소다. 문서와 코드에 가족 이야기, 개인 링크, 이메일, 모델 이름을 쓰지 않는다.
- 작업 브랜치 `ccr-f887c32d-ozyxm9`. 커밋 메시지는 한국어로 쓰고, 끝에 이 세션의 `Co-Authored-By`·`Claude-Session` 두 줄을 붙인다. `main`은 사용자 허락을 받고 올린다.

## Review Focus
1. **약한 글자가 아주 많을 때(104자 모두).** 다음 바퀴가 208장이어도 같은 글자가 연달아 나오지 않고 두 장 간격이 지켜진다. 약한 글자 줄은 360px에서 두 줄을 넘지 않고 `+n`으로 줄어든다. → Task 3 시험, Task 5 시나리오 8
2. **바퀴 끝(남은 카드 0~2장)에서 몰랐어요.** 다음 바퀴는 한 번만 미리 섞고, 다시 카드는 그래도 세 장 뒤에 나온다. 미리 섞은 뒤에 약한 글자가 된 글자는 그다음 바퀴부터 덤 카드를 받는다. → Task 3 시험
3. **저장된 기록이 깨졌거나 모양이 다를 때(JSON 깨짐, 버전 다름, 모르는 글자).** 앱이 멈추지 않고 새로 시작한다. 원본은 `katakana:corrupt:v1`에 남기고 경고를 한 줄 띄운다. → Task 3 `restoreState` 시험, Task 5 시나리오 13
4. **`js/` 파일이 `sw.js` `FILES`에서 빠질 때.** 비행기 모드에서만 앱이 깨진다. → Task 2 `tests/offline.test.js`, Task 5 시나리오 14
5. **음성 목록이 처음엔 비었다가 나중에 채워지거나 `speak()`가 예외를 던질 때.** 앱이 멈추지 않고 알맞은 안내를 한다. → Task 4 시험

---

### Task 1: 앱 이름과 문서

**Files:**
- Modify: `app-name.js`(`globalThis.APP_NAME = "katakana";`), `package.json`(`"name": "katakana"`)
- Modify: `CLAUDE.md`
  - 제목은 `# 가타카나 앱 규칙`으로 한다.
  - `## 이 저장소` 절은 아래 `## 이 앱`으로, `## 새 앱을 이 틀로 만들었을 때 Claude가 할 일` 절은 아래 `## 고쳐 올릴 때`로 바꾼다.
  - 규칙·이름표·올리기 절은 그대로 둔다.
- Create: `docs/superpowers/specs/2026-12-12-katakana-app-design.md`. 원본을 복사하되 요구 사항은 그대로 둔다. 공개 저장소이므로 쓰는 사람의 가족 이야기, Claude 페이지 링크, 이 컴퓨터의 경로는 빼거나 '쓰는 사람'으로 바꾼다.
- Create: `docs/superpowers/plans/2026-12-12-katakana-app.md`(이 계획)
- Delete: `docs/superpowers/plans/2026-12-12-app-template.md`(앱 틀의 계획)

`## 이 앱`:
- 가타카나 104자를 카드로 익히는 폰 앱이다. 주소는 `https://qjatlr1406-create.github.io/katakana/`.
- 저장 키는 `katakana:v1`(깨진 원본은 `katakana:corrupt:v1`), 캐시 이름은 `katakana-v<n>`.
- 설계는 `docs/superpowers/specs/2026-12-12-katakana-app-design.md`, 앱끼리 규칙은 `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`에 있다. 이 저장소는 `app-template`으로 만들었다.

`## 고쳐 올릴 때`:
- `sw.js`의 `CACHE_VERSION`을 올린다(`v1` → `v2` …). 새 파일은 `FILES`에 넣는다(`tests/offline.test.js`가 확인한다).
- 저장은 `js/storage.js`로만 하고, 기록 지우기는 `clearMine`으로만 한다.
- 검사 네 개를 돌린다: `npm test`, `node e2e/smoke.cjs`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs`. 앱 틀에서 온 검사는 고치지 않는다.

- [ ] **Step 1: 이름 검사가 지금 실패하는지 확인**
  Run: `npm test 2>&1 | grep -E "^not ok|^# fail"`
  Expected: `not ok … APP_NAME matches the repository name (R2)`, `# fail 1`
- [ ] **Step 2: 위 Files대로 바꾼다**
- [ ] **Step 3: 검사** — Run: `npm test 2>&1 | grep -E "^# (pass|fail)"` / Expected: `# fail 0`
- [ ] **Step 4: 커밋** — `chore: 앱 이름 katakana, CLAUDE.md와 설계·계획 문서`

---

### Task 2: 글자 표 `js/kana.js`와 오프라인 파일 목록 검사

**Files:** Create `js/kana.js`, `tests/kana.test.js`, `tests/offline.test.js` · Modify `sw.js`(`FILES`에 `"./js/kana.js"`)

**Interfaces:**
- Produces: `export const KANA`. 얼어 있는(`Object.freeze`) 배열이고, 항목은 얼어 있는 `{ char, ko, ro }`다. 설계 순서 그대로 104개. `export function kanaOf(char) → { char, ko, ro } | undefined`.

- [ ] **Step 1: 실패하는 시험 쓰기**

`tests/kana.test.js`:
```js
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
```

`tests/offline.test.js`:
```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FILES = [...readFileSync(join(ROOT, "sw.js"), "utf8").match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

test("sw.js FILES holds every file the app needs to open without data", () => {
  const js = readdirSync(join(ROOT, "js"), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => `./js/${f}`);
  const need = ["./", "./index.html", "./style.css", "./manifest.webmanifest", "./app-name.js", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", ...js];
  assert.deepEqual(need.filter((f) => !FILES.includes(f)), []);
});

test("every file in sw.js FILES exists", () => {
  assert.deepEqual(FILES.filter((f) => f !== "./" && !existsSync(join(ROOT, f))), []);
});
```
- [ ] **Step 2: 실패 확인** — Run: `node --test tests/kana.test.js` / Expected: FAIL(`js/kana.js`를 못 찾음)
- [ ] **Step 3: `js/kana.js` 만들기.** 연습 화면의 `K` 배열을 `{ char, ko, ro }` 104개로 옮기고, 배열과 항목을 모두 얼린다. `kanaOf`는 글자로 찾는 `Map`을 쓴다.
- [ ] **Step 4: 목록 검사가 잡는지 확인** — Run: `npm test 2>&1 | grep -E "^not ok|^# fail"` / Expected: `not ok … sw.js FILES holds every file …`(`./js/kana.js`가 빠짐)만 실패
- [ ] **Step 5: `sw.js` `FILES`의 `"./js/main.js",` 다음 줄에 `"./js/kana.js",`를 넣는다**
- [ ] **Step 6: 검사** — Run: `npm test 2>&1 | grep -E "^# (pass|fail)"` / Expected: `# fail 0`
- [ ] **Step 7: 커밋** — `feat: 가타카나 104자 표, 오프라인 파일 목록 검사`

---

### Task 3: 나오는 순서 `js/deck.js`

**Files:** Create `js/deck.js`, `tests/deck.test.js` · Modify `sw.js`(`FILES`에 `"./js/deck.js"`)

**Interfaces:**
- Consumes: `KANA`(Task 2)
- Produces:
  - `export const AGAIN_AFTER = 3`(다시 카드 앞에 끼는 카드 수), `export const EXTRA_GAP = 10`(같은 바퀴에서 약한 글자 두 장 사이에 끼는 최소 카드 수)
  - 카드 `{ char, kind: "round" | "extra" | "again", round }`
  - 상태는 저장하는 모양 그대로다:
    `{ version: 1, tick, lastShuffled, round: { no, seen, known, missed }, finished: null | { no, known, missed }, current: Card, queue: Card[], stats: { [char]: { seen, known, missed, weak, weakRound, lastMissed } } }`
  - `newState(rng) → State`, `answer(state, knew, rng) → State`(받은 상태는 바꾸지 않고 새 상태를 준다), `restoreState(raw) → State | null`, `weakChars(state) → string[]`
  - `rng`는 `Math.random`과 같은 꼴(`() => 0 이상 1 미만`)

**규칙**(설계의 '나오는 순서'를 정한 대로 옮김):
1. **바퀴 섞기**(`lastShuffled + 1`번 바퀴)
   - 104자의 바퀴 카드를 `rng`로 Fisher–Yates 섞는다.
   - 그때 약한 글자마다 덤 카드를 한 장씩 넣는다. 같은 글자의 바퀴 카드와 다른 카드가 `EXTRA_GAP`장 넘게 끼는 자리 중에서 무작위로 고른다.
   - 첫 카드가 바로 앞 카드(남은 순서의 끝, 남은 순서가 비었으면 지금 카드)와 같은 글자면, 바꿔도 규칙이 다 지켜지는 가장 앞의 카드와 자리를 바꾼다. 규칙은 이웃 글자가 다를 것, 쌍 간격이 지켜질 것이다.
   - 섞은 카드는 남은 순서 끝에 붙인다.
2. **답할 때 기록**
   - 먼저 `finished = null`로 하고, `tick`을 1 올린다.
   - 지금 카드 글자의 `seen`과 `known`/`missed`를 더한다. 이것은 모든 카드에서 더한다.
   - 지금 카드가 바퀴 카드면 `round.seen`과 `round.known`/`round.missed`도 더한다.
3. **알았어요를 누르면**: 종류가 `again`이 아니고, 약한 글자이고, `card.round > weakRound`이면 약한 글자에서 뺀다.
4. **몰랐어요를 누르면**
   - 약한 글자로 하고, `weakRound = round.no`, `lastMissed = tick`으로 둔다.
   - 남은 순서가 `AGAIN_AFTER`장보다 적으면 다음 바퀴를 먼저 섞어 붙인다. 이 글자도 이미 약한 글자이므로 그 바퀴에서 덤 카드를 받는다.
   - 다시 카드 `{ char, kind: "again", round: round.no }`를 남은 순서의 `AGAIN_AFTER` 자리에 넣는다. 그 자리의 앞이나 뒤 카드가 같은 글자면 한 칸씩 뒤로 민다.
5. **다음 카드로**
   - 남은 순서가 비었으면 다음 바퀴를 섞어 붙인다.
   - 맨 앞 카드를 `current`로 한다.
   - 그 카드가 `again`이 아니고 `round > round.no`이면 새 바퀴다. `finished = { no, known, missed }`(끝난 바퀴)로 두고, `round = { no: card.round, seen: 0, known: 0, missed: 0 }`로 바꾼다.
6. **`restoreState`**는 모양이 맞는지만 본다. 고쳐 쓰지 않는다. 다음 중 하나라도 틀리면 `null`이다.
   - `version === 1`
   - 정수들이 0 이상(`round.no`·`lastShuffled`는 1 이상)
   - `finished`는 `null`이거나 `{ no, known, missed }`
   - 카드의 `char`가 `KANA`에 있고, `kind`가 셋 중 하나이고, `round`가 1 이상 정수
   - `stats`의 키는 `KANA` 글자이고, 값의 수는 0 이상 정수, `weak`는 참·거짓
7. **`weakChars`**는 약한 글자를 `lastMissed`가 큰 것부터 돌려준다.

- [ ] **Step 1: 실패하는 시험 `tests/deck.test.js` 쓰기**
```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { KANA } from "../js/kana.js";
import { AGAIN_AFTER, EXTRA_GAP, newState, answer, restoreState, weakChars } from "../js/deck.js";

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
/** 다음 바퀴의 첫 카드가 나올 때까지 답한다. decide(card)가 true면 알았어요 */
function playRound(s, rng, decide = () => true) {
  const r = s.round.no;
  while (s.current.kind === "again" || s.current.round <= r) s = answer(s, decide(s.current), rng);
  return s;
}
```
시험(이름과 확인할 것):
- `a new round holds each of the 104 letters once as a round card`
  - `newState(seeded(1))`에서 `cards(s).length === 104`
  - 모든 카드가 `kind "round"`·`round 1`이고, 글자 집합이 `KANA` 글자 집합과 같다
  - `s.round`가 `{ no: 1, seen: 0, known: 0, missed: 0 }`
- `each round comes in a new order`: `playRound` 뒤 `roundCards(s, 2)`의 글자 순서가 바퀴 1 순서와 다르다(`notDeepEqual`)
- `a missed letter comes back as an again card after three other cards`
  - 첫 카드를 몰랐어요로 한 뒤 알았어요 `AGAIN_AFTER`번
  - 그 사이 글자에 그 글자가 없다
  - 이제 `current`가 `{ char: 그 글자, kind: "again" }`이다
- `missing the again card brings it back after three more cards`: 위에 이어서 다시 카드를 몰랐어요로 하면, 알았어요 세 번 뒤 또 같은 글자의 다시 카드가 나온다
- `knowing an again card keeps the letter weak`: 다시 카드에서 알았어요를 눌러도 `stats[c].weak === true`
- `a weak letter clears only when known on a round or extra card of a later round`
  - 바퀴 1: `c`의 바퀴 카드는 몰랐어요, 다시 카드는 알았어요 → 바퀴가 끝나도 `weak === true`
  - 바퀴 2: `c`의 첫 바퀴·덤 카드는 몰랐어요, 나머지 `c` 카드는 알았어요 → 바퀴가 끝나도 `weak === true`
  - 바퀴 3: `c`의 첫 바퀴·덤 카드에서 알았어요 → `weak === false`
- `a weak letter gets one extra card in the next round, more than EXTRA_GAP cards from its round card`
  - 바퀴 1에서 첫 글자 `c`만 몰랐어요로 한다
  - `roundCards(s, 2)`는 105장이고, `c`의 종류를 정렬하면 `["extra", "round"]`다
  - `gaps`의 차이가 `> EXTRA_GAP`
- `missing the last card of a round still brings it back after three cards`
  - 남은 순서가 빌 때까지 알았어요를 누른 뒤 마지막 카드를 몰랐어요로 한다
  - 알았어요 세 번 뒤 `current`가 그 글자의 다시 카드다
- `a letter that turns weak after the next round was shuffled gets its extra card from the round after`
  - 남은 순서가 1장일 때 `a`를 몰랐어요로 한다 → `lastShuffled === 2`
  - 이어서 바퀴 1의 마지막 카드 `b`를 몰랐어요로 한다 → `lastShuffled === 2` 그대로
  - `roundCards(s, 2)`에서 `a`는 2장, `b`는 1장
  - 바퀴 2에서도 `b`의 바퀴 카드를 몰랐어요로 하면, `roundCards(s, 3)`에서 `b`는 2장
- `the same letter never comes twice in a row`: `seeded(7)`로 1500번 답하고(`rng() < 0.3`이면 몰랐어요), 나온 글자 열에 `repeats`가 없다
- `the round counter counts round cards only`
  - 첫 카드를 몰랐어요로 하면 `round`가 `{ no: 1, seen: 1, known: 0, missed: 1 }`
  - 알았어요 세 번 뒤 나온 다시 카드를 몰랐어요로 해도 `round`는 그대로다
  - 그 글자의 `stats`는 `seen 2`, `missed 2`
- `a finished round is reported once and the new round counts from zero`
  - 다섯 번째마다 몰랐어요로 `playRound`를 돌린다
  - `finished.no === 1`, `finished.known + finished.missed === 104`
  - `round`가 `{ no: 2, seen: 0, known: 0, missed: 0 }`
  - 한 번 더 답하면 `finished === null`
- `with all 104 letters weak the next round has 208 cards, each pair more than EXTRA_GAP apart`
  - `newState`에 남은 순서는 비우고, 104자 모두 `weak: true, weakRound: 1`인 `stats`를 넣은 상태를 만든다
  - 그 상태에서 몰랐어요를 누른다
  - `roundCards(s, 2).length === 208`
  - 모든 글자의 두 장 간격이 `> EXTRA_GAP`
  - `cards(s)`에 `repeats`가 없다
- `answer leaves the given state unchanged`: 답하기 전과 뒤의 `JSON.stringify(state)`가 같다
- `a saved state comes back the same, other shapes come back null`
  - 30번 답한 상태를 JSON으로 왕복하면 `restoreState`가 같은 값을 준다
  - 다음은 모두 `null`이다: `null`, `{}`, `"x"`, `version: 2`, `current.char: "あ"`, 남은 순서의 `kind: "bonus"`, `stats`의 `weak: "yes"`, `round.no: 0`
- `weakChars lists weak letters, most recently missed first`: `a`, `b`를 차례로 몰랐어요로 하면 `["b", "a"]`(글자)
- [ ] **Step 2: 실패 확인** — Run: `node --test tests/deck.test.js` / Expected: FAIL(`js/deck.js`를 못 찾음)
- [ ] **Step 3: `js/deck.js` 만들기**(위 규칙. 새 상태는 `structuredClone`으로 만든다)
- [ ] **Step 4: 통과 확인** — Run: `node --test tests/deck.test.js` / Expected: 모두 PASS. 시드 때문에 '세 장 뒤' 시험이 같은 글자 밀어내기에 걸리면 시드를 바꾸고 Ruling으로 남긴다
- [ ] **Step 5: 시험이 실제로 잡는지 확인.** 다음 세 가지를 하나씩 바꿔 돌리고, 각각 맞는 시험이 FAIL하는지 본 뒤 되돌린다.
  - 다시 카드 자리를 `AGAIN_AFTER - 1`로
  - 알았어요에서 `card.round > weakRound` 조건을 뺌
  - 바퀴 경계에서 첫 카드 바꾸기를 뺌
- [ ] **Step 6:** `FILES`에 `"./js/deck.js",` 넣기 → Run: `npm test 2>&1 | grep -E "^# (pass|fail)"` / Expected: `# fail 0`
- [ ] **Step 7: 커밋** — `feat: 나오는 순서(바퀴·덤·다시 카드, 약한 글자)`

---

### Task 4: 소리 `js/speech.js`

**Files:** Create `js/speech.js`, `tests/speech.test.js` · Modify `sw.js`(`FILES`에 `"./js/speech.js"`)

**Interfaces:**
- Produces: `export const NO_SOUND = "이 폰에서는 소리를 낼 수 없어요"`, `export const NO_JA_VOICE = "일본어 음성이 없어 소리가 어색할 수 있어요"`, `export function createSpeaker(win) → { speak(text) → string }`. 돌려주는 글은 화면에 띄울 안내이고, 문제없으면 `""`다.
- 규칙
  - `win.speechSynthesis`가 없거나 `win.SpeechSynthesisUtterance`가 함수가 아니면 늘 `NO_SOUND`를 준다.
  - 만들 때 `getVoices()`로 음성 목록을 읽고, `onvoiceschanged`가 오면 다시 읽는다.
  - `speak`
    - 목록을 다시 읽는다.
    - `cancel()`을 부른 뒤 `new SpeechSynthesisUtterance(text)`를 만들고 `lang = "ja-JP"`, `rate = 0.8`로 둔다.
    - 일본어 음성(`/^ja([-_]|$)/i`)이 있으면 `voice`로 쓰고, 없으면 `voice`를 건드리지 않는다.
    - `speechSynthesis.speak(u)`를 부른다.
    - 목록이 있는데 일본어 음성이 없으면 `NO_JA_VOICE`를 준다.
  - 도중에 예외가 나면 `NO_SOUND`를 준다.

- [ ] **Step 1: 실패하는 시험 `tests/speech.test.js` 쓰기.** 가짜 창: `getVoices`·`cancel`·`speak`·`onvoiceschanged`를 가진 `speechSynthesis`와, `text`를 받는 `SpeechSynthesisUtterance` 클래스. 부른 순서를 기록한다.
  - `speaks the text in Japanese at rate 0.8 after stopping the previous sound`
    - 부른 순서가 `["cancel", "speak"]`
    - `[u.text, u.lang, u.rate]`가 `["キャ", "ja-JP", 0.8]`
    - 돌려준 글이 `""`
  - `uses a Japanese voice when the phone has one`: 목록 `[en-US, ja-JP]`이면 `u.voice`가 ja-JP 음성
  - `warns when the phone lists voices but none is Japanese`: 목록 `[en-US]`이면 `NO_JA_VOICE`를 주고, 그래도 `speak`를 불렀다
  - `picks up a Japanese voice that arrives later`
    - 목록 `[]`일 때는 `""`를 주고 `u.voice === undefined`
    - 목록을 `[{ lang: "ja_JP" }]`로 바꾸고 `onvoiceschanged?.()`를 부르면, 다음 `u.voice`가 그 음성
  - `says sound is not possible when the browser has no speech`: `createSpeaker({})`와 `SpeechSynthesisUtterance`만 없는 창 모두 `NO_SOUND`
  - `says sound is not possible instead of throwing when speaking fails`: `speak`가 예외를 던지면 `NO_SOUND`
- [ ] **Step 2: 실패 확인** — Run: `node --test tests/speech.test.js` / Expected: FAIL(`js/speech.js`를 못 찾음)
- [ ] **Step 3: `js/speech.js` 만들기**(연습 화면의 `voices`·`speak`를 위 규칙대로 옮김)
- [ ] **Step 4:** `FILES`에 `"./js/speech.js",` 넣기 → Run: `npm test 2>&1 | grep -E "^# (pass|fail)"` / Expected: `# fail 0`
- [ ] **Step 5: 커밋** — `feat: 소리 듣기(폰 음성, 일본어)`

---

### Task 5: 화면과 화면 검사

**Files:** Modify `index.html`, `style.css`, `js/main.js` · Create `e2e/smoke.cjs`

**Interfaces:**
- Consumes: `KANA`·`kanaOf`(Task 2), `newState`·`answer`·`restoreState`·`weakChars`(Task 3), `createSpeaker`(Task 4), `openStorage`·`loadJson`·`saveJson`·`clearMine`(`js/storage.js`)
- Produces(`e2e/smoke.cjs`가 쓰는 id)
  - 숫자와 안내: `#round`, `#score`, `#finished`, `#warning`
  - 카드: `#card`, `#kana`(`lang="ja"`, 두 글자면 class `two`), `#answer`, `#ko`, `#ro`
  - 버튼과 안내: `#reveal`, `#back`, `#speak`, `#speak-note`, `#no`, `#yes`
  - 약한 글자: `#weak`, `#weak-count`, `#weak-chips`
  - 기록 지우기: `#clear-records`, `#clear-sheet`, `#clear-cancel`, `#clear-confirm`

**화면 동작**
- **`index.html` head**
  - 제목은 `가타카나`, `apple-mobile-web-app-title`도 `가타카나`
  - `theme-color`는 `#c4331f`(`media="(prefers-color-scheme: light)"`)와 `#3a110b`(dark) 두 줄
  - 상태 줄은 `black-translucent`
  - `app-name.js`는 지금처럼 모듈보다 먼저 부른다
- **열 때**
  - `openStorage(window)` 다음 `loadJson(storage, "v1", null)`로 읽는다.
  - 값이 `null`이면 `newState(Math.random)`을 만들고 바로 저장한다.
  - 값이 있는데 `restoreState`가 `null`을 주면 다음 셋을 하고 새로 시작한다.
    - 그 값을 `saveJson(storage, "corrupt:v1", 값)`으로 보관한다.
    - 경고 `저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요.`를 띄운다.
    - 새 상태를 저장한다.
  - `openStorage`·`loadJson`이 준 경고도 같은 `#warning` 줄에 띄운다.
- **앞면**
  - `#kana`에 글자를 넣는다. 두 글자면 class `two`.
  - `#ko`·`#ro`는 빈 글자이고 `#answer`·`#back`은 숨긴다. `#reveal`만 보인다.
  - 다시 열면 늘 앞면부터 보여 준다.
- **정답 보기**: `#reveal`, `#card` 누르기, 스페이스·엔터 중 아무것으로나 정답을 본다.
  - `#ko`·`#ro`를 채우고 `#answer`·`#back`을 보인다. `#reveal`은 숨긴다.
  - 포커스가 버튼에 있으면 스페이스·엔터는 그 버튼에 맡긴다.
- **소리 듣기**: `#speak`를 누르면 `speaker.speak(current.char)`가 준 글을 `#speak-note`에 띄운다. 글이 비었으면 그 줄을 숨긴다.
- **알았어요·몰랐어요**: `#yes`·`#no`나 →·←로 답한다. 뒷면일 때만 된다.
  - `state = answer(state, knew, Math.random)`로 바꾸고 바로 저장한다.
  - 저장이 실패하면 경고 `기록을 저장하지 못했어요.`를 띄운다.
  - 다음 카드는 앞면으로 보이고, 소리 안내는 지운다.
- **수**: `#round`는 `이번 바퀴 ${round.seen} / 104`, `#score`는 `알았어요 ${round.known} · 몰랐어요 ${round.missed}`.
- **`#finished`**: `state.finished`가 있으면 `한 바퀴 다 봤어요 · 알았어요 X · 몰랐어요 Y`를 보이고, 없으면 숨긴다.
- **`#weak`**: 약한 글자가 없으면 숨긴다. 있으면 다음처럼 그린다.
  - `#weak-count`는 `약한 글자 N`
  - `#weak-chips`에는 `weakChars` 앞 24개를 글자 칩(`lang="ja"`)으로 넣고, 뒤에 `+n` 칩을 둔다
  - 칩이 두 줄(서로 다른 `offsetTop`이 2개)을 넘으면 뒤에서부터 한 개씩 빼고 `+n`을 늘린다
- **기록 지우기**
  - `#clear-records`를 누르면 `#clear-sheet.showModal()`로 시트를 연다.
  - 그만두기는 닫기만 한다.
  - 지우기를 누르면 `clearMine(storage)`로 이 앱 기록을 지우고, `newState`를 만들어 저장하고, 다시 그린 뒤 닫는다.
- 서비스 워커 등록 코드는 앱 틀 그대로 둔다.
- **모양**: 연습 화면 CSS를 Global Constraints의 색과 `@media` 방식으로 옮긴다.
  - 글꼴: 한글은 `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif`, 가나는 `"Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", sans-serif`
  - 카드 글자 크기: `.kana`는 `clamp(118px, 40vw, 200px)`, `.kana.two`는 `clamp(84px, 26vw, 136px)`, `white-space: nowrap`
  - 소리 버튼 그림: 연습 화면의 SVG 스피커

**`e2e/smoke.cjs`**
- 띄우기: `pages-server.cjs`의 `makeSite(appName())`와 `serve`로 띄우고 `${base}katakana/`를 연다.
- 실패로 보는 것: 모든 시나리오에서 `pageerror`나 콘솔 오류가 있으면 실패다.
- 출력: 시나리오마다 `PASS <이름>`, 끝에 `ALL PASS`를 찍는다. 실패하면 `FAIL …`를 찍고 종료 코드 1.
- 스크린샷: `process.env.SHOTS_DIR ?? "e2e/shots"`에 찍는다.
- 정해 둔 상태: Node에서 `import()`한 `js/deck.js`로 상태를 만들어 `katakana:v1`에 넣고 새로고침한다.

시나리오(기본은 `devices["iPhone 13"]`):
1. **앞면엔 글자만**
   - `#answer`·`#back` 숨김, `#ko`·`#ro`는 `""`, `#reveal` 보임
   - `#kana` 글자가 `KANA`에 있음
   - 스크린샷 `front.png`
2. **정답 보기**
   - `#reveal`을 누르면 `#ko`·`#ro`가 `kanaOf(글자)`와 같다. 스크린샷 `back.png`
   - 다음 카드에서는 `#card`를 눌러도 같다
3. **소리**
   - `addInitScript`로 가짜 `speechSynthesis`를 심는다. 부른 `[text, lang]`을 `window.__spoken`에 기록한다.
   - 정답 보기 전에는 `__spoken`이 `[]`다.
   - `#speak`를 누르면 `[[지금 글자, "ja-JP"]]`이 된다.
   - `speechSynthesis`를 `undefined`로 덮은 문맥에서는 `#speak-note`가 `이 폰에서는 소리를 낼 수 없어요`다.
4. **알았어요·몰랐어요**
   - 알았어요를 누르면 `#round`가 `이번 바퀴 1 / 104`이고, 다음 글자는 앞 글자와 다르다.
   - 몰랐어요를 누르면 `#score`에 `몰랐어요 1`이 나오고, `#weak-count`가 `약한 글자 1`, 칩이 그 글자다.
   - 알았어요 세 번 뒤 `#kana`가 그 글자다.
5. **새로고침해도 이어짐**: 정답을 본 채로 새로고침한다. 그래도 같은 `#kana`가 앞면으로 나오고(`#answer` 숨김), 같은 `#round`·`#score`·약한 글자가 나온다.
6. **기록 지우기**
   - 미리 `neighbor:x`를 넣어 둔다.
   - 그만두기를 누르면 그대로다.
   - 지우기를 누르면 `#round`가 `이번 바퀴 0 / 104`이고 `#weak`이 숨는다. `neighbor:x`는 그대로 남는다.
7. **두 글자·좁은 폭**(360×740, `deviceScaleFactor: 2`)
   - 지금 카드가 `ピョ`인 상태를 심는다.
   - `#kana` 상자가 `#card` 상자 안에 있고, 문서 가로 넘침(`scrollWidth > innerWidth`)이 없다.
   - 정답을 본 뒤 스크린샷 `two-360.png`
8. **약한 글자 많음**(360×740)
   - 104자 모두 약한 글자인 상태를 심는다.
   - `#weak-count`가 `약한 글자 104`다.
   - 칩 줄 수가 2 이하이고, 보인 글자 칩 수와 `+n`의 n을 더하면 104다.
   - 스크린샷 `weak-360.png`
9. **어두운 모드**(`colorScheme: "dark"`): `body` 배경이 `rgb(58, 17, 11)`이다. 스크린샷 `dark.png`
10. **버튼 크기**(iPhone 13, Pixel 7, 360×740): 보이는 버튼은 모두 높이 44 이상이고, `#reveal`·`#yes`·`#no`는 60 이상이다.
11. **키보드**(데스크톱 문맥)
    - 스페이스를 누르면 `#answer`가 보인다.
    - →를 누르면 `#round`가 `이번 바퀴 1 / 104`다.
    - 앞면에서 ←는 아무 일도 하지 않는다.
12. **한 바퀴 끝**
    - 103번 알았어요로 만든 상태를 심는다.
    - 정답 보기 → 알았어요를 누르면 `#finished`가 `한 바퀴 다 봤어요 · 알았어요 104 · 몰랐어요 0`이고 `#round`가 `이번 바퀴 0 / 104`다.
    - 한 번 더 답하면 `#finished`가 숨는다.
13. **깨진 기록**: `katakana:v1`에 `{"version":2}`를 넣은 경우와 `{broken`을 넣은 경우 모두 다음과 같다.
    - `#warning`이 보이고, 카드가 나오고, 오류가 없다.
    - `katakana:corrupt:v1`에 넣었던 원본이 있다.
    - 저장이 막힌 문맥도 확인한다. `addInitScript`로 `window.localStorage`를 꺼내면 예외가 나게 만든다.
    - 그러면 `#warning`이 `이 브라우저가 저장을 막고 있어요.`로 시작하고, 카드가 나오고, 정답 보기·알았어요가 된다.
14. **데이터 없이 다시 열기**
    - `waitActivated(page)`로 첫 설치를 기다린다.
    - `ctx.setOffline(true)` 뒤 새로고침하면 `#kana`가 비어 있지 않고 오류가 없다.
15. **새 버전 뒤에도 기록 그대로**
    - 두 장을 답하고 글자와 `#round`를 적어 둔다.
    - 올려 둔 사본에 `bumpCacheVersion(path.join(appDir, "sw.js"))`를 하고 `waitActivated(page, { update: true })`를 기다린다.
    - 새로고침하면 같은 글자가 나오고 `#round`가 `이번 바퀴 2 / 104`다.

- [ ] **Step 1: `e2e/smoke.cjs` 쓰기**(위 15개)
- [ ] **Step 2: 실패 확인** — Run: `node e2e/smoke.cjs` / Expected: `FAIL`(앱 틀 데모 화면이라 `#kana`가 없음)
- [ ] **Step 3: `index.html`·`style.css`·`js/main.js` 만들기**(위 화면 동작)
- [ ] **Step 4: 통과 확인** — Run: `SHOTS_DIR=<임시 폴더>/kana-shots node e2e/smoke.cjs` / Expected: `PASS` 15줄과 `ALL PASS`
- [ ] **Step 5: 스크린샷 다섯 장을 직접 본다.** 고칠 점이 있으면 한 번 고치고 Step 4를 다시 돌린다. 그다음 사용자에게 보여 준다.
- [ ] **Step 6: 앱 틀 검사** — Run: `npm test`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs` / Expected: `# fail 0`, `PASS 새 버전이 들어감`, `PASS 이웃 앱의 기록과 보관함이 그대로임`
- [ ] **Step 7: 커밋** — `feat: 카드 화면(정답 보기·소리·알았어요/몰랐어요·약한 글자·기록 지우기)`

---

### Task 6: 홈 화면 앱, 사용법, 올리기

**Files:** Modify `manifest.webmanifest`, `icons/icon.svg`, `icons/icon-180.png`, `icons/icon-192.png`, `icons/icon-512.png`, `README.md`

- [ ] **Step 1: `manifest.webmanifest`**
  - `name`·`short_name`은 `"가타카나"`
  - `description`은 `"가타카나 104자를 카드로 익히는 앱"`
  - `background_color`·`theme_color`는 `"#c4331f"`
  - 나머지는 그대로 둔다
- [ ] **Step 2: 아이콘**
  - `icons/icon.svg`는 `#c4331f` 바탕을 꽉 채우고, 흰 カ를 선(`path`, 둥근 끝)으로 그린다. 글꼴은 쓰지 않는다. 획은 가운데 80% 안에 둔다(maskable).
  - `node scripts/make-icons.cjs`를 돌리고 `icons/icon-512.png`를 직접 본다.
- [ ] **Step 3: `README.md`를 이 앱의 사용법으로 쓴다**(여행 앱 README처럼, 일본어를 몰라도 읽히게)
  - 무엇을 하는 앱인지, 주소
  - 쓰는 법: 정답 보기, 소리 듣기, 알았어요·몰랐어요, 약한 글자, 한 바퀴
  - 홈 화면에 추가하기: 아이폰은 Safari 공유 → 홈 화면에 추가, 안드로이드는 Chrome ⋮ → 홈 화면에 추가 또는 앱 설치
  - 기록이 지워지지 않게: 아이폰은 오래 열지 않은 사이트의 저장 내용을 지울 수 있으니 홈 화면에 추가해서 쓴다
  - 소리가 안 날 때: 볼륨과 무음 모드를 확인한다. 폰에 따라 데이터가 없으면 소리가 안 날 수 있고, 일본어 음성이 없으면 어색하다
  - 고쳐서 다시 올릴 때 `CACHE_VERSION` 올리기
  - 개발 명령(검사 네 개)
- [ ] **Step 4: 검사 네 개**
  - Run: `npm test`, `SHOTS_DIR=… node e2e/smoke.cjs`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs`
  - Expected: `# fail 0`, `ALL PASS`, `PASS 새 버전이 들어감`, `PASS 이웃 앱의 기록과 보관함이 그대로임`
- [ ] **Step 5: 커밋하고 작업 브랜치에 올리기**
  - 커밋 `feat: 홈 화면 앱(이름·아이콘·색), 사용법`
  - `git -c push.negotiate=true push -u origin ccr-f887c32d-ozyxm9`
- [ ] **Step 6: `main` 반영**(사용자 허락을 받은 경우에만)
  - `git fetch --depth=50 origin main && git merge-base --is-ancestor origin/main HEAD && git -c push.negotiate=true push origin HEAD:main`
  - `merge-base`가 실패하면 멈추고 사용자에게 알린다.
- [ ] **Step 7: 배포 확인**
  - `gh api "repos/qjatlr1406-create/katakana/actions/runs?per_page=3"`에서 새 커밋의 `pages build and deployment`가 `completed success`인지 본다. Pages API는 이 세션에서 막혀 있다.
  - 그다음 사용자에게 안내한다: 주소, 홈 화면에 추가, 비행기 모드로 열어 보기, 소리 듣기로 진짜 소리 확인, 닫았다 열어도 기록이 이어지는지.
