# 가타카나 앱 규칙

## 이 앱
- 가타카나 104자와 여행 단어 133개(가타카나·히라가나)를 카드로 익히는 폰 앱이다. 화면 위 [글자]·[단어]로 쪽을 바꾼다. 주소는 `https://qjatlr1406-create.github.io/katakana/`.
- 저장 키: `katakana:v1`(글자 기록), `katakana:words:v1`(단어 기록), `katakana:mode:v1`(마지막에 본 쪽), 깨진 원본 `katakana:corrupt:<이름>`. 캐시 이름은 `katakana-v<n>`.
- 설계는 `docs/superpowers/specs/2026-12-12-katakana-app-design.md`(글자)와 `docs/superpowers/specs/2026-12-12-katakana-words-design.md`(단어), 앱끼리 규칙은 `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`에 있다. 이 저장소는 `app-template`으로 만들었다.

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

## 고쳐 올릴 때
- `sw.js`의 `CACHE_VERSION`을 올린다(`v2` → `v3` …). 새 파일은 `FILES`에 넣는다(`tests/offline.test.js`가 확인한다).
- 저장은 `js/storage.js`로만 한다. 지울 때는 이 앱 키만 지운다(`clearMine`, 쪽별은 `removeMine`). `removeMine`은 이 앱이 `js/storage.js`에 더한 것이다.
- 검사 네 개를 돌린다: `npm test`, `node e2e/smoke.cjs`, `node e2e/sw-update.cjs`, `node e2e/neighbors.cjs`. 앱 틀에서 온 검사는 고치지 않는다.

## 올리기
- 사용자가 저장소 **Settings → Pages**에서 `main` / `/ (root)`를 켜면, 주소는 `https://qjatlr1406-create.github.io/<앱 이름>/`이 된다.
- `main`에 올리는 것은 사용자 허락을 받은 뒤에 한다. 이미 쓰고 있는 앱은 `main`에 올리면 폰에 새 버전이 들어간다.
