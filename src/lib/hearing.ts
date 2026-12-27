// 用途別ヒアリング：質問の並びと、答えの扱い（設計は docs/hearing.md）。
// 質問・選択肢の ID は URL に入るので、変えない・消さない（使わなくなったら retired にする）
// URL に入れるのは用途・質問 ID・選択肢 ID・見本 ID だけ。自由記述は端末の中だけに置く

/** build：組み立てる画面へ送る（形・色・動きは、言葉ではなくページを見ながら決める） */
export type Kind = "one" | "many" | "each" | "items" | "text" | "build";

export interface Option {
  id: string;
  label: string;
}

export interface Question {
  id: string;
  stage: string;
  q: string;
  /** 相手に見せる補足（なぜ聞くか） */
  help?: string;
  /** 見せながら入力するときだけ出す、進行役のメモ */
  memo?: string;
  kind: Kind;
  options?: Option[];
  /** items：見本で選ぶ分類 */
  categories?: string[];
  /** この答えのときだけ聞く（one/many はどれかを選んだ、each はどれかを「必要」にした） */
  when?: { q: string; any: string[] };
  /** この答えのときは聞かない（ほかの質問の中で、もう聞いているとき） */
  unless?: { q: string; any: string[] };
  /** 「まず」の数問で聞く（これだけで、たたき台を作り始められるもの） */
  first?: boolean;
  /** もう聞かない質問。前に送った URL の答えを、まとめに出すためだけに残す */
  retired?: boolean;
  /** build：開く組み立ての画面（省くとホームページ） */
  to?: string;
}

export interface Purpose {
  id: string;
  name: string;
  lead: string;
  stages: string[];
  questions: Question[];
}

const o = (s: string): Option[] =>
  s.split("|").map((x) => {
    const [id, label] = x.split(":");
    return { id: id as string, label: label as string };
  });

