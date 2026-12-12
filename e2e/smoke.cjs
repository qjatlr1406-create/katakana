// 화면 검사: 폰 크기 브라우저로 카드 화면을 눌러 본다. 시나리오마다 PASS, 모두 통과하면 ALL PASS.
// 실행: node e2e/smoke.cjs   (스크린샷은 SHOTS_DIR, 없으면 e2e/shots)
// GitHub Pages처럼 /katakana/ 아래에 sw.js의 FILES만 올려서 띄운다(pages-server.cjs).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium, devices } = require("playwright");
const { ROOT, appName, makeSite, serve, bumpCacheVersion, waitActivated } = require("./pages-server.cjs");

const APP = appName();
const KEY = `${APP}:v1`;
const SHOTS = path.resolve(ROOT, process.env.SHOTS_DIR ?? path.join("e2e", "shots"));
const PHONE = devices["iPhone 13"];
const NARROW = { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1024, height: 768 } };
const UNREADABLE = "저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요.";
const KANA_CLEAR = "글자 기록을 지울까요? 단어 기록은 그대로예요. 지운 기록은 되돌릴 수 없어요.";
const WORDS_CLEAR = "단어 기록을 지울까요? 글자 기록은 그대로예요. 지운 기록은 되돌릴 수 없어요.";

const kanaText = (page) => page.locator("#kana").textContent();
const text = (page, sel) => page.locator(sel).innerText();
const shown = (page, sel) => page.locator(sel).isVisible();
const stored = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
const weakLetters = (page) => page.locator("#weak-chips .chip:not(.more)").allTextContents();
const tipsText = (page) => page.locator("#tips li").allTextContents();
const pressed = (page, sel) => page.locator(sel).getAttribute("aria-pressed");

/** 정답 보기를 누르고 알았어요(true)나 몰랐어요(false)를 누른다 */
async function respond(page, knew) {
  await page.click("#reveal");
  await page.click(knew ? "#yes" : "#no");
}

/** 글자가 바뀔 때까지 잠깐(3초) 기다린다. 다른 화면의 저장 알림은 조금 늦게 오기 때문 */
async function waitText(page, sel, expected, message) {
  try {
    await page.waitForFunction(([s, t]) => document.querySelector(s)?.textContent === t, [sel, expected], { polling: 100, timeout: 3000 });
  } catch {
    assert.equal(await text(page, sel), expected, message);
  }
}

/** 정해 둔 상태를 저장하고 새로고침한다 */
async function seed(page, state) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(state)]);
  await page.reload();
}

async function expectFront(page) {
  assert.equal(await shown(page, "#answer"), false, "앞면에 정답 칸이 보임");
  assert.equal(await shown(page, "#back"), false, "앞면에 뒷면 버튼이 보임");
  assert.deepEqual([await page.locator("#ko").textContent(), await page.locator("#ro").textContent()], ["", ""], "앞면에 정답 글자가 들어 있음");
  assert.equal(await shown(page, "#reveal"), true, "정답 보기 버튼이 안 보임");
}

async function expectBack(page, kanaOf, char) {
  const k = kanaOf(char);
  assert.deepEqual([await page.locator("#ko").textContent(), await page.locator("#ro").textContent()], [k.ko, k.ro], "정답이 표와 다름");
  assert.equal(await shown(page, "#answer"), true, "정답 칸이 안 보임");
  assert.equal(await shown(page, "#back"), true, "뒷면 버튼이 안 보임");
  assert.equal(await shown(page, "#reveal"), false, "뒷면에 정답 보기 버튼이 남아 있음");
}

/** 글자가 카드 상자 안에 들어가고 화면이 옆으로 넘치지 않는지 */
async function expectFits(page) {
  const box = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById("kana"));
    const k = range.getBoundingClientRect();
    const c = document.getElementById("card").getBoundingClientRect();
    return {
      inside: k.left >= c.left - 0.5 && k.right <= c.right + 0.5 && k.top >= c.top - 0.5 && k.bottom <= c.bottom + 0.5,
      kana: [k.left, k.right].map(Math.round),
      card: [c.left, c.right].map(Math.round),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  assert.ok(box.inside, `글자(${box.kana})가 카드(${box.card}) 밖으로 나감`);
  assert.equal(box.overflow, false, "화면이 옆으로 넘침");
}

