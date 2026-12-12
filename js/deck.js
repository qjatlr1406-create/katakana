// 나오는 순서. 화면과 떨어진 순수 함수다. 무작위 함수 rng(Math.random과 같은 꼴)를 인자로 받는다.
// createDeck(목록)이 목록마다 같은 규칙의 함수들을 만든다. 글자 104자(katakana:v1)와 단어(katakana:words:v1)가 쓴다.
// 상태는 저장하는 모양 그대로다.
//   { version: 1, tick, lastShuffled, round: { no, seen, known, missed }, finished: null | { no, known, missed },
//     current: 카드, queue: 카드[], stats: { [항목]: { seen, known, missed, weak, weakRound, lastMissed } } }
// 카드는 { char, kind, round }이고, char 자리에는 목록의 항목(글자나 단어)이 들어간다. kind는 셋 중 하나다.
//   "round": 바퀴마다 목록의 항목이 한 번씩 나오는 카드
//   "extra": 약한 항목이 새 바퀴에 한 번 더 나오는 덤 카드
//   "again": [몰랐어요] 뒤 세 장 뒤에 다시 나오는 카드
import { KANA } from "./kana.js";

/** 다시 카드 앞에 끼는 카드 수 */
export const AGAIN_AFTER = 3;
/** 같은 바퀴에서 약한 항목 두 장 사이에 끼는 최소 카드 수(이보다 많아야 한다) */
export const EXTRA_GAP = 10;

const KINDS = ["round", "extra", "again"];

