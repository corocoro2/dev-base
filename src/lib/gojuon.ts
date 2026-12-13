// 索引の五十音：読み（ひらがな）の最初の文字から行（あ行・か行…）を決める

const ROWS: [string, string][] = [
  ["あ", "ぁあぃいぅうゔぇえぉお"],
  ["か", "かがきぎくぐけげこご"],
  ["さ", "さざしじすずせぜそぞ"],
  ["た", "ただちぢっつづてでとど"],
  ["な", "なにぬねの"],
  ["は", "はばぱひびぴふぶぷへべぺほぼぽ"],
  ["ま", "まみむめも"],
  ["や", "ゃやゅゆょよ"],
  ["ら", "らりるれろ"],
  ["わ", "ゎわゐゑをん"],
];

/** 読みの行（「あ」「か」…）。ひらがなで始まらないときは「他」 */
export function rowOf(reading: string): string {
  const head = reading.charAt(0);
  return ROWS.find(([, chars]) => chars.includes(head))?.[0] ?? "他";
}

const collator = new Intl.Collator("ja");

/** 読みの五十音順に並べ、行ごとにまとめる（行は あ→わ の順） */
export function byGojuon<T extends { reading: string }>(xs: T[]): [string, T[]][] {
  const sorted = [...xs].sort((a, b) => collator.compare(a.reading, b.reading));
  const out = new Map<string, T[]>();
  for (const [row] of ROWS) out.set(row, []);
  out.set("他", []);
  for (const x of sorted) out.get(rowOf(x.reading))?.push(x);
  return [...out].filter(([, list]) => list.length > 0);
}
