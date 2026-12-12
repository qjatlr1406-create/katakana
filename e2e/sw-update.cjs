// 새 버전을 올렸을 때 폰에 새 파일이 들어가는지 확인한다.
// 화면 글자 대신 index.html에 넣은 표시(<meta name="sw-test">)로 보므로, 이 틀로 만든 어느 앱에서나 고치지 않고 돈다.
// 사용: node e2e/sw-update.cjs
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { appName, makeSite, serve, edit, bumpCacheVersion, waitActivated } = require("./pages-server.cjs");

const APP = appName();
const MARK = 'meta[name="sw-test"]';

(async () => {
  const { dir, appDir } = makeSite(APP);
  const { server, base } = await serve(dir);
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${base}${APP}/`);
    await waitActivated(page);
    assert.equal(await page.locator(MARK).count(), 0, "새 버전 표시가 처음부터 있음");

    // 새 버전 배포(10분 안에): index.html에 표시를 넣고 CACHE_VERSION을 올린다
    edit(path.join(appDir, "index.html"), "</head>", '<meta name="sw-test" content="2"></head>');
    const v = bumpCacheVersion(path.join(appDir, "sw.js"));

    // 폰이 새 버전을 발견하고 자리 잡을 때까지 기다린다
    const keys = await waitActivated(page, { update: true });
    const mine = keys.filter((k) => new RegExp(`^${APP}-v\\d+$`).test(k));
    assert.deepEqual(mine, [`${APP}-${v}`], `옛 보관함이 남아 있거나 새 보관함이 없음: ${keys.join(", ")}`);

    await page.reload();
    assert.equal(await page.locator(MARK).getAttribute("content"), "2", "새 버전이 폰에 들어가지 않음");
    console.log("PASS 새 버전이 들어감");
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error("FAIL", e.message.split("\n").slice(0, 4).join(" | "));
  process.exit(1);
});
