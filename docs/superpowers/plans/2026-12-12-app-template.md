# 앱 틀(app-template) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 새 폰 웹 앱을 시작할 비공개 GitHub 템플릿 저장소 `app-template`를 만든다. 앱끼리 서로 건드리지 않게 하는 규칙 R1~R7이 문서·부품·검사로 처음부터 들어 있게 한다.

**Architecture:**
- **앱 이름**: `app-name.js` 한 파일(`globalThis.APP_NAME`)에만 적는다. 화면(`<script>`), 서비스 워커(`importScripts`), 테스트(`import`)가 모두 이 파일을 읽는다.
- **저장**: `js/storage.js`가 키 앞에 `<앱 이름>:`을 반드시 붙이고, 지울 때는 자기 키만 지운다.
- **캐시**: `sw.js`는 `<앱 이름>-v<숫자>` 이름의 캐시만 만들고, 그런 캐시만 지운다.
- **검사**
  - 코드 검사는 `node --test`로 한다. 서비스 워커의 정리 단계는 Node `vm`에서 돌려 본다.
  - 브라우저 검사 두 개(새 버전 반영, 이웃 보존)는 화면 글자에 기대지 않는다. 그래서 이 틀로 만든 어느 앱에서나 고치지 않고 그대로 돈다.

**Tech Stack:** HTML, CSS, 바닐라 JS(ES 모듈 + 고전 스크립트 하나), localStorage, Service Worker, Node 22 `node --test`, Playwright(사전 설치본, `require('playwright')`), `gh api`.

**Spec:** `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`
- 지금은 `/tmp/claude-0/s/220067292216/scratchpad/app-template/docs/superpowers/specs/2026-12-12-app-neighbors-design.md`에 있고, Task 1에서 저장소에 커밋한다.
- 부품 모양은 여행 앱 `/home/user/travel`의 `js/storage.js`, `sw.js`, `e2e/sw-update.cjs`, `scripts/make-icons.cjs`, `index.html`, `manifest.webmanifest`를 따른다.

## Global Constraints
- **저장소**: `qjatlr1406-create/app-template`, 비공개, GitHub 템플릿. 작업 폴더는 `/home/user/app-template`, 브랜치는 `main`.
- **R1** 앱 하나 = 저장소 하나 = 주소 폴더 하나(`/<앱 이름>/`). 다른 앱 폴더 안이나 맨 위 주소에 두지 않는다. 맨 위 주소에는 서비스 워커를 두지 않는다.
- **R2** 앱 이름 = 저장소 이름이다.
  - 영어 소문자·숫자·하이픈만 쓴다(`/^[a-z0-9-]+$/`).
  - 한 번 정하면 바꾸지 않는다.
  - `travel-app`은 쓰지 않는다.
- **R3** 저장 키는 모두 `<앱 이름>:`로 시작한다. localStorage·sessionStorage·IndexedDB를 쓰는 코드는 `js/storage.js`에만 둔다.
- **R4** 지울 때는 자기 키만 지운다. `localStorage.clear()`와 `sessionStorage.clear()`는 쓰지 않는다.
- **R5** 캐시 이름은 `<앱 이름>-v<숫자>`다. 옛 캐시는 `/^<앱 이름>-v\d+$/`인 것만 지운다.
- **R6** 서비스 워커는 `./sw.js`로, 범위 옵션 없이 등록한다.
- **R7** 이웃 검사: 다음 것들이 첫 설치, 새 버전, 기록 지우기 뒤에도 남아 있어야 한다.
  - 키: `neighbor:x`, 그리고 이름이 비슷한 이웃의 키 `<앱 이름>-x:k`
  - 캐시: `neighbor-v1`, 그리고 이름이 비슷한 이웃의 캐시 `<앱 이름>-x-v1`
- 빌드 도구는 쓰지 않는다. 화면 글자와 문서는 한국어로 쓴다.
- `main`으로 push하는 건 사용자 허락을 받은 뒤에만 한다(실행 전에 받음).