export const PURPOSES: Purpose[] = [
  {
    id: "web",
    name: "ホームページ",
    lead: "新しく作る・作り直す前に、決めておくと進めやすいことを順に聞きます。",
    stages: ["前提", "構成", "見た目", "動き", "機能", "素材", "運用"],
    questions: [
      {
        id: "kind",
        first: true,
        stage: "前提",
        q: "新しく作りますか、作り直しますか",
        kind: "one",
        options: o("new:新しく作る|renew:作り直す"),
      },
      {
        id: "goal",
        first: true,
        stage: "前提",
        q: "主な目的はどれですか（いくつでも）",
        kind: "many",
        options: o(
          "lead:問い合わせ・集客|hire:採用|trust:会社・店の信頼|sell:商品の販売|info:情報の発信",
        ),
      },
      {
        id: "who",
        first: true,
        stage: "前提",
        q: "主に見るのはどんな人ですか",
        kind: "one",
        options: o("person:個人|biz:会社・団体|both:両方"),
      },
      {
        id: "age",
        stage: "前提",
        q: "主に見る人の年代は（いくつでも）",
        help: "文字の大きさや、動きの量を決める手がかりになります。",
        retired: true,
        kind: "many",
        options: o("10:10代|20:20〜30代|40:40〜50代|60:60代以上"),
      },
      {
        id: "pain",
        stage: "前提",
        q: "今のサイトで困っていることは",
        help: "ここに書いた内容は、この端末の中にだけ残ります（送る URL には入りません）。",
        kind: "text",
        when: { q: "kind", any: ["renew"] },
      },
      {
        id: "keep",
        stage: "前提",
        q: "今のサイトから引き継ぐものは",
        help: "引き継がないものは、新しく用意します。",
        memo: "引き継がないものは、誰がいつまでに用意するかを確認する。",
        kind: "each",
        options: o("logo:ロゴ|color:色|photo:写真|text:文章|domain:ドメイン（アドレス）"),
        when: { q: "kind", any: ["renew"] },
      },
      {
        id: "pages",
        first: true,
        stage: "構成",
        q: "載せるページを選んでください",
        help: "迷うものは「あとで」のままで大丈夫です。",
        memo: "料金を載せない業種も多い。載せない場合も、問い合わせ時の伝え方は確認しておく。",
        kind: "each",
        options: o(
          "top:トップ|about:会社・店の紹介|service:サービス・商品|price:料金|works:実績・事例|faq:よくある質問|news:お知らせ|recruit:採用|contact:お問い合わせ|access:アクセス|privacy:プライバシーポリシー",
        ),
      },
      {
        id: "look",
        first: true,
        stage: "見た目",
        q: "ページを組み立ててみてください",
        help: "形・色・書体・動きは、できあがりを見ながら選べます。店の名前や写真も入れられます。",
        memo: "一緒に触るときは、近い業種から始めて、いちばん上（ヒーロー）と色から替えてもらう。",
        kind: "build",
      },
      {
        id: "logo",
        stage: "見た目",
        q: "ロゴはありますか",
        kind: "one",
        options: o("have:ある|make:これから作る|none:使わない"),
        unless: { q: "kind", any: ["renew"] },
      },
      {
        id: "color",
        stage: "見た目",
        q: "メインにしたい色は",
        help: "近いものを選んでください。あとから配色案（7色の組）にできます。",
        memo: "ロゴがあるならロゴの色から。紙にも使うなら、鮮やかすぎる色は印刷でくすむことを伝える。",
        retired: true,
        kind: "items",
        categories: ["color"],
      },
      {
        id: "dark",
        stage: "見た目",
        q: "暗い表示（ダークモード）にも合わせますか",
        retired: true,
        kind: "one",
        options: o("yes:合わせる|no:合わせない"),
      },
      {
        id: "font",
        stage: "見た目",
        q: "文字の雰囲気に近いものは",
        help: "見出しと本文で別々に選んでもかまいません。",
        retired: true,
        kind: "items",
        categories: ["font"],
      },
      {
        id: "shape",
        stage: "見た目",
        q: "角の丸みと影の強さは",
        retired: true,
        kind: "items",
        categories: ["radius", "shadow"],
      },
      {
        id: "header",
        stage: "見た目",
        q: "ヘッダー（上の帯）の形は",
        help: "PC とスマホの両方の形を見て選べます。",
        retired: true,
        kind: "items",
        categories: ["header", "menu"],
      },
      {
        id: "toppage",
        stage: "見た目",
        q: "トップページの形は",
        retired: true,
        kind: "items",
        categories: ["page-top"],
        when: { q: "pages", any: ["top"] },
      },
      {
        id: "pricing",
        stage: "見た目",
        q: "料金表の形は",
        retired: true,
        kind: "items",
        categories: ["page-pricing"],
        when: { q: "pages", any: ["price"] },
      },
      {
        id: "faqform",
        stage: "見た目",
        q: "よくある質問の並べ方は",
        retired: true,
        kind: "items",
        categories: ["page-faq"],
        when: { q: "pages", any: ["faq"] },
      },
      {
        id: "form",
        stage: "見た目",
        q: "お問い合わせフォームの形は",
        memo: "入力項目（名前・電話など）は、必須かどうかまで確認する。",
        retired: true,
        kind: "items",
        categories: ["page-form"],
        when: { q: "pages", any: ["contact"] },
      },
      {
        id: "motion",
        stage: "動き",
        q: "動きの量は",
        retired: true,
        kind: "one",
        options: o("low:控えめ|mid:ふつう|high:多め"),
      },
      {
        id: "moves",
        stage: "動き",
        q: "使いたい動きは",
        retired: true,
        kind: "items",
        categories: ["appear", "hover", "scroll"],
        when: { q: "motion", any: ["mid", "high"] },
      },
      {
        id: "feature",
        stage: "機能",
        q: "必要な機能は",
        memo: "予約・決済は外部サービスの契約が要ることが多い。費用と運用者を確認する。",
        kind: "each",
        options: o(
          "reserve:予約|pay:決済|lang:多言語|search:サイト内の検索|sns:SNS の表示|map:地図",
        ),
      },
      {
        id: "photo",
        stage: "素材",
        q: "写真はどうしますか",
        kind: "one",
        options: o("give:用意してある|shoot:撮影する|stock:素材を使う"),
        unless: { q: "kind", any: ["renew"] },
      },
      {
        id: "copy",
        stage: "素材",
        q: "文章はどうしますか",
        kind: "one",
        options: o("give:用意する|ask:作成を頼む"),
        unless: { q: "kind", any: ["renew"] },
      },
      {
        id: "update",
        stage: "運用",
        q: "公開したあと、誰が更新しますか",
        memo: "自分たちで更新するなら、更新の仕組み（CMS）が要るかを確認する。",
        kind: "one",
        options: o("self:自分たちで|ask:制作側に頼む|none:ほとんど更新しない"),
      },
      {
        id: "when",
        first: true,
        stage: "運用",
        q: "公開したい時期は",
        kind: "one",
        options: o("m1:1か月以内|m3:3か月以内|m6:半年以内"),
      },
      {
        id: "ref",
        stage: "運用",
        q: "参考にしたいサイトは",
        help: "名前やアドレスを書いてください。この端末の中にだけ残ります。",
        memo: "予算・ドメインとサーバーの契約状況もここで確認する（送る画面には出さない）。",
        kind: "text",
      },
    ],
  },
  {
    id: "flyer",
    name: "チラシ・ポスター",
    lead: "紙のチラシやポスターを作る前に、決めておくと進めやすいことを順に聞きます。",
    stages: ["前提", "紙", "見た目", "内容", "素材"],
    questions: [
      {
        id: "goal",
        first: true,
        stage: "前提",
        q: "主な目的は",
        kind: "one",
        options: o("event:催しの告知|lead:集客|hire:採用|item:商品の紹介"),
      },
      {
        id: "hand",
        first: true,
        stage: "前提",
        q: "どう配りますか（いくつでも）",
        memo: "ポスティングや折込は、大きさ・紙の厚さに決まりがあることが多い。",
        kind: "many",
        options: o("post:ポスティング|hand:手渡し|shop:店頭に置く・貼る|paper:新聞折込|enc:同封"),
      },
      {
        id: "size",
        first: true,
        stage: "紙",
        q: "大きさは",
        help: "大きさ比べの図で、実際の大きさを確かめられます。",
        kind: "items",
        categories: ["paper-size"],
      },
      {
        id: "dir",
        stage: "紙",
        q: "向きは",
        retired: true,
        kind: "one",
        options: o("tall:縦|wide:横"),
      },
      {
        id: "side",
        stage: "紙",
        q: "片面ですか、両面ですか",
        kind: "one",
        options: o("one:片面|two:両面|fold:折る"),
      },
      {
        id: "count",
        first: true,
        stage: "紙",
        q: "部数は",
        kind: "one",
        options: o("s:100部まで|m:1,000部まで|l:1万部まで|xl:それより多い"),
      },
      {
        id: "ink",
        stage: "見た目",
        q: "色の数は",
        kind: "one",
        options: o("full:フルカラー|two:2色|mono:モノクロ"),
      },
      {
        id: "color",
        stage: "見た目",
        q: "メインにしたい色は",
        retired: true,
        memo: "画面の色はそのまま刷れない。鮮やかな色は印刷でくすむので、色見本で確かめる約束をする。",
        kind: "items",
        categories: ["color"],
        when: { q: "ink", any: ["full"] },
      },
      {
        id: "font",
        stage: "見た目",
        q: "文字の雰囲気に近いものは",
        retired: true,
        kind: "items",
        categories: ["font"],
      },
      {
        id: "look",
        first: true,
        stage: "見た目",
        q: "紙を組み立ててみてください",
        help: "形・色・書体は、できあがりを見ながら選べます。題・日時・写真も入れられます。",
        memo: "一緒に触るときは、近い1枚を選んでから、題と日時を本物に替えてもらう。印刷の色は画面より鮮やかさが落ちるので、色見本で確かめる約束をする。",
        kind: "build",
        to: "build/paper/",
      },
      {
        id: "layout",
        retired: true,
        stage: "見た目",
        q: "紙面の組み方は",
        kind: "items",
        categories: ["flyer", "print-layout"],
      },
      {
        id: "parts",
        first: true,
        stage: "内容",
        q: "載せるものを選んでください",
        kind: "each",
        options: o(
          "catch:キャッチコピー|photo:写真|date:日時|place:場所・地図|price:料金|coupon:クーポン|qr:QR コード|tel:連絡先|logo:ロゴ",
        ),
      },
      {
        id: "data",
        stage: "素材",
        q: "写真・文章・ロゴのデータは",
        kind: "one",
        options: o("give:用意してある|part:一部ある|none:これから"),
      },
      {
        id: "print",
        stage: "素材",
        q: "印刷の手配は",
        memo: "納期は印刷の日数を引いて逆算する。",
        kind: "one",
        options: o("us:制作側で手配|you:そちらで手配"),
      },
      {
        id: "note",
        stage: "素材",
        q: "ほかに伝えておきたいこと",
        help: "この端末の中にだけ残ります。",
        kind: "text",
      },
    ],
  },
];