/** 정답 면의 읽는 법·뜻·도움 줄이 카드 상자 안에 들어가고 화면이 옆으로 넘치지 않는지 */
async function expectAnswerFits(page) {
  const boxes = await page.evaluate(() => {
    const c = document.getElementById("card").getBoundingClientRect();
    return ["ko", "ro", "tips"].map((id) => {
      const el = document.getElementById(id);
      if (el.getClientRects().length === 0) return { id, inside: true };
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      const inside = r.left >= c.left - 0.5 && r.right <= c.right + 0.5 && r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5;
      return { id, inside, at: [r.left, r.right].map(Math.round), card: [c.left, c.right].map(Math.round) };
    });
  });
  for (const b of boxes) assert.ok(b.inside, `#${b.id}(${b.at})가 카드(${b.card}) 밖으로 나감`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, "화면이 옆으로 넘침");
}

/** 가짜 음성(ctx.addInitScript로 넣는다). 읽은 글과 말을 window.__spoken에 모은다 */
function fakeSpeech() {
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class {
    constructor(t) {
      this.text = t;
    }
  };
  const fake = {
    onvoiceschanged: null,
    getVoices: () => [{ lang: "ja-JP", name: "fake" }],
    cancel() {},
    speak(u) {
      window.__spoken.push([u.text, u.lang]);
    },
  };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: fake });
}