## Review Focus
1. **내 키와 이웃 키가 섞여 있을 때**, 지우는 동안 저장소 순번이 당겨져도 `clearMine`이 내 키를 하나도 빠뜨리지 않는다. → Task 2의 "clearMine removes every own key even when the storage re-indexes"
2. **`APP_NAME`이 없을 때**(app-name.js를 안 불렀을 때) 두 앱이 같은 `undefined:` 키를 쓰는 일이 없어야 한다. 대신 바로 오류를 낸다. → Task 2의 "keyFor throws when APP_NAME is missing or malformed"
3. **이름이 비슷한 이웃**(`<앱 이름>-x`)의 캐시와 키가 남는다. → Task 3의 vm 검사, Task 4의 `e2e/neighbors.cjs`
4. **저장이 막힌 브라우저**(메모리로 대신 저장하는 경우)에서도 `clearMine`이 동작한다. → Task 2의 "clearMine works on the memory fallback"
5. **새 앱이 버전을 올린 뒤**(`v1`이 아닐 때)에도 브라우저 검사가 그대로 돈다. → Task 4의 `bumpCacheVersion`(지금 숫자 + 1)과 Step 4

---

### Task 1: 저장소 만들기와 앱 이름 한 곳

**Files:**
- Create: `package.json`, `.gitignore`, `app-name.js`, `tests/name.test.js`
- Create(scratchpad에서 복사): `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`, `docs/superpowers/plans/2026-12-12-app-template.md`

**Interfaces:**
- Produces:
  - `app-name.js`: 주석 한 줄과 `globalThis.APP_NAME = "app-template";` 한 줄. 고전 스크립트로도, ES 모듈로도 읽을 수 있어야 한다.
  - `package.json`: `{"name": "app-template", "private": true, "type": "module", "scripts": {"test": "node --test"}}`

- [ ] **Step 1: 비공개 템플릿 저장소 만들기**

Run: `gh api user/repos -f name=app-template -F private=true -F is_template=true -f description="새 폰 웹 앱을 시작하는 틀"`
Expected: `"full_name": "qjatlr1406-create/app-template"`, `"private": true`.
거절되면 `-F is_template=true`와 description을 빼고 다시 부른다. 템플릿 표시는 Task 5에서 처리한다.

- [ ] **Step 2: 세션에 연결하고 받기**

1. `mcp__claude-code-remote__add_repo`(owner `qjatlr1406-create`, repo `app-template`, access `push`)를 부른다.
2. 결과에 나온 clone 명령으로 `/home/user/app-template`에 받는다.
3. `mcp__claude-code-remote__register_repo_root`(directory `/home/user/app-template`)를 부른다.
4. `git -C /home/user/app-template symbolic-ref HEAD refs/heads/main`으로 브랜치를 `main`에 맞춘다.

- [ ] **Step 3: 실패하는 테스트 쓰기 `tests/name.test.js`**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../app-name.js";

test("APP_NAME uses only lowercase letters, digits and hyphens (R2)", () => {
  assert.match(globalThis.APP_NAME, /^[a-z0-9-]+$/);
});
test("APP_NAME is not travel-app, the travel app's storage prefix (R2)", () => {
  assert.notEqual(globalThis.APP_NAME, "travel-app");
});
test("package.json name matches APP_NAME", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.name, globalThis.APP_NAME);
});
```

- [ ] **Step 4: 실패 확인**

Run: `cd /home/user/app-template && node --test tests/name.test.js`
Expected: FAIL `Cannot find module …/app-name.js`

- [ ] **Step 5: `app-name.js`, `package.json`, `.gitignore` 만들기**

- `.gitignore`는 `e2e/shots/`와 `node_modules/` 두 줄이다.
- `app-name.js`의 주석: `// 이 앱의 이름. 저장소 이름과 같고, 한 번 정하면 바꾸지 않는다(CLAUDE.md 규칙 R2). 화면·서비스 워커·테스트가 모두 이 파일을 읽는다.`

- [ ] **Step 6: 통과 확인**

Run: `npm test`
Expected: PASS 3개.

- [ ] **Step 7: 커밋**

