// 여행 단어 카드: 단어 목록(가타카나 84 + 히라가나 49)과 읽는 법(한글)·읽는 법 도움.
// 읽는 법은 손으로 적지 않고 1차 글자 표(js/kana.js)의 한글을 이어 붙여 만든다. 규칙은 설계 문서
// (docs/superpowers/specs/2026-12-12-katakana-words-design.md)의 '읽는 법' 그대로다.
// 단어 기록은 단어 자체를 키로 쓰므로, 단어를 바꾸거나 빼면 그 단어의 기록이 끊긴다.
import { kanaOf } from "./kana.js";

export const GROUPS = Object.freeze(["먹을 것", "마실 것", "가게", "교통·숙소", "표지판", "자주 보는 말"]);

// [묶음, [[단어, 뜻], …]]. 가타카나 묶음 다섯 다음에 히라가나 묶음이 온다.
const LIST = [
  ["먹을 것", [
    ["ラーメン", "라멘"], ["カレー", "카레"], ["ライス", "밥"], ["パン", "빵"], ["サラダ", "샐러드"],
    ["スープ", "수프"], ["ステーキ", "스테이크"], ["ハンバーガー", "햄버거"], ["ハンバーグ", "함박스테이크"],
    ["ピザ", "피자"], ["パスタ", "파스타"], ["チキン", "치킨"], ["ポテト", "감자튀김"], ["サンドイッチ", "샌드위치"],
    ["ケーキ", "케이크"], ["プリン", "푸딩"], ["ソフトクリーム", "소프트아이스크림"], ["チーズ", "치즈"],
    ["メニュー", "메뉴"], ["セット", "세트"], ["ランチ", "점심"], ["トッピング", "토핑"], ["デザート", "디저트"],
    ["バリカタ", "라멘 면 아주 꼬들하게"], ["チャーシュー", "차슈"], ["ラストオーダー", "마지막 주문"],
  ]],
  ["마실 것", [
    ["コーヒー", "커피"], ["カフェラテ", "카페라테"], ["ミルク", "우유"], ["ジュース", "주스"], ["コーラ", "콜라"],
    ["ビール", "맥주"], ["ハイボール", "하이볼"], ["レモンサワー", "레몬사와"], ["ワイン", "와인"],
    ["ウイスキー", "위스키"], ["カクテル", "칵테일"], ["ドリンク", "음료"], ["ソフトドリンク", "술 아닌 음료"],
    ["ホット", "따뜻한 것"], ["アイス", "차가운 것·아이스크림"], ["ノンアルコール", "무알코올"],
    ["ミネラルウォーター", "생수"],
  ]],
  ["가게", [
    ["コンビニ", "편의점"], ["スーパー", "슈퍼마켓"], ["デパート", "백화점"], ["ドラッグストア", "약·화장품 가게"],
    ["レジ", "계산대"], ["セール", "세일"], ["レシート", "영수증"], ["ポイントカード", "포인트 카드"],
    ["クレジットカード", "신용카드"], ["テイクアウト", "포장"], ["イートイン", "가게 안에서 먹기"],
    ["タックスフリー", "면세"], ["サイズ", "사이즈"], ["ショッピングモール", "쇼핑몰"], ["クーポン", "쿠폰"],
    ["ドン・キホーテ", "돈키호테"], ["ユニクロ", "유니클로"],
  ]],
  ["교통·숙소", [
    ["ホテル", "호텔"], ["チェックイン", "체크인"], ["チェックアウト", "체크아웃"], ["フロント", "안내 데스크"],
    ["パスポート", "여권"], ["タクシー", "택시"], ["バス", "버스"], ["ターミナル", "터미널"], ["ホーム", "승강장"],
    ["チケット", "표"], ["ゲート", "출입구"],
  ]],
  ["표지판", [
    ["トイレ", "화장실"], ["エレベーター", "엘리베이터"], ["エスカレーター", "에스컬레이터"],
    ["コインロッカー", "짐 보관함"], ["インフォメーション", "안내소"], ["エントランス", "입구"], ["フロア", "층"],
    ["タワー", "타워"], ["ビル", "빌딩"], ["ゴミ", "쓰레기"], ["ペットボトル", "페트병"], ["タバコ", "담배"],
    ["オープン", "개장"],
  ]],
  // 히라가나 단어
  ["먹을 것", [
    ["うどん", "우동"], ["そば", "메밀국수"], ["すし", "초밥"], ["さしみ", "회"], ["おにぎり", "주먹밥"],
    ["からあげ", "닭튀김"], ["やきとり", "닭꼬치"], ["てんぷら", "튀김"], ["たこやき", "문어빵"], ["やきそば", "볶음국수"],
    ["おこのみやき", "오코노미야키"], ["おでん", "어묵탕"], ["とんかつ", "돈가스"], ["ごはん", "밥"], ["たまご", "달걀"],
    ["ねぎ", "파"], ["わさび", "고추냉이"], ["からし", "겨자"], ["みそ", "된장"], ["しょうゆ", "간장"],
    ["とんこつ", "돼지뼈 국물"], ["ちゃんぽん", "짬뽕"], ["もつなべ", "곱창전골"], ["めんたいこ", "명란젓"],
    ["ぎょうざ", "군만두"], ["いちご", "딸기"], ["もち", "떡"], ["だんご", "경단"], ["かため", "(라멘 면) 꼬들하게"],
    ["ふつう", "보통"], ["おおもり", "곱빼기"],
  ]],
  ["마실 것", [["おちゃ", "차"]]],
  ["자주 보는 말", [
    ["いらっしゃいませ", "어서 오세요"], ["ありがとう", "고마워요"], ["すみません", "저기요·죄송해요"],
    ["ください", "주세요"], ["おねがいします", "부탁해요"], ["これ", "이것"], ["いくら", "얼마"], ["はい", "네"],
    ["いいえ", "아니요"], ["おいしい", "맛있어요"], ["おすすめ", "추천 메뉴"], ["おかわり", "한 그릇 더"],
    ["おしぼり", "물수건"], ["おまかせ", "주방장 추천대로"], ["おみやげ", "기념품"], ["ふくろ", "봉투"],
  ]],
  ["표지판", [["ゆ", "목욕탕·온천"]]],
];

