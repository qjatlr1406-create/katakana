// 카드 화면: 글자 → [정답 보기] → 소리 듣기 → 알았어요/몰랐어요.
// 저장은 js/storage.js로만 한다(CLAUDE.md 규칙 R3·R4). 나오는 순서는 js/deck.js, 소리는 js/speech.js가 맡는다.
import { openStorage, loadJson, saveJson, clearMine, keyFor } from "./storage.js";
import { KANA, kanaOf } from "./kana.js";
import { newState, answer, restoreState, weakChars } from "./deck.js";
import { createSpeaker } from "./speech.js";

const UNREADABLE = "저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요.";
const SAVE_FAILED = "기록을 저장하지 못했어요.";
/** 약한 글자 칩을 처음에 몇 개까지 그려 볼지. 두 줄을 넘으면 뒤에서부터 줄인다 */
const CHIP_LIMIT = 24;

const $ = (id) => document.getElementById(id);
const el = {
  round: $("round"),
  score: $("score"),
  finished: $("finished"),
  warning: $("warning"),
  card: $("card"),
  kana: $("kana"),
  answer: $("answer"),
  ko: $("ko"),
  ro: $("ro"),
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
};

const { storage, warning: openWarning } = openStorage(window);
const speaker = createSpeaker(window);
/** 지금 카드의 정답을 보고 있는지. 저장하지 않으므로 다시 열면 늘 앞면이다 */
let revealed = false;
/** 이 화면이 마지막으로 읽거나 저장한 기록(JSON 글). 다른 화면이 기록을 바꿨는지 알아보는 데 쓴다 */
let lastStored = null;
let state = load();

/** 저장된 기록을 읽는다. 없으면 새로 시작하고, 깨졌으면 원본을 따로 보관한 뒤 새로 시작한다 */
function load() {
  const { value, warning } = loadJson(storage, "v1", null);
  setWarning(openWarning ?? warning);
  let loaded = value === null ? null : restoreState(value);
  if (value !== null && loaded === null) {
    saveJson(storage, "corrupt:v1", value);
    setWarning(UNREADABLE);
  }
  if (loaded === null) {
    loaded = newState(Math.random);
    save(loaded);
  } else {
    lastStored = JSON.stringify(loaded);
  }
  return loaded;
}

function save(s) {
  if (saveJson(storage, "v1", s)) lastStored = JSON.stringify(s);
  else setWarning(SAVE_FAILED);
}

/**
 * 같은 폰에서 이 앱을 두 군데 열어 두었을 때(안드로이드의 Chrome 탭과 설치한 앱 등) 다른 쪽이 저장한 기록으로 맞춘다.
 * 맞추지 않으면 옛 기록을 든 쪽이 답할 때 새 기록(기록 지우기 포함)을 덮어쓴다.
 * 이 화면이 마지막으로 읽거나 저장한 것과 같으면 그대로 둔다(저장에 실패한 동안의 답도 지키려고).
 */
function syncFromStorage() {
  const { value } = loadJson(storage, "v1", null);
  if (value === null) return;
  const text = JSON.stringify(value);
  if (text === lastStored) return;
  const saved = restoreState(value);
  if (saved === null) return;
  state = saved;
  lastStored = text;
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
  const { char } = state.current;
  const k = kanaOf(char);
  el.kana.textContent = char;
  el.kana.classList.toggle("two", char.length > 1);
  el.ko.textContent = revealed ? k.ko : "";
  el.ro.textContent = revealed ? k.ro : "";
  el.answer.hidden = !revealed;
  el.back.hidden = !revealed;
  el.reveal.hidden = revealed;
  el.round.textContent = `이번 바퀴 ${state.round.seen} / ${KANA.length}`;
  el.score.textContent = `알았어요 ${state.round.known} · 몰랐어요 ${state.round.missed}`;
  const done = state.finished;
  el.finished.textContent = done ? `한 바퀴 다 봤어요 · 알았어요 ${done.known} · 몰랐어요 ${done.missed}` : "";
  el.finished.hidden = !done;
  renderWeak();
}

/** 약한 글자: 수와, 최근에 몰랐던 글자부터 두 줄까지. 나머지는 +n */
function renderWeak() {
  const chars = weakChars(state);
  el.weak.hidden = chars.length === 0;
  el.weakCount.textContent = `약한 글자 ${chars.length}`;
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

function chip(text, className, lang) {
  const span = document.createElement("span");
  span.className = className;
  if (lang) span.lang = lang;
  span.textContent = text;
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
  state = answer(state, knew, Math.random);
  save(state);
  revealed = false;
  setNote("");
  render();
  el.card.classList.remove("pop");
  void el.card.offsetWidth; // 같은 효과를 다시 보여 주려고 한 번 그리게 한다
  el.card.classList.add("pop");
}

el.reveal.addEventListener("click", reveal);
el.card.addEventListener("click", reveal);
el.speak.addEventListener("click", () => setNote(speaker.speak(state.current.char)));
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

$("clear-records").addEventListener("click", () => el.sheet.showModal());
$("clear-cancel").addEventListener("click", () => el.sheet.close());
$("clear-confirm").addEventListener("click", () => {
  clearMine(storage);
  state = newState(Math.random);
  revealed = false;
  setWarning(openWarning);
  setNote("");
  save(state);
  render();
  el.sheet.close();
});

// 화면 폭이 바뀌면(폰을 돌리면) 약한 글자 칩이 두 줄에 맞게 다시 그린다
window.addEventListener("resize", renderWeak);

// 다른 화면이 기록을 저장하면 바로, 잠들어 있던 화면이면 다시 보일 때 맞춘다
window.addEventListener("storage", (e) => {
  if (e.key === null || e.key === keyFor("v1")) syncFromStorage();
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
