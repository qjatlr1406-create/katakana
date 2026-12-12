// 앱 틀의 데모 화면. 새 앱을 만들면 이 파일을 그 앱의 화면 코드로 바꾼다.
// 저장은 js/storage.js의 loadJson·saveJson·clearMine으로만 한다(CLAUDE.md 규칙 R3·R4).
import { openStorage, loadJson, saveJson, clearMine } from "./storage.js";

const { storage, warning: openWarning } = openStorage(window);
const loaded = loadJson(storage, "demo", { count: 0 });
let count = Number.isInteger(loaded.value?.count) ? loaded.value.count : 0;

const $ = (id) => document.getElementById(id);
const tap = $("tap");
const sheet = $("clear-sheet");
const warningLine = $("warning");

function showWarning(text) {
  if (!text) return;
  warningLine.textContent = text;
  warningLine.hidden = false;
}

function render() {
  tap.textContent = `눌러 보기 (${count})`;
}

tap.addEventListener("click", () => {
  count += 1;
  if (!saveJson(storage, "demo", { count })) showWarning("기록을 저장하지 못했어요.");
  render();
});

$("clear-records").addEventListener("click", () => sheet.showModal());
$("clear-cancel").addEventListener("click", () => sheet.close());
$("clear-confirm").addEventListener("click", () => {
  clearMine(storage);
  count = 0;
  render();
  sheet.close();
});

showWarning(openWarning ?? loaded.warning);
render();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // 오프라인 보관을 못 해도 앱은 그대로 쓸 수 있다
  });
}