설계와 이 계획을 scratchpad에서 `docs/superpowers/specs/`와 `docs/superpowers/plans/`로 복사한다. 그 뒤 실행:
```bash
git add -A && git commit -m "chore: 앱 틀 시작(앱 이름 한 곳, 설계·계획)"
```

---

### Task 2: 저장 부품 `js/storage.js`

**Files:**
- Create: `js/storage.js`, `tests/storage.test.js`

**Interfaces:**
- Consumes: `globalThis.APP_NAME` (Task 1)
- Produces(ES 모듈 `js/storage.js`):
  - `appName(): string`
    - `globalThis.APP_NAME`을 돌려준다.
    - 값이 `/^[a-z0-9-]+$/`에 맞지 않으면(없을 때 포함) 다음 오류를 던진다: `Error("APP_NAME이 없어요. index.html에서 app-name.js를 먼저 불러야 해요.")`
  - `keyFor(name: string): string`: `` `${appName()}:${name}` ``
  - `loadJson(storage, name: string, fallback): { value, warning: string | null }`
    - 저장된 게 없으면 `{ value: fallback, warning: null }`
    - `getItem`이 오류를 던지면 `fallback`과 `READ_FAIL`
    - JSON이 깨졌으면 원본을 `keyFor("corrupt:" + name)`에 보관(실패해도 무시)하고 `fallback`과 `CORRUPT`
  - `saveJson(storage, name: string, value): boolean`: 실패하면 `false`
  - `clearMine(storage): number`
    - `keyFor("")`, 곧 `<앱 이름>:`로 시작하는 키만 지우고, 지운 개수를 돌려준다.
    - `storage.clear()`는 부르지 않는다.
  - `openStorage(win): { storage, warning: string | null }`
    - 여행 앱의 `openStorage`와 같다.
    - 메모리 대체 저장소는 `getItem`, `setItem`, `removeItem`, `key(i)`, `length`를 갖춘다.
  - 경고 문구(정확히 이대로):
    - `READ_FAIL` = "브라우저 저장소를 쓸 수 없어요. 기록이 저장되지 않을 수 있어요."
    - `CORRUPT` = "저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요."
    - `BLOCKED` = "이 브라우저가 저장을 막고 있어요. 지금 기록은 앱을 닫으면 사라져요."

- [ ] **Step 1: 실패하는 테스트 쓰기 `tests/storage.test.js`**

가짜 저장소는 진짜 `Storage`처럼 순번 `key(i)`를 쓰고, 지우면 순번이 당겨진다. `clear()`는 부르면 바로 실패한다:
```js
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
```

`beforeEach`에서 `globalThis.APP_NAME = "demo-app"`을 넣고, `afterEach`에서 원래 값으로 돌린다. 테스트:
- `keyFor prefixes the app name`: `keyFor("state") === "demo-app:state"`
- `keyFor throws when APP_NAME is missing or malformed`
  - `delete globalThis.APP_NAME`인 상태와 `"Bad Name"`인 상태 각각에서 `assert.throws(() => keyFor("x"), /APP_NAME/)`
- `loadJson returns the fallback and no warning when nothing is saved`: `loadJson(fakeStorage(), "state", { n: 0 })` deepEqual `{ value: { n: 0 }, warning: null }`
- `saveJson then loadJson round-trips under the prefixed key`
  - `saveJson(s, "state", { n: 3 }) === true`
  - `s.map.get("demo-app:state") === '{"n":3}'`
  - `loadJson`이 `{ n: 3 }`을 돌려준다
- `loadJson keeps corrupt data aside and warns`
  - `{"demo-app:state": "{broken"}` → value는 fallback, warning은 `CORRUPT` 문구
  - `map.get("demo-app:corrupt:state") === "{broken"`
- `loadJson survives a storage whose getItem throws`: warning이 `READ_FAIL` 문구
- `saveJson returns false when storage refuses`: `setItem`이 오류를 던지면 `false`
- `clearMine removes every own key even when the storage re-indexes`
  - 처음 상태(이 순서대로): `demo-app:a`, `neighbor:x`, `demo-app:b`, `demo-app-x:k`, `demo-app:c`, `travel-app:v1`, `demo-app:corrupt:a`
  - 돌려주는 값이 `4`
  - 남은 키가 정확히 `["neighbor:x", "demo-app-x:k", "travel-app:v1"]`
