// 브라우저 저장소(localStorage) 읽기·쓰기. 저장소 객체를 인자로 받아 테스트할 수 있게 한다.
// 규칙 R3: 키는 모두 "<앱 이름>:"로 시작한다. 규칙 R4: 지울 때는 이 앱의 키만 지운다(저장소 전체 지우기는 쓰지 않는다).
// 같은 주소(qjatlr1406-create.github.io) 아래의 다른 앱과 저장소를 같이 쓰기 때문이다.

const READ_FAIL = "브라우저 저장소를 쓸 수 없어요. 기록이 저장되지 않을 수 있어요.";
const CORRUPT = "저장된 기록을 읽지 못했어요. 원본은 따로 보관해 두었어요.";
const BLOCKED = "이 브라우저가 저장을 막고 있어요. 지금 기록은 앱을 닫으면 사라져요.";

/** app-name.js가 정한 앱 이름. 없거나 모양이 틀리면 다른 앱과 키가 겹칠 수 있으니 바로 멈춘다. */
export function appName() {
  const name = globalThis.APP_NAME;
  if (typeof name !== "string" || !/^[a-z0-9-]+$/.test(name)) {
    throw new Error("APP_NAME이 없어요. index.html에서 app-name.js를 먼저 불러야 해요.");
  }
  return name;
}

export function keyFor(name) {
  return `${appName()}:${name}`;
}

export function loadJson(storage, name, fallback) {
  const key = keyFor(name);
  let raw;
  try {
    raw = storage.getItem(key);
  } catch {
    return { value: fallback, warning: READ_FAIL };
  }
  if (raw === null) return { value: fallback, warning: null };
  try {
    return { value: JSON.parse(raw), warning: null };
  } catch {
    try {
      storage.setItem(keyFor(`corrupt:${name}`), raw);
    } catch {
      // 보관도 못 하면 원본은 원래 키에 그대로 남아 있다(다음 저장 전까지)
    }
    return { value: fallback, warning: CORRUPT };
  }
}

export function saveJson(storage, name, value) {
  try {
    storage.setItem(keyFor(name), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** 이 앱의 키만 지우고 지운 개수를 돌려준다. 지우는 동안 순번이 당겨지므로 먼저 다 모은 뒤 지운다. */
export function clearMine(storage) {
  const prefix = keyFor("");
  const mine = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k !== null && k.startsWith(prefix)) mine.push(k);
  }
  for (const k of mine) storage.removeItem(k);
  return mine.length;
}

/** 브라우저가 저장을 막았을 때 쓰는 임시 저장소(앱을 닫으면 사라짐) */
function memoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

/** window.localStorage를 꺼낸다. 꺼내는 것조차 막혀 있으면(사이트 데이터 차단) 임시 저장소와 경고를 돌려준다. */
export function openStorage(win) {
  try {
    const storage = win.localStorage;
    if (!storage) throw new Error("no localStorage");
    return { storage, warning: null };
  } catch {
    return { storage: memoryStorage(), warning: BLOCKED };
  }
}

/**
 * 이 앱 키 중 이름을 받은 것만 지우고 지운 개수를 돌려준다(규칙 R4: 다른 앱 키와 저장소 전체는 건드리지 않는다).
 * 글자·단어 기록을 한쪽만 지울 때 쓴다. 지우지 못한 키는 그대로 두고 다음 키로 넘어간다.
 */
export function removeMine(storage, ...names) {
  let removed = 0;
  for (const name of names) {
    const key = keyFor(name);
    try {
      if (storage.getItem(key) === null) continue;
      storage.removeItem(key);
      removed += 1;
    } catch {
      // 지우지 못한 키는 그대로 남는다
    }
  }
  return removed;
}
