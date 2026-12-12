// 카드 화면: [글자]·[단어] 쪽. 카드 → [정답 보기] → 소리 듣기 → 알았어요/몰랐어요.
// 저장은 js/storage.js로만 한다(CLAUDE.md 규칙 R3·R4). 나오는 순서는 js/deck.js, 소리는 js/speech.js, 단어는 js/words.js가 맡는다.
import { openStorage, loadJson, saveJson, removeMine, keyFor } from "./storage.js";
import { KANA, kanaOf } from "./kana.js";
import { createDeck, newState, answer, restoreState, weakChars } from "./deck.js";
import { WORDS, wordOf, readingOf, tipsOf } from "./words.js";
import { createSpeaker } from "./speech.js";

const UNREADABLE = "저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요.";
const SAVE_FAILED = "기록을 저장하지 못했어요.";
/** 약한 칩을 처음에 몇 개까지 그려 볼지. 두 줄을 넘으면 뒤에서부터 줄인다 */
const CHIP_LIMIT = 24;
/** 마지막으로 본 쪽("kana" 또는 "words")을 적어 두는 저장 이름 */
const MODE = "mode:v1";

/**
 * 두 쪽. 기록(저장 이름), 나오는 순서, 문구, 정답 면이 쪽마다 따로다.
 * state는 지금 기록이고, lastStored는 이 화면이 마지막으로 읽거나 저장한 기록(JSON 글)이다.
 * lastStored로 다른 화면이 기록을 바꿨는지 알아본다.
 */
const SIDES = {
  kana: {
    name: "v1",
    deck: { newState, answer, restoreState, weakChars },
    total: KANA.length,
    weakLabel: "약한 글자",
    clearText: "글자 기록을 지울까요? 단어 기록은 그대로예요. 지운 기록은 되돌릴 수 없어요.",
    face(char) {
      const k = kanaOf(char);
      return { ko: k.ko, ro: k.ro, tips: [] };
    },
    state: null,
    lastStored: null,
  },
  words: {
    name: "words:v1",
    deck: createDeck(WORDS.map((w) => w.word)),
    total: WORDS.length,
    weakLabel: "약한 단어",
    clearText: "단어 기록을 지울까요? 글자 기록은 그대로예요. 지운 기록은 되돌릴 수 없어요.",
    face(word) {
      const w = wordOf(word);
      return { ko: readingOf(word), ro: `${w.meaning} · ${w.group}`, tips: tipsOf(word) };
    },
    state: null,
    lastStored: null,
  },
};
const SIDE_KEYS = new Set(Object.values(SIDES).map((side) => keyFor(side.name)));

const $ = (id) => document.getElementById(id);
const el = {
  modeKana: $("mode-kana"),
  modeWords: $("mode-words"),
  round: $("round"),
  score: $("score"),
  finished: $("finished"),
  warning: $("warning"),
  card: $("card"),
  kana: $("kana"),
  answer: $("answer"),
  ko: $("ko"),
  ro: $("ro"),
  tips: $("tips"),
  reveal: $("reveal"),
  back: $("back"),
  speak: $("speak"),
  speakNote: $("speak-note"),
  no: $("no"),
  yes: $("yes"),
  weak: $("weak"),
  weakCount: $("weak-count"),
  weakChips: $("weak-chips"),
  sheet: $("clear-sheet"),
  clearText: $("clear-text"),
};

const { storage, warning: openWarning } = openStorage(window);
const speaker = createSpeaker(window);
/** 지금 카드의 정답을 보고 있는지. 저장하지 않으므로 다시 열거나 쪽을 바꾸면 늘 앞면이다 */
let revealed = false;
/** 지금 보는 쪽: "kana" 또는 "words" */
let mode = loadMode();
setWarning(openWarning);
load(SIDES.kana);
load(SIDES.words);

/** 지금 보는 쪽 */
function current() {
  return SIDES[mode];
}