- `openStorage uses the browser's localStorage when it is available`
- `openStorage falls back to memory with a warning when the browser blocks storage`
  - `localStorage`를 꺼내면 오류를 던지는 `win`을 준다
  - warning이 `BLOCKED` 문구
  - 그 저장소로 `saveJson`과 `loadJson`이 왕복된다
- `clearMine works on the memory fallback`
  - 막힌 `win`의 메모리 저장소에 `saveJson`으로 두 키를 넣고, `setItem("neighbor:x", "1")`을 한다
  - `clearMine`이 `2`를 돌려주고, `getItem("neighbor:x") === "1"`

- [ ] **Step 2: 실패 확인**

Run: `npm test`
Expected: FAIL `Cannot find module …/js/storage.js`

- [ ] **Step 3: `js/storage.js` 구현(Interfaces대로)**

`clearMine`은 먼저 `0..length-1`을 `key(i)`로 돌며 지울 키를 모두 모은다. 그다음에 하나씩 `removeItem`한다.

- [ ] **Step 4: 통과 확인**

Run: `npm test`
Expected: PASS(name 3 + storage 11)

- [ ] **Step 5: 커밋**

```bash
git add js/storage.js tests/storage.test.js && git commit -m "feat: 저장 부품(앱 이름 앞머리, 자기 키만 지우기)"
```

---

### Task 3: 화면 뼈대, 서비스 워커, 홈 화면 설정, 규칙 코드 검사

**Files:**
- Create: `index.html`, `style.css`, `js/main.js`, `sw.js`, `manifest.webmanifest`
- Create: `icons/icon.svg`, `icons/icon-180.png`, `icons/icon-192.png`, `icons/icon-512.png`, `scripts/make-icons.cjs`
- Create: `tests/rules.test.js`

**Interfaces:**
- Consumes: `app-name.js`, 그리고 Task 2의 `openStorage`, `loadJson`, `saveJson`, `clearMine`
- Produces:
  - `sw.js`
    - 첫 줄은 `importScripts("./app-name.js");`
    - `const CACHE_VERSION = "v1";`
    - `const CACHE = \`${self.APP_NAME}-${CACHE_VERSION}\`;`
    - `const FILES = [ … ];`: 앱 파일을 모두 `"./…"` 모양으로 적는다. Task 4가 이 모양을 읽는다. 목록: `"./"`, `"./index.html"`, `"./style.css"`, `"./manifest.webmanifest"`, `"./app-name.js"`, `"./js/main.js"`, `"./js/storage.js"`, 아이콘 PNG 셋
  - `index.html`
    - `</head>`가 있다(Task 4가 그 앞에 표시를 넣는다)
    - `<script src="./app-name.js"></script>`를 `<script type="module" src="./js/main.js"></script>`보다 먼저 둔다
  - `js/main.js`(데모, 새 앱에서 갈아 끼움)
    - 시작할 때 `loadJson(storage, "demo", { count: 0 })`로 숫자를 읽는다
    - `#tap` 버튼: 글자는 "눌러 보기 (N)". 누르면 N을 1 올리고 `saveJson(storage, "demo", { count })`
    - `#clear-records` "기록 지우기" 버튼: `<dialog id="clear-sheet">`를 연다. 그 안의 `#clear-confirm` "지우기"는 `clearMine(storage)`를 부르고 N을 0으로 되돌린다. `#clear-cancel` "그만두기"는 닫는다
    - `#warning` 줄: `openStorage`나 `loadJson`이 경고를 주면 보여 준다
    - `navigator.serviceWorker.register("./sw.js")`: 실패는 조용히 무시한다

- [ ] **Step 1: 실패하는 테스트 쓰기 `tests/rules.test.js`**

**서비스 워커 정리 단계를 Node에서 돌려 보는 도구.** 테스트 파일 안에 둔다:
```js
import vm from "node:vm";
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
```

