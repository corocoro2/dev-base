// 完成例：カタログの見本だけで組んだ1枚のページ。業種ごとに、色の組・書体・区画と見本を決めておく。
// 値はプレビューの割り当てと同じ形にするので、そのままプレビューで開いて差し替えられる
import { type Catalog, itemNumber, type LoadedItem } from "./catalog";
import { fontFallback } from "./fonts";
import {
  blocksKey,
  blocksOf,
  type ColorRole,
  DEFAULT_PICK,
  DERIVED_MIX,
  onColor,
  TEMPLATES,
  type Template,
} from "./preview";
import { encodeShare } from "./share";

export interface Example {
  id: string;
  name: string;
  /** 何を先に見せたページか（事実だけ） */
  text: string;
  scheme: string;
  headFont: string;
  bodyFont: string;
  header: string;
  footer: string;
  /** 区画のキーと見本ID。上から順 */
  blocks: [string, string][];
}

export const EXAMPLES: readonly Example[] = [
  {
    id: "bakery",
    name: "町のパン屋",
    text: "開店の時刻を見出しに置き、焼き上がりの表へつなぐ",
    scheme: "pal18",
    headFont: "fn17",
    bodyFont: "fn04",
    header: "hd03",
    footer: "ft03",
    blocks: [
      ["hero", "hr09"],
      ["feature", "fe13"],
      ["gallery", "gl11"],
      ["cta", "ca13"],
      ["news", "nw02"],
      ["access", "acs09"],
    ],
  },
  {
    id: "inn",
    name: "山の宿",
    text: "暗い地に絵を並べ、過ごし方・部屋・送迎の順に見せる",
    scheme: "pal25",
    headFont: "fn15",
    bodyFont: "fn07",
    header: "hd08",
    footer: "ft09",
    blocks: [
      ["hero", "hr10"],
      ["timeline", "tl13"],
      ["price", "prs11"],
      ["testimonial", "vo06"],
      ["access", "acs11"],
      ["cta", "ca14"],
    ],
  },
  {
    id: "salon",
    name: "美容室",
    text: "髪型から選ばせて、料金と空き時間まで1ページで済ませる",
    scheme: "pal19",
    headFont: "fn02",
    bodyFont: "fn02",
    header: "hd02",
    footer: "ft03",
    blocks: [
      ["hero", "hr13"],
      ["gallery", "gl13"],
      ["price", "prs05"],
      ["team", "tm10"],
      ["cta", "ca15"],
      ["access", "acs10"],
    ],
  },
  {
    id: "builder",
    name: "工務店",
    text: "建てた家の写真、断面図、工期の順に確かめられる",
    scheme: "pal01",
    headFont: "fn06",
    bodyFont: "fn01",
    header: "hd07",
    footer: "ft01",
    blocks: [
      ["hero", "hr06"],
      ["feature", "fe14"],
      ["gallery", "gl01"],
      ["timeline", "tl14"],
      ["testimonial", "vo13"],
      ["cta", "ca05"],
    ],
  },
  {
    id: "dental",
    name: "歯科医院",
    text: "電話・時間・場所を最初の画面に入れ、診療の案内を続ける",
    scheme: "pal17",
    headFont: "fn03",
    bodyFont: "fn03",
    header: "hd09",
    footer: "ft03",
    blocks: [
      ["hero", "hr14"],
      ["feature", "fe15"],
      ["team", "tm11"],
      ["access", "acs12"],
      ["news", "nw07"],
      ["cta", "ca09"],
    ],
  },
  {
    id: "shop",
    name: "道具の店",
    text: "商品を早く見せ、包みと送料を同じページで答える",
    scheme: "pal07",
    headFont: "fn12",
    bodyFont: "fn01",
    header: "hd13",
    footer: "ft11",
    blocks: [
      ["hero", "hr04"],
      ["gallery", "gl14"],
      ["feature", "fe16"],
      ["news", "nw06"],
      ["price", "prs08"],
    ],
  },
  {
    id: "event",
    name: "手しごと市",
    text: "日付をいちばん大きく置き、会場図・時間割・道順をそろえる",
    scheme: "pal28",
    headFont: "fn09",
    bodyFont: "fn05",
    header: "hd05",
    footer: "ft05",
    blocks: [
      ["hero", "hr08"],
      ["feature", "fe17"],
      ["timeline", "tl10"],
      ["access", "acs06"],
      ["cta", "ca16"],
      ["logos", "lgs10"],
    ],
  },
  {
    id: "booking",
    name: "予約の道具",
    text: "画面の中身を見せてから、料金と無料の試用へ進める",
    scheme: "pal14",
    headFont: "fn01",
    bodyFont: "fn01",
    header: "hd14",
    footer: "ft08",
    blocks: [
      ["hero", "hr05"],
      ["logos", "lgs07"],
      ["feature", "fe18"],
      ["stats", "nu02"],
      ["testimonial", "vo02"],
      ["price", "prs01"],
      ["cta", "ca02"],
    ],
  },
  {
    id: "cafe",
    name: "喫茶店",
    text: "開く時刻と今日の昼を先に見せ、駅からの歩数で締める",
    scheme: "pal10",
    headFont: "fn14",
    bodyFont: "fn04",
    header: "hd22",
    footer: "ft21",
    blocks: [
      ["hero", "hr27"],
      ["price", "prs24"],
      ["gallery", "gl25"],
      ["stats", "nu23"],
      ["news", "nw23"],
      ["access", "acs24"],
    ],
  },
  {
    id: "school",
    name: "料理の教室",
    text: "3つの講座を並べ、続け方・回数券・通った人の声へつなぐ",
    scheme: "pal13",
    headFont: "fn17",
    bodyFont: "fn05",
    header: "hd01",
    footer: "ft03",
    blocks: [
      ["hero", "hr20"],
      ["timeline", "tl18"],
      ["price", "prs12"],
      ["testimonial", "vo24"],
      ["access", "acs13"],
      ["cta", "cta25"],
    ],
  },
  {
    id: "studio",
    name: "制作の事務所",
    text: "名前と仕事机から入り、作品・頼んだ人の声・担当を順に見せる",
    scheme: "pal31",
    headFont: "fn14",
    bodyFont: "fn07",
    header: "hd26",
    footer: "ft19",
    blocks: [
      ["hero", "hr25"],
      ["gallery", "gl18"],
      ["feature", "fe02"],
      ["testimonial", "vo04"],
      ["team", "tm12"],
      ["cta", "cta24"],
    ],
  },
  {
    id: "office",
    name: "相談の事務所",
    text: "話を聞くと伝えてから、進め方・相手・場所を順に示す",
    scheme: "pal15",
    headFont: "fn06",
    bodyFont: "fn01",
    header: "hd01",
    footer: "ft04",
    blocks: [
      ["hero", "hr03"],
      ["timeline", "tl02"],
      ["team", "tm03"],
      ["testimonial", "vo05"],
      ["news", "nw01"],
      ["access", "acs02"],
      ["cta", "ca01"],
    ],
  },
  {
    id: "estate",
    name: "住まい探し",
    text: "探す窓を最初に置き、直した部屋の前後と家族の声を続ける",
    scheme: "pal02",
    headFont: "fn02",
    bodyFont: "fn02",
    header: "hd07",
    footer: "ft01",
    blocks: [
      ["hero", "hr07"],
      ["gallery", "gl10"],
      ["testimonial", "vo16"],
      ["cta", "ca08"],
      ["access", "acs01"],
    ],
  },
  {
    id: "repair",
    name: "修理の店",
    text: "場所を地図で見せ、直せる物・直した数・届け料を並べる",
    scheme: "pal05",
    headFont: "fn10",
    bodyFont: "fn03",
    header: "hd15",
    footer: "ft06",
    blocks: [
      ["hero", "hr21"],
      ["feature", "fe01"],
      ["stats", "nu24"],
      ["team", "tm20"],
      ["price", "prs22"],
      ["cta", "cta21"],
      ["access", "acs22"],
    ],
  },
  {
    id: "craft",
    name: "工房の品",
    text: "1つの品を幅いっぱいに見せ、使った人の声と作り手へつなぐ",
    scheme: "pal20",
    headFont: "fn12",
    bodyFont: "fn07",
    header: "hd11",
    footer: "ft02",
    blocks: [
      ["hero", "hr15"],
      ["feature", "fe25"],
      ["testimonial", "vo07"],
      ["team", "tm18"],
      ["cta", "ca12"],
    ],
  },
  {
    id: "live",
    name: "夜の催し",
    text: "題字を重ねて大きく置き、時間割・来た人の声・協力を続ける",
    scheme: "pal32",
    headFont: "fn09",
    bodyFont: "fn02",
    header: "hd02",
    footer: "ft16",
    blocks: [
      ["hero", "hr24"],
      ["timeline", "tl10"],
      ["testimonial", "vo24"],
      ["logos", "lgs16"],
      ["access", "acs21"],
    ],
  },
];