export const WORDS = Object.freeze(
  LIST.flatMap(([group, items]) => items.map(([word, meaning]) => Object.freeze({ word, meaning, group }))),
);

const BY_WORD = new Map(WORDS.map((w) => [w.word, w]));

/** 단어로 목록의 항목을 찾는다. 없는 단어면 undefined */
export function wordOf(word) {
  return BY_WORD.get(word);
}

/** 외래어용 작은 글자가 붙은 두 글자. 앞 글자와 한 소리로 읽는다(글자 표에는 없다). フ를 '후'로 배우므로 フェ는 '훼'다 */
const COMBOS = new Map(
  Object.entries({
    ファ: ["화", "fa"], フィ: ["휘", "fi"], フェ: ["훼", "fe"], フォ: ["훠", "fo"],
    ティ: ["티", "ti"], ディ: ["디", "di"], トゥ: ["투", "tu"], ドゥ: ["두", "du"],
    ウィ: ["위", "wi"], ウェ: ["웨", "we"], ウォ: ["워", "wo"],
    チェ: ["체", "che"], シェ: ["셰", "she"], ジェ: ["제", "je"],
  }).map(([kana, [ko, ro]]) => [kana, { ko, ro }]),
);

const KATAKANA = /^[ァ-ヶ・ー]+$/; // 가타카나와 ・ ー
const HIRAGANA = /^[ぁ-ゖ]+$/;
const FINAL_N = 4; // 받침 ㄴ
const FINAL_S = 19; // 받침 ㅅ