**검사 식:**
```js
const STORAGE_CLEAR = /\b\w*[sS]torage\s*(?:\.\s*clear|\[\s*["']clear["']\s*\])\s*\(/;
const BROWSER_STORAGE = /\b(?:localStorage|sessionStorage|indexedDB)\b/;
```

**앱 코드 파일**은 `app-name.js`, `sw.js`, 그리고 `js/` 아래의 모든 `.js`다(`readdirSync(…, { recursive: true })`).

테스트(이름은 `globalThis.APP_NAME`으로 만든다. 그래야 새 앱에서도 고치지 않고 통한다):
- `the storage-clear check catches clear() on storages but not on maps`
  - 다음은 걸린다: `localStorage.clear()`, `sessionStorage["clear"]()`, `storage.clear()`
  - 다음은 안 걸린다: `pins.clear()`
- `app code never clears a whole storage (R4)`: 앱 코드 파일 어디에도 `STORAGE_CLEAR`가 없다.
- `only js/storage.js touches browser storage (R3)`: `BROWSER_STORAGE`는 `js/storage.js`에만 나온다.
- `sw.js deletes only its own older <APP_NAME>-v<number> caches (R5)`
  - `A = globalThis.APP_NAME`으로 `runActivate(ROOT, (cache) => [\`${A}-v0\`, cache, \`${A}-x-v1\`, "neighbor-v1", \`${A}-v1x\`])`를 돌린다
  - `cache === \`${A}-${CACHE_VERSION 값}\``
  - `deleted`가 deepEqual `[\`${A}-v0\`]`
- `CACHE_VERSION looks like v<number> (R5)`: sw.js 안의 `CACHE_VERSION = "…"` 값이 `/^v\d+$/`에 맞는다.
- `the service worker is registered as ./sw.js with no scope option (R6)`
  - `js/` 아래의 `/serviceWorker\.register\(([^)]*)\)/g` 결과가 하나 이상이다
  - 결과마다 잡힌 인자가 정확히 `"./sw.js"`다
- `the manifest keeps start_url and scope inside the app folder (R1)`: `manifest.webmanifest`의 `start_url`과 `scope`가 모두 `"./"`다.

- [ ] **Step 2: 실패 확인**

Run: `npm test`
Expected: FAIL(`sw.js`, `manifest.webmanifest`가 없음)

- [ ] **Step 3: `sw.js` 만들기**

여행 앱 `sw.js`를 그대로 따른다.
- **install**: `cache: "reload"`로 받아 `addAll`, 그다음 `skipWaiting`
- **fetch**: 같은 출처의 GET만 처리한다. 캐시에서 `ignoreSearch`로 찾고, 화면 요청이 캐시에 없으면 `./index.html`을 돌려준다.
- **activate만 다르다**: `const MINE = new RegExp(\`^${self.APP_NAME}-v\\d+$\`);`로 `MINE.test(k) && k !== CACHE`인 키만 지우고, 그다음 `clients.claim()`
  - 주석: `// 규칙 R5: 이름이 정확히 <앱 이름>-v<숫자>인 것만 지운다. 같은 주소의 다른 앱 보관함은 건드리지 않는다.`

- [ ] **Step 4: 화면과 홈 화면 설정 만들기**
- **`index.html`**: 여행 앱 `index.html`의 head를 따른다. 제목과 `apple-mobile-web-app-title`은 "새 앱", `theme-color`는 `#f4f4f2`, 스크립트 순서는 Interfaces대로.
- **`manifest.webmanifest`**: 여행 앱 manifest의 필드를 따른다(maskable 아이콘 줄 포함). 이름·짧은 이름은 "새 앱", description은 "새 폰 웹 앱", `start_url`과 `scope`는 `"./"`, 색은 `#f4f4f2`.
- **`style.css`**: 시스템 글꼴 16px, 버튼 높이 44px 이상, `dialog` 시트.
- **`js/main.js`**: Interfaces의 데모.

