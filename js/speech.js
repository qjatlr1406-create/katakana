// 소리 듣기. 폰에 들어 있는 음성(Web Speech API)으로 글자를 일본어로 읽는다.
// 창 객체를 인자로 받아서 시험할 수 있다. speak는 화면에 띄울 안내를 돌려준다(문제없으면 "").
export const NO_SOUND = "이 폰에서는 소리를 낼 수 없어요";
export const NO_JA_VOICE = "일본어 음성이 없어 소리가 어색할 수 있어요";

const JAPANESE = /^ja([-_]|$)/i;

export function createSpeaker(win) {
  const synth = win.speechSynthesis;
  const Utterance = win.SpeechSynthesisUtterance;
  if (!synth || typeof Utterance !== "function") return { speak: () => NO_SOUND };

  let voiceCount = 0;
  let japanese = null;
  const readVoices = () => {
    const list = synth.getVoices() || [];
    voiceCount = list.length;
    japanese = list.find((v) => JAPANESE.test(v.lang || "")) || null;
  };
  // 음성 목록은 처음에 비어 있다가 나중에 채워지는 폰이 많다. 그래서 바뀔 때마다, 그리고 누를 때마다 다시 읽는다.
  try {
    readVoices();
    synth.onvoiceschanged = () => {
      try {
        readVoices();
      } catch {
        // 누를 때 다시 읽는다
      }
    };
  } catch {
    // 누를 때 다시 읽는다
  }

  return {
    speak(text) {
      try {
        readVoices();
        // 앞 소리가 아직 나고 있을 때만 멈춘다. 아이폰은 멈추기 바로 뒤에 낸 소리를 삼킬 때가 있다.
        if (synth.speaking || synth.pending) synth.cancel();
        const u = new Utterance(text);
        u.lang = "ja-JP";
        u.rate = 0.8;
        if (japanese) u.voice = japanese;
        synth.speak(u);
        return voiceCount > 0 && !japanese ? NO_JA_VOICE : "";
      } catch {
        return NO_SOUND;
      }
    },
  };
}