/** 答え。s：d＝決めた、l＝あとで決める、n＝不要 */
export interface Answer {
  s: "d" | "l" | "n";
  /** 選んだ選択肢・見本の ID。each は「ID=y|n|l」 */
  v?: string[];
  /** 自由記述（URL には入れない） */
  t?: string;
}
export type Answers = Record<string, Answer>;

/** each の各項目の答え（y 必要／n 不要／l あとで） */
export function eachOf(a: Answer | undefined): Record<string, string> {
  return Object.fromEntries((a?.v ?? []).map((x) => x.split("=") as [string, string]));
}

/** 今の答えで、この質問を聞くか */
export function asks(
  q: Pick<Question, "id" | "when" | "unless" | "retired">,
  answers: Answers,
): boolean {
  const said = (c: { q: string; any: string[] }) => {
    const a = answers[c.q];
    if (a?.s !== "d") return false;
    const each = eachOf(a);
    return c.any.some((x) => a.v?.includes(x) || each[x] === "y");
  };
  if (q.retired) return Boolean(answers[q.id]);
  if (q.unless && said(q.unless)) return false;
  return q.when ? said(q.when) : true;
}

export type State = "d" | "l" | "n" | "todo";

export function stateOf(q: Question, answers: Answers): State {
  return answers[q.id]?.s ?? "todo";
}