- [ ] **Step 5: 아이콘**
1. `icons/icon.svg`를 만든다: 512×512를 `#3d5a80`으로 꽉 채운다. 모서리는 둥글리지 않는다(폰이 알아서 둥글린다). 가운데에 흰 둥근 사각형 테두리를 둔다.
2. 여행 앱의 `scripts/make-icons.cjs`를 그대로 복사한다.
3. `node scripts/make-icons.cjs`를 돌려 PNG 세 개를 만든다.

- [ ] **Step 6: 통과 확인**

Run: `npm test`
Expected: PASS(name 3 + storage 11 + rules 7)

- [ ] **Step 7: 검사가 실제로 잡는지 확인**

1. `sw.js`의 지우기 조건을 잠깐 `k.startsWith(self.APP_NAME + "-")`로 바꾼다.
2. `npm test`를 돌린다. Expected: `sw.js deletes only its own older …` FAIL(`app-template-x-v1`, `app-template-v1x`가 지워짐).
3. 원래대로 되돌린다.

- [ ] **Step 8: 커밋**

```bash
git add -A && git commit -m "feat: 화면 뼈대·서비스 워커·홈 화면 설정·규칙 검사"
```

---

### Task 4: 브라우저 검사(새 버전 반영, 이웃 보존)

**Files:**
- Create: `e2e/pages-server.cjs`, `e2e/sw-update.cjs`, `e2e/neighbors.cjs`

**Interfaces:**
- Consumes:
  - `sw.js`의 `const FILES = [ … ];` 모양과 `CACHE_VERSION = "v<숫자>"`
  - `index.html`의 `</head>`
  - `app-name.js`
  - 페이지 안에서 `import()`로 부르는 `js/storage.js`의 `clearMine`
- Produces(`e2e/pages-server.cjs`, CommonJS). 여행 앱도 같은 이름·모양의 파일을 쓴다(`appName` 빼고).
  - `ROOT`: 저장소 루트
  - `appName(): string`: `app-name.js`에서 `/APP_NAME\s*=\s*"([a-z0-9-]+)"/`로 읽는다
  - `appFiles(): string[]`: `"sw.js"`에 FILES의 `"./…"` 경로를 더한다(`"./"`는 빼고). 여행 앱 `sw-update.cjs`의 `SW_FILES`와 같은 방식이다
  - `makeSite(appFolder: string): { dir, appDir }`
    - 임시 폴더를 만들고, 앱 파일을 `<dir>/<appFolder>/`에 복사한다
    - `<dir>/neighbor/index.html`을 만든다. 내용: `<!doctype html><meta charset="utf-8"><title>이웃</title><h1>이웃 앱</h1>`
  - `serve(dir): Promise<{ server, base }>`
    - 여행 앱 `serve()`와 같다: `Cache-Control: max-age=600`, `/x/`는 `/x/index.html`로, 없으면 404
    - `base`는 `http://localhost:<port>/`
    - 형식 표에 `".svg": "image/svg+xml"`을 더한다
  - `edit(file, from, to)`: 여행 앱의 것과 같다
  - `bumpCacheVersion(swFile): string`: 그 파일의 `CACHE_VERSION = "v<n>"`을 `"v<n+1>"`로 바꾸고 `"v<n+1>"`을 돌려준다
  - `waitActivated(page, { update = false } = {}): Promise<string[]>`
    - 페이지 안에서 `navigator.serviceWorker.ready`를 기다린다
    - `update`가 참이면 `reg.update()`를 부른다
    - `reg.installing || reg.waiting || reg.active`가 `"activated"`가 될 때까지 기다린다
    - `caches.keys()`를 돌려준다

- [ ] **Step 1: `e2e/pages-server.cjs`와 `e2e/sw-update.cjs` 쓰기**

`sw-update.cjs`는 여행 앱 `sw-update.cjs`와 같은 흐름이지만, 화면 글자 대신 `<meta name="sw-test">` 표시로 확인한다.
1. `makeSite(APP)`와 `serve`로 서버를 띄운다.
2. `${base}${APP}/`를 열고 `waitActivated`. `meta[name="sw-test"]`가 없는지 본다.
3. 새 버전을 올린다
   - `<appDir>/index.html`의 `</head>` → `<meta name="sw-test" content="2"></head>`
   - `v = bumpCacheVersion(<appDir>/sw.js)`