/** 마지막으로 본 쪽. 없거나 다른 값(깨진 값 포함)이면 경고 없이 글자 쪽이다 */
function loadMode() {
  const { value } = loadJson(storage, MODE, "kana");
  return value === "words" ? "words" : "kana";
}

/** 한 쪽의 저장된 기록을 읽는다. 없으면 새로 시작하고, 깨졌으면 원본을 따로 보관한 뒤 새로 시작한다 */
function load(side) {
  const { value, warning } = loadJson(storage, side.name, null);
  if (warning) setWarning(openWarning ?? warning);
  const loaded = value === null ? null : side.deck.restoreState(value);
  if (value !== null && loaded === null) {
    saveJson(storage, `corrupt:${side.name}`, value);
    setWarning(UNREADABLE);
  }
  if (loaded === null) {
    side.state = side.deck.newState(Math.random);
    save(side);
  } else {
    side.state = loaded;
    side.lastStored = JSON.stringify(loaded);
  }
}

function save(side) {
  if (saveJson(storage, side.name, side.state)) side.lastStored = JSON.stringify(side.state);
  else setWarning(SAVE_FAILED);
}

/**
 * 같은 폰에서 이 앱을 두 군데 열어 두었을 때(안드로이드의 Chrome 탭과 설치한 앱 등) 다른 쪽이 저장한 기록으로 맞춘다.
 * 맞추지 않으면 옛 기록을 든 쪽이 답할 때 새 기록(기록 지우기 포함)을 덮어쓴다. 글자·단어 기록을 모두 맞춘다.
 * 이 화면이 마지막으로 읽거나 저장한 것과 같으면 그대로 둔다(저장에 실패한 동안의 답도 지키려고).
 * 지금 보는 쪽의 기록이 바뀌었을 때만 앞면부터 다시 그린다.
 */
function syncFromStorage() {
  let changed = false;
  for (const side of Object.values(SIDES)) {
    const { value } = loadJson(storage, side.name, null);
    if (value === null) continue;
    const text = JSON.stringify(value);
    if (text === side.lastStored) continue;
    const saved = side.deck.restoreState(value);
    if (saved === null) continue;
    side.state = saved;
    side.lastStored = text;
    if (side === current()) changed = true;
  }
  if (!changed) return;
  revealed = false;
  setNote("");
  render();
}

function setWarning(text) {
  el.warning.textContent = text ?? "";
  el.warning.hidden = !text;
}

function setNote(text) {
  el.speakNote.textContent = text;
  el.speakNote.hidden = !text;
}

function render() {
  const side = current();
  const words = mode === "words";
  el.modeKana.setAttribute("aria-pressed", String(!words));
  el.modeWords.setAttribute("aria-pressed", String(words));
  const { char } = side.state.current;
  el.kana.textContent = char;
  el.kana.classList.toggle("two", !words && char.length > 1);
  el.kana.classList.toggle("word", words);
  if (words) el.kana.style.setProperty("--len", String([...char].length));
  else el.kana.style.removeProperty("--len");
  el.answer.classList.toggle("word", words);
  const face = revealed ? side.face(char) : null;
  el.ko.textContent = face ? face.ko : "";
  el.ro.textContent = face ? face.ro : "";
  el.tips.replaceChildren(...(face ? face.tips : []).map((line) => element("li", line)));
  el.tips.hidden = el.tips.children.length === 0;
  el.answer.hidden = !revealed;
  el.back.hidden = !revealed;
  el.reveal.hidden = revealed;
  el.round.textContent = `이번 바퀴 ${side.state.round.seen} / ${side.total}`;
  el.score.textContent = `알았어요 ${side.state.round.known} · 몰랐어요 ${side.state.round.missed}`;
  const done = side.state.finished;
  el.finished.textContent = done ? `한 바퀴 다 봤어요 · 알았어요 ${done.known} · 몰랐어요 ${done.missed}` : "";
  el.finished.hidden = !done;
  renderWeak();
}

