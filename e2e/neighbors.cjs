// 이웃 검사(CLAUDE.md 규칙 R7): 같은 주소(qjatlr1406-create.github.io) 아래의 다른 앱 기록·보관함을
// 이 앱이 첫 설치, 새 버전, 기록 지우기 때 건드리지 않는지 확인한다. 이름이 비슷한 이웃(<앱 이름>-x)도 본다.
// 화면 글자에 기대지 않으므로 이 틀로 만든 어느 앱에서나 고치지 않고 돈다.
// 사용: node e2e/neighbors.cjs
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { appName, makeSite, serve, cacheVersion, bumpCacheVersion, waitActivated } = require("./pages-server.cjs");

const APP = appName();
const NEIGHBOR_KEYS = ["neighbor:x", `${APP}-x:k`];
const NEIGHBOR_CACHES = ["neighbor-v1", `${APP}-x-v1`];

function expectCaches(keys, { has = [], lacks = [] }) {
  const gone = NEIGHBOR_CACHES.filter((k) => !keys.includes(k));
  assert.deepEqual(gone, [], `이웃 보관함이 지워짐: ${gone.join(", ")}`);
  for (const k of has) assert.ok(keys.includes(k), `이 앱 보관함이 없음: ${k}`);
  for (const k of lacks) assert.ok(!keys.includes(k), `옛 보관함이 남아 있음: ${k}`);
}

async function expectNeighborKeys(page) {
  const values = await page.evaluate((names) => names.map((k) => localStorage.getItem(k)), NEIGHBOR_KEYS);
  const gone = NEIGHBOR_KEYS.filter((k, i) => values[i] !== "1");
  assert.deepEqual(gone, [], `이웃 기록이 지워짐: ${gone.join(", ")}`);
}

(async () => {
  const { dir, appDir } = makeSite(APP);
  const { server, base } = await serve(dir);
  const swFile = path.join(appDir, "sw.js");
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext()).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // 1. 이웃 앱이 먼저 기록과 보관함을 만들어 둔다. 이 앱의 옛 보관함(v0)과 기록도 하나씩 둔다.
    await page.goto(`${base}neighbor/`);
    await page.evaluate(async (app) => {
      localStorage.setItem("neighbor:x", "1");
      localStorage.setItem(`${app}-x:k`, "1");
      localStorage.setItem(`${app}:mine`, "1");
      for (const name of ["neighbor-v1", `${app}-x-v1`, `${app}-v0`]) {
        const cache = await caches.open(name);
        await cache.put(new Request("/neighbor/x"), new Response("x"));
      }
    }, APP);

    // 2. 첫 설치: 이 앱의 옛 보관함만 지워지고, 이웃 것과 내 기록은 남는다
    const first = cacheVersion(swFile);
    await page.goto(`${base}${APP}/`);
    expectCaches(await waitActivated(page), { has: [`${APP}-${first}`], lacks: [`${APP}-v0`] });
    await expectNeighborKeys(page);
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), `${APP}:mine`), "1", "이 앱의 기록이 사라짐");

    // 3. 새 버전: 바로 전 버전 보관함만 지워진다
    const next = bumpCacheVersion(swFile);
    expectCaches(await waitActivated(page, { update: true }), { has: [`${APP}-${next}`], lacks: [`${APP}-${first}`] });
    await expectNeighborKeys(page);

    // 4. 기록 지우기: 이 앱의 키만 지워진다
    const removed = await page.evaluate(() => import(new URL("js/storage.js", location.href).href).then((m) => m.clearMine(localStorage)));
    assert.ok(removed >= 1, "기록 지우기가 이 앱의 기록을 하나도 지우지 않음");
    const leftMine = await page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)), `${APP}:`);
    assert.deepEqual(leftMine, [], `이 앱의 기록이 남아 있음: ${leftMine.join(", ")}`);
    await expectNeighborKeys(page);

    // 5. 이웃 화면은 이 앱 서비스 워커가 가로채지 않는다
    await page.goto(`${base}neighbor/`);
    assert.equal(await page.locator("h1").innerText(), "이웃 앱", "이웃 화면 대신 다른 화면이 뜸");
    assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null, "이웃 화면을 이 앱 서비스 워커가 맡고 있음");

    assert.deepEqual(errors, [], "페이지 오류");
    console.log("PASS 이웃 앱의 기록과 보관함이 그대로임");
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error("FAIL", e.message.split("\n").slice(0, 4).join(" | "));
  process.exit(1);
});
