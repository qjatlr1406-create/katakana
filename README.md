# 앱 틀

폰에서 쓰는 작은 웹 앱을 새로 시작할 때 쓰는 틀입니다. 이 틀로 만든 앱은 `qjatlr1406-create.github.io/<앱 이름>/` 주소에 올라가고, 홈 화면에 추가해 앱처럼 열며, 데이터 없이도 열립니다. 같은 주소 아래의 여러 앱이 서로의 기록과 보관 파일을 건드리지 않게 하는 규칙과 자동 검사가 처음부터 들어 있습니다.

## 새 앱 만들기

1. [github.com](https://github.com)에서 `app-template` 저장소를 엽니다.
2. 초록색 **Use this template** → **Create a new repository**를 누릅니다.
3. 이름을 정합니다. 영어 소문자·숫자·하이픈(-)만 쓰고, `travel-app`은 쓸 수 없으며, 나중에 바꾸지 않습니다. 이름이 곧 주소가 됩니다.
4. **Public**을 고릅니다. 무료로 웹에 올리려면 공개 저장소여야 합니다.
5. **Create repository**를 누릅니다.
6. Claude에게 "새 앱 저장소 만들었어, `<아이디>/<이름>`이야"라고 알려 주세요.
7. Claude가 다 만들면 저장소 **Settings** → 왼쪽 **Pages**에서 **Branch**를 `main`, 폴더를 `/ (root)`로 고르고 **Save**를 누릅니다. 1~2분 뒤 주소가 나옵니다.

## 규칙 (쉬운 말로)

- 앱마다 저장소 하나, 주소 폴더 하나를 씁니다.
- 이름은 영어 소문자·숫자·하이픈으로 짓고, 한 번 정하면 바꾸지 않습니다.
- 앱이 폰에 남기는 기록 이름 앞에는 항상 앱 이름을 붙입니다.
- 기록을 지울 때는 그 앱의 기록만 지웁니다.
- 데이터 없이 열기 위해 보관하는 파일 묶음 이름은 `<앱 이름>-v<숫자>`로 짓고, 옛 묶음을 지울 때도 그 이름만 지웁니다.

자세한 규칙은 `CLAUDE.md`에 있습니다.

## 개발

```bash
npm test                     # 코드 검사 (Node 22)
node e2e/sw-update.cjs       # 다시 올렸을 때 폰에 새 버전이 들어가는지 (서버를 직접 띄움, Playwright)
node e2e/neighbors.cjs       # 같은 주소의 다른 앱 기록·보관함을 건드리지 않는지 (서버를 직접 띄움, Playwright)
node scripts/make-icons.cjs  # icons/icon.svg → PNG 아이콘
python3 -m http.server 8123  # 로컬 서버, 브라우저에서 http://localhost:8123/
```

- `app-name.js` 앱 이름(한 곳), `js/storage.js` 저장(앱 이름 앞머리·내 기록만 지우기), `sw.js` 데이터 없이 열기, `js/main.js` 화면(이 틀에서는 데모).
- 설계: `docs/superpowers/specs/2026-12-12-app-neighbors-design.md`