/** 聞く質問だけの、状態ごとの数 */
export function tally(p: Purpose, answers: Answers): Record<State, number> {
  const r: Record<State, number> = { d: 0, l: 0, n: 0, todo: 0 };
  for (const q of p.questions) if (asks(q, answers)) r[stateOf(q, answers)]++;
  return r;
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** URL のハッシュ（自由記述は入れない） */
export function encodeHearing(purpose: string, answers: Answers): string {
  const a = Object.entries(answers)
    .filter(([k]) => ID.test(k))
    .map(([k, v]) => {
      const vals = (v.v ?? []).filter((x) => /^[a-z0-9-]+(=[ynl])?$/.test(x));
      return [k, v.s, ...vals].join(".");
    });
  return `#v=1&h=${purpose}${a.length ? `&a=${a.join("~")}` : ""}`;
}

export function decodeHearing(hash: string): { purpose: string; answers: Answers } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const purpose = p.get("h") ?? "";
  if (p.get("v") !== "1" || !PURPOSES.some((x) => x.id === purpose)) return null;
  const answers: Answers = {};
  for (const part of (p.get("a") ?? "").split("~")) {
    const [k, s, ...vals] = part.split(".");
    if (!k || !ID.test(k) || (s !== "d" && s !== "l" && s !== "n")) continue;
    const v = vals.filter((x) => /^[a-z0-9-]+(=[ynl])?$/.test(x));
    answers[k] = v.length ? { s, v } : { s };
  }
  return { purpose, answers };
}