4. `waitActivated(page, { update: true })` 결과를 본다
   - `${APP}-${v}`가 있다
   - `/^${APP}-v\d+$/`인 이름은 그것 하나뿐이다
5. 새로고침한 뒤 `meta[name="sw-test"]`의 `content`가 `"2"`인지 본다.
6. 통과하면 `PASS 새 버전이 들어감`을 찍는다. 실패하면 `FAIL …`을 찍고 exit 1.

- [ ] **Step 2: `e2e/neighbors.cjs` 쓰기**

1. **이웃 데이터 심기**: `makeSite(APP)`와 `serve`로 띄운 뒤 `${base}neighbor/`를 연다.
   - localStorage: `neighbor:x="1"`, `${APP}-x:k="1"`, `${APP}:mine="1"`
   - 캐시 `neighbor-v1`, `${APP}-x-v1`, `${APP}-v0`에 항목을 하나씩 넣는다(`cache.put(new Request("/neighbor/x"), new Response("x"))`)
2. **첫 설치**: `${base}${APP}/`를 열고 `waitActivated`.
   - 캐시에 `neighbor-v1`, `${APP}-x-v1`, `${APP}-${지금 CACHE_VERSION}`이 있다. `${APP}-v0`은 없다
   - localStorage의 `${APP}:mine`, `neighbor:x`, `${APP}-x:k`가 모두 `"1"`이다
3. **새 버전**: `v = bumpCacheVersion(<appDir>/sw.js)`, 그다음 `waitActivated(page, { update: true })`.
   - `${APP}-${v}`가 있고, 그 전 버전 캐시는 없다
   - `neighbor-v1`과 `${APP}-x-v1`이 그대로 있다
4. **기록 지우기**: `page.evaluate(() => import(new URL("js/storage.js", location.href).href).then((m) => m.clearMine(localStorage)))`
   - 돌려주는 값이 1 이상이다
   - `${APP}:`로 시작하는 키가 하나도 없다
   - `neighbor:x`와 `${APP}-x:k`는 그대로 `"1"`이다
5. **이웃 화면**: `${base}neighbor/`를 다시 연다. h1이 "이웃 앱"이고, `navigator.serviceWorker.controller === null`이다.
6. 통과하면 `PASS 이웃 앱의 기록과 보관함이 그대로임`을 찍는다. 실패하면 무엇이 지워졌는지 `FAIL …`로 찍고 exit 1.

- [ ] **Step 3: 돌려서 통과 확인**

Run: `node e2e/sw-update.cjs && node e2e/neighbors.cjs`
Expected: `PASS 새 버전이 들어감`, `PASS 이웃 앱의 기록과 보관함이 그대로임`

- [ ] **Step 4: 검사가 실제로 잡는지, 버전이 바뀌어도 도는지 확인**

1. `sw.js`의 지우기 조건을 잠깐 `k.startsWith(self.APP_NAME + "-")`로 바꾼다.
2. `node e2e/neighbors.cjs`를 돌린다. Expected: FAIL(`app-template-x-v1`이 지워짐). 원래대로 되돌린다.
3. `sw.js`의 `CACHE_VERSION`을 잠깐 `"v7"`로 바꾸고 두 검사를 다시 돌린다. Expected: 둘 다 PASS. `"v1"`로 되돌린다.

- [ ] **Step 5: 커밋**

```bash
git add e2e && git commit -m "test: 새 버전 반영·이웃 보존 브라우저 검사"
```

---

### Task 5: 규칙 문서, 사용법, GitHub에 올리기

**Files:**
- Create: `CLAUDE.md`, `README.md`

- [ ] **Step 1: `CLAUDE.md`(한국어) 쓰기**

1. **이 저장소**: 새 앱은 GitHub의 'Use this template'으로 만든다.
2. **규칙 R1~R7**: Global Constraints의 문장을 그대로 쓴다.
3. **앱 이름표**:

   | 앱 | 주소 | 저장 키 앞머리 | 캐시 이름 |
   |---|---|---|---|
   | 여행 | `/travel/` | `travel-app:`(예전부터) | `travel-v<n>` |
   | 가타카나 | `/katakana/` | `katakana:` | `katakana-v<n>` |

