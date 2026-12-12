import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_SOUND, NO_JA_VOICE, createSpeaker } from "../js/speech.js";

/** 가짜 창. win.voices는 getVoices가 돌려줄 목록, win.calls는 부른 순서, win.spoken은 speak에 넘긴 말 */
function fakeWindow(voices = []) {
  const win = { calls: [], spoken: [], voices };
  win.speechSynthesis = {
    speaking: false,
    pending: false,
    onvoiceschanged: null,
    getVoices: () => win.voices,
    cancel: () => win.calls.push("cancel"),
    speak: (u) => {
      win.calls.push("speak");
      win.spoken.push(u);
    },
  };
  win.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  return win;
}
const lastSpoken = (win) => win.spoken[win.spoken.length - 1];
const EN = { lang: "en-US", name: "Samantha" };
const JA = { lang: "ja-JP", name: "Kyoko" };

test("speaks the text in Japanese at rate 0.8", () => {
  const win = fakeWindow([JA]);
  const note = createSpeaker(win).speak("キャ");
  // 아무 소리도 없을 때는 멈추기(cancel)를 부르지 않는다. 아이폰은 멈추기 바로 뒤의 소리를 삼킬 때가 있다.
  assert.deepEqual(win.calls, ["speak"]);
  const u = lastSpoken(win);
  assert.deepEqual([u.text, u.lang, u.rate], ["キャ", "ja-JP", 0.8]);
  assert.equal(note, "");
});

test("stops a sound that is still playing or waiting before speaking", () => {
  for (const busy of ["speaking", "pending"]) {
    const win = fakeWindow([JA]);
    win.speechSynthesis[busy] = true;
    createSpeaker(win).speak("ア");
    assert.deepEqual(win.calls, ["cancel", "speak"], busy);
  }
});

test("uses a Japanese voice when the phone has one", () => {
  const win = fakeWindow([EN, JA]);
  createSpeaker(win).speak("ア");
  assert.equal(lastSpoken(win).voice, JA);
});

test("warns when the phone lists voices but none is Japanese", () => {
  const win = fakeWindow([EN]);
  assert.equal(createSpeaker(win).speak("ア"), NO_JA_VOICE);
  assert.deepEqual(win.calls, ["speak"]);
  assert.equal(lastSpoken(win).voice, undefined);
});

test("picks up a Japanese voice that arrives later", () => {
  const win = fakeWindow([]);
  const speaker = createSpeaker(win);
  assert.equal(speaker.speak("ア"), "");
  assert.equal(lastSpoken(win).voice, undefined);
  const late = { lang: "ja_JP", name: "late" };
  win.voices = [late];
  win.speechSynthesis.onvoiceschanged?.();
  assert.equal(speaker.speak("ア"), "");
  assert.equal(lastSpoken(win).voice, late);
});

test("says sound is not possible when the browser has no speech", () => {
  assert.equal(createSpeaker({}).speak("ア"), NO_SOUND);
  const win = fakeWindow([JA]);
  delete win.SpeechSynthesisUtterance;
  assert.equal(createSpeaker(win).speak("ア"), NO_SOUND);
  assert.deepEqual(win.calls, []);
});

test("says sound is not possible instead of throwing when speaking fails", () => {
  const win = fakeWindow([JA]);
  win.speechSynthesis.speak = () => {
    throw new Error("not allowed");
  };
  assert.equal(createSpeaker(win).speak("ア"), NO_SOUND);
  const broken = fakeWindow([JA]);
  broken.speechSynthesis.getVoices = () => {
    throw new Error("no voices");
  };
  const speaker = createSpeaker(broken);
  assert.equal(speaker.speak("ア"), NO_SOUND);
});