async function main() {
  const { KANA, kanaOf } = await import(pathToFileURL(path.join(ROOT, "js", "kana.js")).href);
  const deck = await import(pathToFileURL(path.join(ROOT, "js", "deck.js")).href);
  const words = await import(pathToFileURL(path.join(ROOT, "js", "words.js")).href);
  const wordDeck = deck.createDeck(words.WORDS.map((w) => w.word));
  const N = words.WORDS.length;
  const WORDS_KEY = `${APP}:words:v1`;
  const MODE_KEY = `${APP}:mode:v1`;
  const { dir, appDir } = makeSite(APP);
  const { server, base } = await serve(dir);
  const url = `${base}${APP}/`;
  const browser = await chromium.launch();
  fs.mkdirSync(SHOTS, { recursive: true });
  const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });
  let failures = 0;

  /** 단어 상태를 하나 만들어(word가 있으면 그 단어를 지금 카드로) edit을 거쳐 저장하고, 단어 쪽으로 해 둔 뒤 새로고침한다 */
  async function seedWords(page, word, edit = (s) => s) {
    const s = wordDeck.newState(Math.random);
    const i = word ? s.queue.findIndex((c) => c.char === word) : -1;
    if (i >= 0) [s.current, s.queue[i]] = [s.queue[i], s.current];
    const state = edit(s);
    assert.ok(wordDeck.restoreState(JSON.parse(JSON.stringify(state))), "심을 단어 상태가 저장 모양에 맞지 않음");
    await page.evaluate(([wk, mk, v]) => {
      localStorage.setItem(wk, v);
      localStorage.setItem(mk, JSON.stringify("words"));
    }, [WORDS_KEY, MODE_KEY, JSON.stringify(state)]);
    await page.reload();
  }

  /** 시나리오 하나. open(옵션)으로 연 페이지에서 오류(pageerror·콘솔 오류)가 나면 실패다 */
  async function scenario(name, fn) {
    const contexts = [];
    const errors = [];
    const watch = (page) => {
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(`console: ${m.text()}`);
      });
      return page;
    };
    // another()는 같은 문맥(같은 저장소)에 화면을 하나 더 연다. 같은 폰에서 앱을 두 군데 열어 둔 경우다.
    const open = async (options = PHONE) => {
      const ctx = await browser.newContext(options);
      ctx.setDefaultTimeout(5000); // 없는 버튼을 30초씩 기다리지 않게
      contexts.push(ctx);
      const page = watch(await ctx.newPage());
      return { ctx, page, another: async () => watch(await ctx.newPage()) };
    };
    try {
      await fn(open);
      assert.deepEqual(errors, [], "페이지에 오류가 있음");
      console.log(`PASS ${name}`);
    } catch (e) {
      failures += 1;
      console.log(`FAIL ${name}: ${e.message}`);
    } finally {
      for (const ctx of contexts) await ctx.close();
    }
  }

  await scenario("앞면에는 글자만 보임", async (open) => {
    const { page } = await open();
    await page.goto(url);
    await expectFront(page);
    const char = await kanaText(page);
    assert.ok(kanaOf(char), `표에 없는 글자: ${char}`);
    await shot(page, "front.png");
  });

  await scenario("정답 보기(버튼·카드 누르기)", async (open) => {
    const { page } = await open();
    await page.goto(url);
    let char = await kanaText(page);
    await page.click("#reveal");
    await expectBack(page, kanaOf, char);
    await shot(page, "back.png");
    await page.click("#yes");
    char = await kanaText(page);
    await expectFront(page);
    await page.click("#card");
    await expectBack(page, kanaOf, char);
  });

  await scenario("소리 듣기(지금 글자를 일본어로, 정답 본 뒤에만)", async (open) => {
    const { ctx, page } = await open();
    await ctx.addInitScript(fakeSpeech);
    await page.goto(url);
    const char = await kanaText(page);
    assert.deepEqual(await page.evaluate(() => window.__spoken), [], "정답 보기 전에 소리가 남");
    await page.click("#reveal");
    assert.deepEqual(await page.evaluate(() => window.__spoken), [], "정답 보기만 눌렀는데 소리가 남");
    await page.click("#speak");
    assert.deepEqual(await page.evaluate(() => window.__spoken), [[char, "ja-JP"]]);
    assert.equal(await shown(page, "#speak-note"), false, "문제없는데 소리 안내가 보임");

    const silent = await open();
    await silent.ctx.addInitScript(() => Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined }));
    await silent.page.goto(url);
    await silent.page.click("#reveal");
    await silent.page.click("#speak");
    assert.equal(await text(silent.page, "#speak-note"), "이 폰에서는 소리를 낼 수 없어요");
  });

  await scenario("알았어요·몰랐어요, 몰랐던 글자는 세 장 뒤에 다시", async (open) => {
    const { page } = await open();
    await page.goto(url);
    const first = await kanaText(page);
    await respond(page, true);
    assert.equal(await text(page, "#round"), "이번 바퀴 1 / 104");
    const missed = await kanaText(page);
    assert.notEqual(missed, first, "같은 글자가 연달아 나옴");
    await expectFront(page);
    await respond(page, false);
    assert.match(await text(page, "#score"), /몰랐어요 1$/);
    assert.equal(await text(page, "#weak-count"), "약한 글자 1");
    assert.deepEqual(await weakLetters(page), [missed]);
    for (let i = 0; i < 3; i += 1) {
      assert.notEqual(await kanaText(page), missed, "몰랐던 글자가 세 장보다 일찍 나옴");
      await respond(page, true);
    }
    assert.equal(await kanaText(page), missed, "몰랐던 글자가 세 장 뒤에 다시 나오지 않음");
  });

  await scenario("새로고침해도 같은 카드와 기록(앞면부터)", async (open) => {
    const { page } = await open();
    await page.goto(url);
    await respond(page, true);
    await respond(page, false);
    const char = await kanaText(page);
    const counts = async () => [await text(page, "#round"), await text(page, "#score"), await text(page, "#weak-count"), await weakLetters(page)];
    const before = await counts();
    await page.click("#reveal");
    await page.reload();
    assert.equal(await kanaText(page), char);
    await expectFront(page);
    assert.deepEqual(await counts(), before);
  });

  await scenario("기록 지우기(그만두기, 지우기, 이웃 기록은 그대로)", async (open) => {
    const { page } = await open();
    await page.goto(url);
    await page.evaluate(() => localStorage.setItem("neighbor:x", "keep"));
    await respond(page, false);
    const round = await text(page, "#round");
    await page.click("#clear-records");
    assert.equal(await shown(page, "#clear-sheet"), true, "확인 시트가 안 열림");
    await page.click("#clear-cancel");
    assert.equal(await shown(page, "#clear-sheet"), false, "그만두기를 눌러도 시트가 안 닫힘");
    assert.equal(await text(page, "#round"), round);
    assert.equal(await shown(page, "#weak"), true);
    await page.click("#clear-records");
    await page.click("#clear-confirm");
    assert.equal(await shown(page, "#clear-sheet"), false, "지운 뒤 시트가 안 닫힘");
    assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104");
    assert.equal(await shown(page, "#weak"), false, "지운 뒤에도 약한 글자가 보임");
    await expectFront(page);
    assert.equal(await stored(page, "neighbor:x"), "keep", "이웃 앱 기록이 지워짐");
    await page.reload();
    assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104", "지운 뒤 새로고침하니 옛 기록이 돌아옴");
  });

  await scenario("두 글자(ピョ)가 360px 카드 안에 들어감", async (open) => {
    const { page } = await open(NARROW);
    await page.goto(url);
    const s = deck.newState(Math.random);
    const i = s.queue.findIndex((c) => c.char === "ピョ");
    if (i >= 0) [s.current, s.queue[i]] = [s.queue[i], s.current];
    await seed(page, s);
    assert.equal(await kanaText(page), "ピョ");
    assert.equal(await page.locator("#kana").evaluate((el) => el.classList.contains("two")), true, "두 글자인데 작은 글씨가 아님");
    await expectFits(page);
    await page.click("#reveal");
    await expectFits(page);
    await shot(page, "two-360.png");
  });

  await scenario("약한 글자 104개도 두 줄 안에(+n)", async (open) => {
    const { page } = await open(NARROW);
    await page.goto(url);
    const s = deck.newState(Math.random);
    s.tick = KANA.length;
    s.stats = Object.fromEntries(KANA.map((k, i) => [k.char, { seen: 1, known: 0, missed: 1, weak: true, weakRound: 1, lastMissed: i + 1 }]));
    assert.ok(deck.restoreState(JSON.parse(JSON.stringify(s))), "심을 상태가 저장 모양에 맞지 않음");
    await seed(page, s);
    assert.equal(await text(page, "#weak-count"), "약한 글자 104");
    const chips = await page.evaluate(() => {
      const all = [...document.querySelectorAll("#weak-chips .chip")];
      const more = all.find((c) => c.classList.contains("more"));
      return {
        rows: new Set(all.map((c) => c.offsetTop)).size,
        letters: all.filter((c) => !c.classList.contains("more")).length,
        rest: more ? Number(more.textContent.replace("+", "")) : 0,
      };
    });
    assert.ok(chips.rows <= 2, `약한 글자 칩이 ${chips.rows}줄`);
    assert.equal(chips.letters + chips.rest, 104, `보인 칩 ${chips.letters} + 나머지 ${chips.rest}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, "화면이 옆으로 넘침");
    await shot(page, "weak-360.png");
  });

  await scenario("어두운 모드", async (open) => {
    const { page } = await open({ ...PHONE, colorScheme: "dark" });
    await page.goto(url);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(58, 17, 11)");
    await page.click("#reveal");
    await shot(page, "dark.png");
  });

  await scenario("버튼 크기(44px 이상, 주 버튼 60px 이상)", async (open) => {
    const sizes = (page) =>
      page.evaluate(() =>
        [...document.querySelectorAll("button")]
          .filter((b) => b.getClientRects().length > 0)
          .map((b) => [b.id, Math.round(b.getBoundingClientRect().height)]),
      );
    for (const [name, options] of [["iPhone 13", PHONE], ["Pixel 7", devices["Pixel 7"]], ["360px", NARROW]]) {
      const { page } = await open(options);
      await page.goto(url);
      for (const side of ["front", "back"]) {
        if (side === "back") await page.click("#reveal");
        const list = await sizes(page);
        for (const [id, h] of list) {
          assert.ok(h >= 44, `${name} ${side}: #${id} 높이 ${h}px`);
          if (["reveal", "yes", "no"].includes(id)) assert.ok(h >= 60, `${name} ${side}: #${id} 높이 ${h}px`);
        }
        const ids = list.map(([id]) => id);
        for (const id of side === "front" ? ["reveal"] : ["speak", "no", "yes"]) assert.ok(ids.includes(id), `${name} ${side}: #${id}가 안 보임`);
      }
    }
  });

  await scenario("키보드(스페이스 정답 보기, → 알았어요, 앞면의 ←는 무시)", async (open) => {
    const { page } = await open(DESKTOP);
    await page.goto(url);
    await page.keyboard.press("ArrowLeft");
    assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104", "앞면에서 ←로 답이 됨");
    await expectFront(page);
    await page.keyboard.press("Space");
    assert.equal(await shown(page, "#answer"), true, "스페이스로 정답이 안 보임");
    await page.keyboard.press("ArrowRight");
    assert.equal(await text(page, "#round"), "이번 바퀴 1 / 104");
    await expectFront(page);
  });

  await scenario("한 바퀴 끝 안내", async (open) => {
    const { page } = await open();
    await page.goto(url);
    let s = deck.newState(Math.random);
    for (let i = 0; i < 103; i += 1) s = deck.answer(s, true, Math.random);
    await seed(page, s);
    assert.equal(await text(page, "#round"), "이번 바퀴 103 / 104");
    assert.equal(await shown(page, "#finished"), false);
    await respond(page, true);
    assert.equal(await text(page, "#finished"), "한 바퀴 다 봤어요 · 알았어요 104 · 몰랐어요 0");
    assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104");
    await respond(page, true);
    assert.equal(await shown(page, "#finished"), false, "다음 카드에서도 바퀴 끝 안내가 남아 있음");
  });

  await scenario("깨진 기록과 저장이 막힌 브라우저", async (open) => {
    for (const raw of ['{"version":2}', "{broken"]) {
      const { page } = await open();
      await page.goto(url);
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, raw]);
      await page.reload();
      assert.equal(await text(page, "#warning"), UNREADABLE, raw);
      assert.ok(kanaOf(await kanaText(page)), `${raw}: 카드가 안 나옴`);
      assert.equal(await stored(page, `${APP}:corrupt:v1`), raw, `${raw}: 원본이 보관되지 않음`);
      assert.ok(deck.restoreState(JSON.parse(await stored(page, KEY))), `${raw}: 새 기록이 저장되지 않음`);
    }
    const { ctx, page } = await open();
    await ctx.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      }),
    );
    await page.goto(url);
    assert.match(await text(page, "#warning"), /^이 브라우저가 저장을 막고 있어요\./);
    assert.ok(kanaOf(await kanaText(page)), "저장이 막혔을 때 카드가 안 나옴");
    await respond(page, true);
    assert.equal(await text(page, "#round"), "이번 바퀴 1 / 104");
  });

  await scenario("데이터 없이 다시 열기", async (open) => {
    const { ctx, page } = await open();
    await page.goto(url);
    await waitActivated(page);
    await ctx.setOffline(true);
    await page.reload();
    assert.ok(kanaOf(await kanaText(page)), "데이터 없이 열었더니 카드가 안 나옴");
    await respond(page, true);
    assert.equal(await text(page, "#round"), "이번 바퀴 1 / 104");
  });

  await scenario("두 군데 열어 둬도 기록이 이어짐(기록 지우기 포함)", async (open) => {
    // 안드로이드에서는 Chrome 탭과 설치한 앱이 같은 저장소를 쓴다. 옛 기록을 든 쪽이 답해도 새 기록을 덮으면 안 된다.
    const { page: a, another } = await open();
    await a.goto(url);
    const b = await another();
    // b는 다른 화면의 저장 알림을 받지 못한다(잠든 탭처럼). 다시 보일 때(visibilitychange) 맞춰야 한다.
    await b.addInitScript(() => window.addEventListener("storage", (e) => e.stopImmediatePropagation()));
    await b.goto(url);
    const c = await another();
    await c.goto(url);
    const showAgain = (page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    for (const knew of [true, true, true, false]) await respond(a, knew);
    await waitText(c, "#round", "이번 바퀴 4 / 104", "열어 둔 다른 화면이 새 기록을 따라오지 않음");
    await showAgain(b);
    assert.equal(await text(b, "#round"), "이번 바퀴 4 / 104", "다시 보인 화면이 옛 기록을 보여 줌");
    await expectFront(b);
    await respond(b, true);
    await a.reload();
    assert.equal(await text(a, "#round"), "이번 바퀴 5 / 104", "다른 화면에서 답한 것이 기록을 덮어씀");
    assert.equal(await text(a, "#weak-count"), "약한 글자 1");
    await a.click("#reveal");
    await showAgain(a);
    assert.equal(await shown(a, "#back"), true, "바뀐 것이 없는데 다시 보이자 카드가 앞면으로 돌아감");
    await a.click("#clear-records");
    await a.click("#clear-confirm");
    await showAgain(b);
    await respond(b, true);
    await a.reload();
    assert.equal(await text(a, "#round"), "이번 바퀴 1 / 104", "지운 기록이 다른 화면에서 되살아남");
    assert.equal(await shown(a, "#weak"), false, "지운 약한 글자가 다른 화면에서 되살아남");
    // 저장이 안 되는 동안 답한 것은 다시 보여도 옛 기록으로 되돌리지 않는다
    await waitText(c, "#round", "이번 바퀴 1 / 104", "열어 둔 다른 화면이 지운 뒤의 기록을 따라오지 않음");
    await c.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("full", "QuotaExceededError");
      };
    });
    await respond(c, true);
    assert.equal(await text(c, "#warning"), "기록을 저장하지 못했어요.");
    await showAgain(c);
    assert.equal(await text(c, "#round"), "이번 바퀴 2 / 104", "저장하지 못한 답이 다시 보이자 사라짐");
  });

  await scenario("단어 쪽: 앞면엔 단어만, 정답 보기에 읽는 법·뜻·도움, 소리", async (open) => {
    const { ctx, page } = await open();
    await ctx.addInitScript(fakeSpeech);
    await page.goto(url);
    assert.equal(await pressed(page, "#mode-kana"), "true", "처음에 글자 쪽이 아님");
    assert.equal(await pressed(page, "#mode-words"), "false");
    await page.click("#mode-words");
    assert.deepEqual([await pressed(page, "#mode-kana"), await pressed(page, "#mode-words")], ["false", "true"]);
    assert.equal(await text(page, "#round"), `이번 바퀴 0 / ${N}`);
    await expectFront(page);
    assert.equal(await shown(page, "#tips"), false, "앞면에 도움 줄이 보임");
    assert.ok(words.wordOf(await kanaText(page)), `단어 목록에 없는 카드: ${await kanaText(page)}`);
    await seedWords(page, "チェックイン");
    assert.equal(await kanaText(page), "チェックイン");
    await expectFront(page);
    assert.equal(await shown(page, "#tips"), false, "앞면에 도움 줄이 보임");
    assert.deepEqual(await page.evaluate(() => window.__spoken), [], "정답 보기 전에 소리가 남");
    await page.click("#reveal");
    assert.deepEqual([await page.locator("#ko").textContent(), await page.locator("#ro").textContent()], ["쳇쿠인", "체크인 · 교통·숙소"]);
    assert.deepEqual(await tipsText(page), words.tipsOf("チェックイン"));
    assert.equal(await shown(page, "#tips"), true, "정답 면에 도움 줄이 안 보임");
    await page.click("#speak");
    assert.deepEqual(await page.evaluate(() => window.__spoken), [["チェックイン", "ja-JP"]]);
    await shot(page, "word-back.png");
    await page.click("#yes");
    assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`);
    await expectFront(page);
    assert.equal(await shown(page, "#tips"), false, "다음 카드 앞면에 도움 줄이 남아 있음");
    await page.click("#mode-kana");
    const letter = await kanaText(page);
    assert.ok(kanaOf(letter), `글자 쪽인데 표에 없는 카드: ${letter}`);
    await page.click("#reveal");
    await expectBack(page, kanaOf, letter);
    await page.click("#speak");
    assert.deepEqual((await page.evaluate(() => window.__spoken)).at(-1), [letter, "ja-JP"], "글자 쪽으로 바꾼 뒤 소리가 글자를 읽지 않음");
  });

  await scenario("글자·단어 기록이 따로, 바꾸면 앞면부터, 다시 열면 마지막 쪽", async (open) => {
    const { page } = await open();
    await page.goto(url);
    await respond(page, true);
    await respond(page, false);
    const letter = await kanaText(page);
    await page.click("#reveal");
    await page.click("#mode-words");
    await expectFront(page);
    assert.equal(await text(page, "#round"), `이번 바퀴 0 / ${N}`);
    assert.equal(await text(page, "#score"), "알았어요 0 · 몰랐어요 0");
    assert.equal(await shown(page, "#weak"), false, "단어 쪽에 글자의 약한 줄이 보임");
    const word = await kanaText(page);
    await page.click("#reveal");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`, "단어 쪽에서 ←로 답이 안 됨");
    assert.equal(await text(page, "#weak-count"), "약한 단어 1");
    assert.deepEqual(await weakLetters(page), [word]);
    await page.click("#mode-kana");
    assert.equal(await kanaText(page), letter, "글자 쪽으로 돌아오니 다른 카드");
    await expectFront(page);
    assert.deepEqual([await text(page, "#round"), await text(page, "#weak-count")], ["이번 바퀴 2 / 104", "약한 글자 1"]);
    await page.reload();
    assert.equal(await pressed(page, "#mode-kana"), "true", "마지막에 본 글자 쪽으로 안 열림");
    assert.equal(await kanaText(page), letter);
    await page.click("#mode-words");
    await page.reload();
    assert.equal(await pressed(page, "#mode-words"), "true", "마지막에 본 단어 쪽으로 안 열림");
    assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`);
    assert.deepEqual(await weakLetters(page), [word]);
  });

  await scenario("한쪽 기록 지우기는 다른 쪽 기록을 건드리지 않음", async (open) => {
    const { page } = await open();
    await page.goto(url);
    await page.evaluate(() => localStorage.setItem("neighbor:x", "keep"));
    await respond(page, false);
    await page.click("#mode-words");
    await respond(page, false);
    await page.evaluate(([w, k]) => {
      localStorage.setItem(w, "x");
      localStorage.setItem(k, "y");
    }, [`${APP}:corrupt:words:v1`, `${APP}:corrupt:v1`]);
    await page.click("#clear-records");
    assert.equal(await text(page, "#clear-text"), WORDS_CLEAR);
    await page.click("#clear-confirm");
    assert.equal(await text(page, "#round"), `이번 바퀴 0 / ${N}`);
    assert.equal(await shown(page, "#weak"), false, "지운 뒤에도 약한 단어가 보임");
    assert.deepEqual([await stored(page, `${APP}:corrupt:words:v1`), await stored(page, `${APP}:corrupt:v1`)], [null, "y"], "깨진 원본을 쪽에 맞게 지우지 않음");
    assert.ok(deck.restoreState(JSON.parse(await stored(page, KEY))), "단어 기록을 지웠는데 글자 기록이 없어짐");
    await respond(page, true);
    assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`);
    await page.click("#mode-kana");
    assert.deepEqual([await text(page, "#round"), await text(page, "#weak-count")], ["이번 바퀴 1 / 104", "약한 글자 1"], "단어 기록을 지웠는데 글자 기록이 바뀜");
    await page.click("#clear-records");
    assert.equal(await text(page, "#clear-text"), KANA_CLEAR);
    await page.click("#clear-confirm");
    assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104");
    assert.equal(await stored(page, `${APP}:corrupt:v1`), null, "글자 깨진 원본이 안 지워짐");
    assert.equal(await stored(page, "neighbor:x"), "keep", "이웃 앱 기록이 지워짐");
    await page.reload();
    assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104", "지운 글자 기록이 새로고침하니 돌아옴");
    await page.click("#mode-words");
    assert.equal(await text(page, "#round"), `이번 바퀴 1 / ${N}`, "글자 기록을 지웠는데 단어 기록이 바뀜");
  });

  await scenario("긴 단어와 약한 단어 133개가 360px에 들어감(어두운 모드)", async (open) => {
    const { page } = await open({ ...NARROW, colorScheme: "dark" });
    await page.goto(url);
    const size = (w) => [...w.word].length;
    const longest = Math.max(...words.WORDS.map(size));
    const pick = new Set(words.WORDS.filter((w) => size(w) === longest).map((w) => w.word));
    // 뜻 줄이 가장 긴 단어와 도움 줄이 가장 많은 단어도 본다
    const most = (score) => words.WORDS.reduce((a, b) => (score(b) > score(a) ? b : a)).word;
    pick.add(most((w) => `${w.meaning} · ${w.group}`.length));
    pick.add(most((w) => words.tipsOf(w.word).join("").length));
    for (const word of pick) {
      await seedWords(page, word);
      assert.equal(await kanaText(page), word);
      await expectFits(page);
      await page.click("#reveal");
      await expectFits(page);
      await expectAnswerFits(page);
      if (size(words.wordOf(word)) === longest) await shot(page, "word-long-360-dark.png");
    }
    await seedWords(page, null, (s) => {
      s.tick = N;
      s.stats = Object.fromEntries(words.WORDS.map((w, i) => [w.word, { seen: 1, known: 0, missed: 1, weak: true, weakRound: 1, lastMissed: i + 1 }]));
      return s;
    });
    assert.equal(await text(page, "#weak-count"), `약한 단어 ${N}`);
    const chips = await page.evaluate(() => {
      const all = [...document.querySelectorAll("#weak-chips .chip")];
      const more = all.find((c) => c.classList.contains("more"));
      return {
        rows: new Set(all.map((c) => c.offsetTop)).size,
        words: all.filter((c) => !c.classList.contains("more")).length,
        rest: more ? Number(more.textContent.replace("+", "")) : 0,
      };
    });
    assert.ok(chips.rows <= 2, `약한 단어 칩이 ${chips.rows}줄`);
    assert.equal(chips.words + chips.rest, N, `보인 칩 ${chips.words} + 나머지 ${chips.rest}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, "화면이 옆으로 넘침");
    await shot(page, "word-weak-360-dark.png");
  });

  await scenario("두 군데 열어 둔 화면이 단어 기록도 맞춤(쪽끼리 섞이지 않음)", async (open) => {
    const { page: a, another } = await open();
    await a.goto(url);
    await a.click("#mode-words");
    const c = await another();
    await c.goto(url);
    assert.equal(await pressed(c, "#mode-words"), "true", "마지막에 본 단어 쪽으로 안 열림");
    await respond(a, true);
    await respond(a, false);
    await waitText(c, "#round", `이번 바퀴 2 / ${N}`, "열어 둔 다른 화면이 단어 기록을 따라오지 않음");
    assert.equal(await text(c, "#weak-count"), "약한 단어 1");
    await c.click("#mode-kana");
    assert.equal(await text(c, "#round"), "이번 바퀴 0 / 104", "단어 기록이 글자 쪽에 섞임");
    await respond(c, true);
    assert.equal(await pressed(a, "#mode-words"), "true", "다른 화면이 쪽을 바꾸자 이 화면의 쪽도 바뀜");
    await a.click("#mode-kana");
    await waitText(a, "#round", "이번 바퀴 1 / 104", "열어 둔 다른 화면이 글자 기록을 따라오지 않음");
  });

  await scenario("쪽 저장이 이상해도 경고 없이 글자 쪽으로 열림", async (open) => {
    const { page } = await open();
    await page.goto(url);
    for (const raw of ['"x"', "{bad", "5"]) {
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [MODE_KEY, raw]);
      await page.reload();
      assert.equal(await pressed(page, "#mode-kana"), "true", `${raw}: 글자 쪽으로 안 열림`);
      assert.equal(await shown(page, "#warning"), false, `${raw}: 경고가 보임`);
      assert.equal(await text(page, "#round"), "이번 바퀴 0 / 104", raw);
    }
  });

  // 올려 둔 사본의 sw.js를 바꾸므로 맨 마지막에 둔다
  await scenario("새 버전이 들어와도 기록 그대로", async (open) => {
    const { page } = await open();
    await page.goto(url);
    await waitActivated(page);
    await respond(page, true);
    await respond(page, true);
    const char = await kanaText(page);
    assert.equal(await text(page, "#round"), "이번 바퀴 2 / 104");
    const version = bumpCacheVersion(path.join(appDir, "sw.js"));
    const caches = await waitActivated(page, { update: true });
    assert.ok(caches.includes(`${APP}-${version}`), `새 보관함이 없음: ${caches}`);
    await page.reload();
    assert.equal(await kanaText(page), char);
    assert.equal(await text(page, "#round"), "이번 바퀴 2 / 104");
  });

  await browser.close();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  if (failures > 0) {
    console.log(`FAIL ${failures}개`);
    process.exit(1);
  }
  console.log("ALL PASS");
}

main().catch((e) => {
  console.log(`FAIL ${e.stack || e}`);
  process.exit(1);
});