4. **새 앱을 이 틀로 만들었을 때 Claude가 할 일**
   - (1) `app-name.js`의 `APP_NAME`과 `package.json` `name`을 저장소 이름으로 바꾼다.
   - (2) `manifest.webmanifest`의 이름·설명·색, `index.html`의 제목을 바꾼다. `icons/icon.svg`를 고친 뒤 `node scripts/make-icons.cjs`를 돌린다.
   - (3) `js/main.js`의 데모를 지우고 앱을 만든다. 저장은 `js/storage.js`의 `loadJson`, `saveJson`, `clearMine`으로만 한다. 기록 지우기 기능이 있으면 반드시 `clearMine`을 쓴다.
   - (4) 새 파일은 `sw.js` `FILES`에 넣는다. 고쳐 올릴 때마다 `CACHE_VERSION`을 `v<숫자>`로 올린다.
   - (5) `npm test`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs`가 통과해야 한다. 세 검사는 고치지 않고 그대로 쓴다.
   - (6) 이 표에 새 앱 줄을 더한다. 새 앱 저장소와 `app-template` 저장소 둘 다에 더한다. `app-template`이 세션에 없으면 `add_repo`로 연결한다.
   - (7) `README.md`를 그 앱의 사용법으로 바꾼다.
5. **올리기**: 사용자가 Settings → Pages에서 `main` / `/ (root)`를 켜면, 주소는 `https://qjatlr1406-create.github.io/<앱 이름>/`이 된다.

- [ ] **Step 2: `README.md`(한국어, 사용자용) 쓰기**
1. 이 틀이 하는 일: 한 문단.
2. 새 앱 만들기:
   - (1) github.com에서 `app-template` 저장소를 연다.
   - (2) 초록 **Use this template** → **Create a new repository**를 누른다.
   - (3) 이름을 정한다. 영어 소문자·숫자·하이픈만 쓰고, `travel-app`은 안 되며, 나중에 바꾸지 않는다.
   - (4) **Public**을 고른다(무료로 웹에 올리려면 공개여야 함).
   - (5) **Create repository**를 누른다.
   - (6) Claude에게 "새 앱 저장소 만들었어, `<아이디>/<이름>`이야"라고 알려 준다.
   - (7) Claude가 다 만들면 Settings → Pages에서 `main` / `/ (root)`를 켠다.
3. 규칙을 쉬운 말로 다섯 줄
   - 앱마다 저장소 하나, 주소 폴더 하나
   - 이름은 영어 소문자·숫자·하이픈, 한 번 정하면 바꾸지 않음
   - 기록 이름 앞에는 항상 앱 이름
   - 지울 때는 내 기록만
   - 보관함 이름은 `<앱 이름>-v<숫자>`
4. 개발 명령: `npm test`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs`, `node scripts/make-icons.cjs`, 로컬 서버 `python3 -m http.server 8123` 후 `http://localhost:8123/`

- [ ] **Step 3: 전체 확인**

Run: `npm test && node e2e/sw-update.cjs && node e2e/neighbors.cjs`
Expected: 모두 PASS

- [ ] **Step 4: 커밋**

```bash
git add CLAUDE.md README.md && git commit -m "docs: 규칙(CLAUDE.md)과 새 앱 만드는 법"
```

- [ ] **Step 5: `main`에 올리기(실행 전에 사용자 허락을 받은 경우에만)**

Run: `git push -u origin main`
Expected: `main -> main`

- [ ] **Step 6: 템플릿 표시 확인**

1. Run: `gh api repos/qjatlr1406-create/app-template --jq .is_template`
2. `false`이면 `gh api -X PATCH repos/qjatlr1406-create/app-template -F is_template=true`를 부르고, 다시 확인한다.
3. 그래도 거절되면 사용자에게 Settings → General → **Template repository**를 켜 달라고 안내한다.

Expected: `true`