/** 약한 글자나 단어: 수와, 최근에 몰랐던 것부터 두 줄까지. 나머지는 +n */
function renderWeak() {
  const side = current();
  const chars = side.deck.weakChars(side.state);
  el.weak.hidden = chars.length === 0;
  el.weakCount.textContent = `${side.weakLabel} ${chars.length}`;
  let count = Math.min(chars.length, CHIP_LIMIT);
  const draw = () => {
    const chips = chars.slice(0, count).map((c) => chip(c, "chip", "ja"));
    if (chars.length > count) chips.push(chip(`+${chars.length - count}`, "chip more"));
    el.weakChips.replaceChildren(...chips);
  };
  draw();
  while (count > 0 && rows(el.weakChips.children) > 2) {
    count -= 1;
    draw();
  }
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function chip(text, className, lang) {
  const span = element("span", text);
  span.className = className;
  if (lang) span.lang = lang;
  return span;
}

function rows(children) {
  return new Set([...children].map((c) => c.offsetTop)).size;
}

function reveal() {
  if (revealed) return;
  revealed = true;
  render();
}

function respond(knew) {
  if (!revealed) return;
  const side = current();
  side.state = side.deck.answer(side.state, knew, Math.random);
  save(side);
  revealed = false;
  setNote("");
  render();
  el.card.classList.remove("pop");
  void el.card.offsetWidth; // 같은 효과를 다시 보여 주려고 한 번 그리게 한다
  el.card.classList.add("pop");
}

/** 쪽을 바꾼다. 마지막으로 본 쪽을 적어 두고(적지 못해도 바꾼다), 그 쪽의 지금 카드를 앞면부터 보여 준다 */
function switchTo(next) {
  if (next === mode) return;
  mode = next;
  saveJson(storage, MODE, mode);
  revealed = false;
  setNote("");
  render();
}

el.modeKana.addEventListener("click", () => switchTo("kana"));
el.modeWords.addEventListener("click", () => switchTo("words"));
el.reveal.addEventListener("click", reveal);
el.card.addEventListener("click", reveal);
el.speak.addEventListener("click", () => setNote(speaker.speak(current().state.current.char)));
el.no.addEventListener("click", () => respond(false));
el.yes.addEventListener("click", () => respond(true));

document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || el.sheet.open) return;
  const press = e.key === " " || e.key === "Enter";
  // 포커스가 버튼에 있으면 스페이스·엔터는 그 버튼이 맡는다
  if (press && e.target instanceof HTMLButtonElement) return;
  if (!revealed && press) {
    e.preventDefault();
    reveal();
  } else if (revealed && e.key === "ArrowLeft") {
    respond(false);
  } else if (revealed && e.key === "ArrowRight") {
    respond(true);
  }
});

// 기록 지우기는 지금 보는 쪽만: 그 쪽의 기록과 깨진 원본 키만 지운다(규칙 R4)
$("clear-records").addEventListener("click", () => {
  el.clearText.textContent = current().clearText;
  el.sheet.showModal();
});
$("clear-cancel").addEventListener("click", () => el.sheet.close());
$("clear-confirm").addEventListener("click", () => {
  const side = current();
  removeMine(storage, side.name, `corrupt:${side.name}`);
  side.state = side.deck.newState(Math.random);
  revealed = false;
  setWarning(openWarning);
  setNote("");
  save(side);
  render();
  el.sheet.close();
});

// 화면 폭이 바뀌면(폰을 돌리면) 약한 칩이 두 줄에 맞게 다시 그린다
window.addEventListener("resize", renderWeak);

// 다른 화면이 기록을 저장하면 바로, 잠들어 있던 화면이면 다시 보일 때 맞춘다
window.addEventListener("storage", (e) => {
  if (e.key === null || SIDE_KEYS.has(e.key)) syncFromStorage();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") syncFromStorage();
});

render();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // 오프라인 보관을 못 해도 앱은 그대로 쓸 수 있다
  });
}