/** 히라가나를 같은 소리의 가타카나로 바꾼다(ぁ U+3041 ~ ゖ U+3096에 0x60을 더한다) */
function toKatakana(text) {
  return text.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

/** 받침 없는 한글 음절 하나에 받침을 더한다. 더할 수 없으면 null */
function withFinal(syllable, final) {
  const code = syllable.charCodeAt(0) - 0xac00;
  if (syllable.length !== 1 || code < 0 || code >= 11172 || code % 28 !== 0) return null;
  return String.fromCharCode(0xac00 + code + final);
}

/**
 * 단어를 앞에서부터 읽는다. 돌려주는 것: { hiragana, katakana, parts: 한글 조각들, tips: 도움 줄(처음 나온 차례, 한 번씩) }
 * 읽을 수 없는 꼴(맨 앞의 ン·ッ·ー, ー 뒤의 ン, 끝의 ッ, 표에 없는 글자, 섞인 글자)이면 Error를 던진다.
 */
function parse(word) {
  const fail = () => {
    throw new Error(`읽는 법을 만들 수 없는 단어: ${word}`);
  };
  const hiragana = HIRAGANA.test(word);
  if (!hiragana && !KATAKANA.test(word)) fail();
  const katakana = hiragana ? toKatakana(word) : word;
  const chars = [...katakana];
  const shown = [...word]; // 도움 줄에는 원래 글자(히라가나 단어면 っ, ん, う)를 적는다
  const parts = [];
  const tips = [];
  /** 바로 앞 조각: "syllable"(받침 없는 음절) | "final"(받침을 더한 음절) | "long"(-) | "space"( ) | null(맨 앞) */
  let last = null;
  let lastRo = "";
  const tip = (line) => {
    if (!tips.includes(line)) tips.push(line);
  };
  const syllable = ({ ko, ro }) => {
    parts.push(ko);
    last = "syllable";
    lastRo = ro;
  };
  const addFinal = (final) => {
    if (last !== "syllable") fail();
    parts[parts.length - 1] = withFinal(parts[parts.length - 1], final) ?? fail();
    last = "final";
  };
  /** i 자리에서 음절이 시작하는지(ン·ッ·ー·・가 아닌, 표에 있는 글자) */
  const startsSyllable = (i) => i < chars.length && chars[i] !== "ン" && kanaOf(chars[i]) !== undefined;

  for (let i = 0; i < chars.length; i += 1) {
    const c = chars[i];
    const two = i + 1 < chars.length ? c + chars[i + 1] : "";
    if (two && (kanaOf(two) || COMBOS.has(two))) {
      const pair = kanaOf(two) ?? COMBOS.get(two);
      syllable(pair);
      if (COMBOS.has(two)) tip(`${shown[i]}${shown[i + 1]} ${pair.ko}: 작은 ${shown[i + 1]}는 앞 글자에 붙여 한 소리로 읽어요`);
      i += 1;
    } else if (c === "ー") {
      if (last !== "syllable") fail();
      parts.push("-");
      last = "long";
      tip("ー 앞 소리를 길게 읽어요");
    } else if (c === "ッ") {
      if (!startsSyllable(i + 1)) fail();
      addFinal(FINAL_S);
      tip(`${shown[i]} 작은 ${hiragana ? "つ" : "ツ"}는 다음 소리 앞에서 잠깐 멈춰요(받침 ㅅ)`);
    } else if (c === "ン") {
      addFinal(FINAL_N);
      tip(`${shown[i]} 단어 안에서는 앞 글자의 받침(ㄴ)이에요`);
    } else if (hiragana && c === "ウ" && last === "syllable" && /[ou]$/.test(lastRo)) {
      parts.push("-");
      last = "long";
      tip(`${shown[i]} 오·우 소리 뒤의 ${shown[i]}는 앞 소리를 길게 읽어요`);
    } else if (kanaOf(c)) {
      syllable(kanaOf(c));
    } else if (c === "・") {
      if (last === null || last === "space" || i === chars.length - 1) fail();
      parts.push(" ");
      last = "space";
      tip("・ 단어 사이를 띄어 읽어요");
    } else {
      fail();
    }
  }
  return { hiragana, katakana, parts, tips };
}

/** 한글 읽는 법(コーヒー → 코-히-). 읽을 수 없는 단어면 Error를 던진다 */
export function readingOf(word) {
  return parse(word).parts.join("");
}

/** 읽는 법 도움 줄. 그 단어에 든 것만, 처음 나온 차례로 한 번씩. 히라가나 단어는 가타카나 철자 줄이 맨 앞이다 */
export function tipsOf(word) {
  const { hiragana, katakana, tips } = parse(word);
  return hiragana ? [`히라가나 단어예요 · 가타카나로 쓰면 ${katakana}`, ...tips] : tips;
}
