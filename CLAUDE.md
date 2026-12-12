# 앱 틀(app-template) 규칙

## 이 저장소
- `qjatlr1406-create.github.io` 아래에 올리는 폰 웹 앱(홈 화면 앱, 데이터 없이 열림)을 시작하는 틀이다.
- 새 앱은 GitHub에서 이 저장소의 **'Use this template'**으로 만든다. 그러면 이 파일도 새 앱에 그대로 따라간다.
- `app-name.js`의 이름이 아직 `app-template`인데 저장소 이름이 다르면, 이 틀로 막 만든 새 앱이다. 아래 '새 앱을 이 틀로 만들었을 때'부터 한다.
- 설계: `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`

## 규칙 (모든 앱)
같은 주소 아래의 앱은 폰 안에서 저장소(localStorage·sessionStorage·IndexedDB)와 보관함(Cache Storage)을 같이 쓴다. 그래서 아래 규칙을 지킨다.

- **R1** 앱 하나 = 저장소 하나 = 주소 폴더 하나(`/<앱 이름>/`). 다른 앱 폴더 안이나 맨 위 주소에 두지 않는다. 맨 위 주소에는 서비스 워커를 두지 않는다.
- **R2** 앱 이름 = 저장소 이름이다.
  - 영어 소문자·숫자·하이픈만 쓴다(`/^[a-z0-9-]+$/`).
  - 한 번 정하면 바꾸지 않는다.
  - `travel-app`은 쓰지 않는다.
- **R3** 저장 키는 모두 `<앱 이름>:`로 시작한다. localStorage·sessionStorage·IndexedDB를 쓰는 코드는 `js/storage.js`에만 둔다.
- **R4** 지울 때는 자기 키만 지운다. `localStorage.clear()`와 `sessionStorage.clear()`는 쓰지 않는다.
- **R5** 캐시 이름은 `<앱 이름>-v<숫자>`다. 옛 캐시는 `/^<앱 이름>-v\d+$/`인 것만 지운다. 보관함(Cache Storage)을 지우거나 목록을 훑는 코드(`caches.delete`, `caches.keys`)는 `sw.js`에만 둔다.
- **R6** 서비스 워커는 `./sw.js`로, 범위 옵션 없이 등록한다.
- **R7** 이웃 검사: 다음 것들이 첫 설치, 새 버전, 기록 지우기 뒤에도 남아 있어야 한다.
  - 키: `neighbor:x`, 그리고 이름이 비슷한 이웃의 키 `<앱 이름>-x:k`
  - 캐시: `neighbor-v1`, 그리고 이름이 비슷한 이웃의 캐시 `<앱 이름>-x-v1`

규칙은 검사로 지킨다: `tests/rules.test.js`(코드 검사), `e2e/neighbors.cjs`(이웃 검사), `e2e/sw-update.cjs`(새 버전 반영).

## 앱 이름표
| 앱 | 주소 | 저장 키 앞머리 | 캐시 이름 |
|---|---|---|---|
| 여행 | `/travel/` | `travel-app:`(예전부터) | `travel-v<n>` |
| 가타카나 | `/katakana/` | `katakana:` | `katakana-v<n>` |

## 새 앱을 이 틀로 만들었을 때 Claude가 할 일
1. `app-name.js`의 `APP_NAME`과 `package.json`의 `name`을 저장소 이름으로 바꾼다.
2. `manifest.webmanifest`의 이름·설명·색, `index.html`의 제목을 바꾼다. `icons/icon.svg`를 고친 뒤 `node scripts/make-icons.cjs`를 돌린다.
3. `js/main.js`의 데모를 지우고 앱을 만든다.
   - 저장은 `js/storage.js`의 `loadJson`, `saveJson`, `clearMine`으로만 한다. 키는 `keyFor(이름)`이 `<앱 이름>:<이름>`으로 만들어 준다.
   - 기록 지우기 기능이 있으면 반드시 `clearMine`을 쓴다.
4. 새 파일은 `sw.js`의 `FILES`에 넣는다. 고쳐 올릴 때마다 `CACHE_VERSION`을 `v<숫자>`로 올린다.
5. `npm test`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs`가 통과해야 한다. 세 검사는 고치지 않고 그대로 쓴다.
6. 이 표에 새 앱 줄을 더한다. 새 앱 저장소와 `app-template` 저장소 둘 다에 더한다. `app-template`이 세션에 없으면 `add_repo`로 연결한다.
7. `README.md`를 그 앱의 사용법으로 바꾼다.

## 올리기
- 사용자가 저장소 **Settings → Pages**에서 `main` / `/ (root)`를 켜면, 주소는 `https://qjatlr1406-create.github.io/<앱 이름>/`이 된다.
- `main`에 올리는 것은 사용자 허락을 받은 뒤에 한다. 이미 쓰고 있는 앱은 `main`에 올리면 폰에 새 버전이 들어간다.