/** 목록(글자나 단어. 비어 있거나 겹치면 안 된다)에 쓸 나오는 순서 함수들을 만든다 */
export function createDeck(chars) {
  const CHARS = [...chars];
  const IN_LIST = new Set(CHARS);
  if (CHARS.length === 0 || IN_LIST.size !== CHARS.length) throw new Error("목록이 비어 있거나 겹친 항목이 있어요.");

  /** 처음 상태: 1번 바퀴를 섞고 첫 카드를 꺼낸다 */
  function newState(rng) {
    const s = {
      version: 1,
      tick: 0,
      lastShuffled: 0,
      round: { no: 1, seen: 0, known: 0, missed: 0 },
      finished: null,
      current: null,
      queue: [],
      stats: {},
    };
    appendRound(s, rng);
    s.current = s.queue.shift();
    return s;
  }

  /** 지금 카드에 답한다. 받은 상태는 바꾸지 않고 새 상태를 돌려준다. knew가 true면 알았어요 */
  function answer(state, knew, rng) {
    const s = structuredClone(state);
    s.finished = null;
    s.tick += 1;
    const card = s.current;
    const st = s.stats[card.char] || (s.stats[card.char] = { seen: 0, known: 0, missed: 0, weak: false, weakRound: 0, lastMissed: 0 });
    st.seen += 1;
    if (knew) st.known += 1;
    else st.missed += 1;
    if (card.kind === "round") {
      s.round.seen += 1;
      if (knew) s.round.known += 1;
      else s.round.missed += 1;
    }
    if (knew) {
      // 다시 카드는 연습으로만 친다. 약한 항목은 그 뒤 바퀴의 바퀴·덤 카드에서 알아야 빠진다.
      if (card.kind !== "again" && st.weak && card.round > st.weakRound) st.weak = false;
    } else {
      st.weak = true;
      st.weakRound = s.round.no;
      st.lastMissed = s.tick;
      if (s.queue.length < AGAIN_AFTER) appendRound(s, rng);
      insertAgain(s, { char: card.char, kind: "again", round: s.round.no }, rng);
    }
    if (s.queue.length === 0) appendRound(s, rng);
    s.current = s.queue.shift();
    if (s.current.kind !== "again" && s.current.round > s.round.no) {
      const { no, known, missed } = s.round;
      s.finished = { no, known, missed };
      s.round = { no: s.current.round, seen: 0, known: 0, missed: 0 };
    }
    return s;
  }

  /** 저장된 값이 상태 모양에 맞으면 그대로, 아니면 null. 고쳐 쓰지 않는다. 다른 목록의 기록도 null이다 */
  function restoreState(raw) {
    if (!isObject(raw) || raw.version !== 1) return null;
    if (!isCount(raw.tick) || !isCount(raw.lastShuffled, 1)) return null;
    const r = raw.round;
    if (!isObject(r) || !isCount(r.no, 1) || !isCount(r.seen) || !isCount(r.known) || !isCount(r.missed)) return null;
    const f = raw.finished;
    if (f !== null && !(isObject(f) && isCount(f.no) && isCount(f.known) && isCount(f.missed))) return null;
    if (!isCard(raw.current) || !Array.isArray(raw.queue) || !raw.queue.every(isCard)) return null;
    if (!isObject(raw.stats)) return null;
    if (!Object.keys(raw.stats).every((char) => IN_LIST.has(char) && isStat(raw.stats[char]))) return null;
    return raw;
  }

  /** 약한 항목들. 최근에 몰랐던 것부터 */
  function weakChars(state) {
    return Object.keys(state.stats)
      .filter((char) => state.stats[char].weak)
      .sort((a, b) => state.stats[b].lastMissed - state.stats[a].lastMissed);
  }

  /** 다음 바퀴(lastShuffled + 1)를 섞어 남은 순서 끝에 붙인다 */
  function appendRound(s, rng) {
    const no = s.lastShuffled + 1;
    const list = CHARS.map((char) => ({ char, kind: "round", round: no }));
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    // 약한 항목은 덤 카드를 한 장 더 받는다. 바퀴 카드와 EXTRA_GAP장보다 많이 떨어진 자리 중에서 고른다.
    // (나중에 넣는 카드는 이미 넣은 두 장 사이를 넓히기만 하므로 앞의 간격이 줄지 않는다.)
    for (const char of CHARS) {
      if (!s.stats[char]?.weak) continue;
      const at = list.findIndex((c) => c.char === char);
      const before = Math.max(0, at - EXTRA_GAP); // 0 … at-EXTRA_GAP-1
      const after = Math.max(0, list.length - at - EXTRA_GAP - 1); // at+EXTRA_GAP+2 … 끝
      const k = Math.floor(rng() * (before + after));
      list.splice(k < before ? k : at + EXTRA_GAP + 2 + (k - before), 0, { char, kind: "extra", round: no });
    }
    // 바퀴 경계에서 같은 항목이 연달아 나오지 않게, 첫 카드를 규칙이 다 지켜지는 가장 앞의 카드와 바꾼다.
    const prev = s.queue.length > 0 ? s.queue[s.queue.length - 1] : s.current;
    if (prev && list[0].char === prev.char) {
      for (let j = 1; j < list.length; j += 1) {
        [list[0], list[j]] = [list[j], list[0]];
        if (fits(list, prev.char)) break;
        [list[0], list[j]] = [list[j], list[0]];
      }
    }
    s.queue.push(...list);
    s.lastShuffled = no;
  }

  /** 다시 카드를 AGAIN_AFTER장 뒤에 넣는다. 앞이나 뒤가 같은 항목이면 한 칸씩 뒤로 민다 */
  function insertAgain(s, card, rng) {
    let at = AGAIN_AFTER;
    while (s.queue[at - 1]?.char === card.char || s.queue[at]?.char === card.char) {
      at += 1;
      if (at > s.queue.length) appendRound(s, rng);
    }
    s.queue.splice(at, 0, card);
  }

  function isCard(c) {
    return isObject(c) && IN_LIST.has(c.char) && KINDS.includes(c.kind) && isCount(c.round, 1);
  }

  return { newState, answer, restoreState, weakChars };
}

/** 글자 104자의 순서 함수들. 1차부터 써 온 이름 그대로 내보낸다 */
export const { newState, answer, restoreState, weakChars } = createDeck(KANA.map((k) => k.char));

/** 첫 카드가 앞 항목과 다르고, 같은 항목 두 장 사이에 EXTRA_GAP장보다 많이 끼어 있는지 */
function fits(list, prevChar) {
  if (list[0].char === prevChar) return false;
  const last = new Map();
  for (let i = 0; i < list.length; i += 1) {
    const char = list[i].char;
    if (last.has(char) && i - last.get(char) - 1 <= EXTRA_GAP) return false;
    last.set(char, i);
  }
  return true;
}

function isObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isCount(n, min = 0) {
  return Number.isInteger(n) && n >= min;
}

function isStat(v) {
  return (
    isObject(v) &&
    isCount(v.seen) &&
    isCount(v.known) &&
    isCount(v.missed) &&
    isCount(v.weakRound) &&
    isCount(v.lastMissed) &&
    typeof v.weak === "boolean"
  );
}
