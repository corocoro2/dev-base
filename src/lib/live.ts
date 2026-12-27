// 見本を触ったときの言葉の決まり（scripts/live.ts が使う）。画面に触らない部分だけを置く

/** 押すとその場で終わるボタンの、終わったあとの言葉。上から順に見る。次のページへ進むものは空 */
const DONE: [RegExp, string][] = [
  [/見る$|開く|行く$|進む|聞く$|次へ|使って|読む$|戻る/, ""],
  [/フォロー/, "フォローしました"],
  [/保存/, "保存しました"],
  [/コピー|写す|分け合う/, "コピーしました"],
  [/削除|捨て|消す/, "消しました"],
  [/送/, "送りました"],
  [/予約|席|会いに/, "予約しました"],
  [/申し込|申込/, "申し込みました"],
  [/買|かご|たのむ|頼|届け|贈る|焼く/, "注文しました"],
  [/受け取/, "受け付けました"],
  [/探す|さがす|調べ|検索/, "探しました"],
  [/選ぶ|えらぶ|にする$/, "選びました"],
  [/入る|入れて|あけて?|ログイン|続ける|確かめる|くぐる|仕事を始める/, "入れました"],
  [/足す|作る|入れる/, "足しました"],
  [/つなぎ直|もう一度/, "つながりました"],
  [/出す$|貼る|まわす|流す|灯|暗く|入れかえ|手をかす/, "できました"],
];
export function doneWord(label: string): string {
  return DONE.find(([re]) => re.test(label))?.[1] ?? "";
}

const short = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > 18 ? `${t.slice(0, 17)}…` : t;
};
/** 押したものの名前。長いカードでは見出しだけを使う */
export function linkWord(el: Element): string {
  const own = el.getAttribute("aria-label");
  if (own) return short(own);
  const text = [...el.childNodes]
    .map((n) => (n.nodeName === "svg" ? "" : (n.textContent ?? "")))
    .join("");
  if (text.trim().length <= 18) return short(text);
  return short(el.querySelector("h2, h3, h4, b, strong")?.textContent || text);
}

/** 組んだページの中で、リンクの言葉から行き先の区画を決める（値は見本IDの頭文字） */
const TO: [RegExp, string[]][] = [
  [/料金|値段|価格|費用|運賃|いくら/, ["prs"]],
  [/問い合わせ|問合せ|予約|相談|申し込|連絡|席を|体験/, ["ca", "ft"]],
  [/行き方|道順|場所|地図|アクセス|店舗|道のり/, ["acs", "ft"]],
  [/写真|仕事|実績|事例|作品|様子/, ["gl", "lgs"]],
  [/お知らせ|読み ?物|読みもの|新着|特集|更新|記事|たより/, ["nw"]],
  [/声|感想/, ["vo"]],
  [/会社|人$|私たち|先生|職人|考え方|について/, ["tm", "tl"]],
  [/歩み|歴史|流れ/, ["tl"]],
  [
    /サービス|事業|できること|特徴|品書き|商品|製品|メニュー|食事|新作|定番|授業|講座/,
    ["fe", "prs"],
  ],
];
export function sectionFor(label: string, have: string[]): string {
  for (const [re, to] of TO) {
    if (!re.test(label)) continue;
    const hit = to.find((k) => have.includes(k));
    if (hit) return hit;
  }
  return "";
}

/** 表の列の並べ替え。数で始まる列は数として、ほかは読みの順に。返すのは元の行番号 */
export function rowOrder(cells: string[], up: boolean): number[] {
  const num = cells.map((c) => {
    const m = /-?\d[\d,]*(\.\d+)?/.exec(c);
    return m ? Number(m[0].replaceAll(",", "")) : Number.NaN;
  });
  const byNum = num.every((n) => !Number.isNaN(n));
  const order = cells.map((_, i) => i);
  order.sort((a, b) => {
    const d = byNum
      ? (num[a] as number) - (num[b] as number)
      : (cells[a] as string).localeCompare(cells[b] as string, "ja");
    return (up ? d : -d) || a - b;
  });
  return order;
}

/** 触ると動く分類の、触り方の1行（見本1件のページに出す） */
export const TOUCH: Record<string, string> = {
  header: "幅をスマホにして3本線を押すと、メニューが開きます。",
  toast: "押すと引っこんで、もう一度出ます。",
  gallery: "写真を押すと、大きく見られます。",
  stats: "押すと、数を 0 から数え上げます。",
  timeline: "押すと、上から順に出直します。",
  stepper: "押すと、手順が進むか、順に出直します。",
  balloon: "押すと、もう一度出ます。",
  table: "列の見出しを押すと並べ替わる表があります。行を押すと印が付きます。",
  calendar: "日を押すと選べます。",
  pagination: "番号や「次へ」を押すと、いまのページが移ります。",
  sidebar: "項目を押すと、いまいる所の印が移ります。",
};