const web = TEMPLATES.find((t) => t.media === "web") as Template;

/** プレビューの割り当て */
export function examplePicks(e: Example): Record<string, string> {
  const key = (k: string) => `${web.id}:${k}`;
  return {
    [blocksKey(web)]: e.blocks.map(([k]) => k).join("-"),
    [key("scheme")]: e.scheme,
    [key("headFont")]: e.headFont,
    [key("bodyFont")]: e.bodyFont,
    [key("header")]: e.header,
    ...Object.fromEntries(e.blocks.map(([k, id]) => [key(k), id])),
    [key("footer")]: e.footer,
  };
}
/** プレビューで開くリンクの # から後ろ */
export const exampleHash = (e: Example): string =>
  encodeShare({ favorites: [], picks: examplePicks(e) }, DEFAULT_PICK);

export interface ExamplePart {
  label: string;
  item: LoadedItem;
  no: string;
}
export interface LoadedExample extends Example {
  parts: ExamplePart[];
  colors: Record<ColorRole, string>;
  schemeItem: LoadedItem;
  fonts: LoadedItem[];
  /** 組んだページの外枠に付ける style */
  style: string;
}

/** 見本を引き当てる。無い見本・違う分類の見本を指していたら、ビルドを止める */
export function loadExample(c: Catalog, e: Example): LoadedExample {
  const find = (id: string, category: string): LoadedItem => {
    const it = c.items.find((i) => i.id === id);
    if (!it || it.category !== category)
      throw new Error(`完成例 ${e.id}：${category} に ${id} がありません`);
    return it;
  };
  const part = (key: string, id: string): ExamplePart => {
    const s = web.slots.find((x) => x.key === key);
    if (!s) throw new Error(`完成例 ${e.id}：枠 ${key} がありません`);
    const item = find(id, s.categories[0] as string);
    return { label: s.label, item, no: itemNumber(c, item) };
  };
  if (blocksOf(web, examplePicks(e)).length !== e.blocks.length)
    throw new Error(`完成例 ${e.id}：区画が重なっているか、ひな形にありません`);
  const schemeItem = find(e.scheme, "scheme");
  const colors = schemeItem.params as Record<ColorRole, string>;
  const head = find(e.headFont, "font");
  const body = find(e.bodyFont, "font");
  const stack = (f: LoadedItem) =>
    `'B ${String(f.params.family)}', ${fontFallback(String(f.attrs.typeface ?? "")).replaceAll('"', "'")}`;
  return {
    ...e,
    parts: [
      part("header", e.header),
      ...e.blocks.map(([k, id]) => part(k, id)),
      part("footer", e.footer),
    ],
    colors,
    schemeItem,
    fonts: [...new Set([head, body])],
    style: [
      `--dc-surface:${colors.bg}`,
      `--dc-ink:${colors.ink}`,
      `--dc-main:${colors.main}`,
      `--dc-on-main:${onColor(colors.main)}`,
      `--dc-sub:${colors.accent}`,
      ...Object.entries(DERIVED_MIX).map(
        ([k, d]) => `--dc-${k}:color-mix(in oklab, ${colors[d.from]} ${d.p * 100}%, ${colors.bg})`,
      ),
      `--pv-head:${stack(head)}`,
      `font-family:${stack(body)}`,
    ].join(";"),
  };
}
