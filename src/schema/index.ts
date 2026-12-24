// カタログのデータの形（要件 §10.2）。ビルドと Vitest の両方から同じ関数で検査する
import { z } from "astro/zod";

export const MEDIA = ["web", "print"] as const;
export const RENDER_MODES = [
  "swatch",
  "type-specimen",
  "token-sample",
  "snippet",
  "motion",
  "sheet",
] as const;
export const ITEM_STATUS = ["approved", "pending", "deprecated"] as const;

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ID は英小文字・数字・ハイフンのみ");
const media = z.array(z.enum(MEDIA)).min(1);

export const groupSchema = z.object({
  id,
  no: z.number().int().positive(),
  name: z.string().min(1),
});

/** 決められた語。形容詞は入れない（要件 §2） */
export const vocabSchema = z.record(z.string(), z.array(z.string().min(1)).min(1));

/** 客観属性の定義。auto はビルド時に取り出し、manual は vocab から選ぶ */
export const attributeSchema = z.discriminatedUnion("type", [
  z.object({
    key: z.string(),
    type: z.literal("number"),
    unit: z.string().optional(),
    source: z.enum(["auto", "manual"]),
  }),
  z.object({
    key: z.string(),
    type: z.literal("enum"),
    vocab: z.string(),
    multiple: z.boolean().default(false),
    source: z.enum(["auto", "manual"]),
  }),
]);

/** 出典の印。中身は src/lib/sources.ts。own は「当カタログの目安」 */
const sourceKey = z.string().regex(/^(own|jlreq|post|qr-margin|wcag:\d\.\d\.\d+|apg:[a-z-]+)$/);

/** 分類の解説（使い分け・部位・紛らわしい言葉・目安の値・操作のしかた）。印象の言葉は書かない */
export const guideSchema = z.object({
  /** 使う時 */
  use: z.array(z.string().min(1)).min(1).max(4),
  /** 使わない時と、代わりに使う分類 */
  avoid: z
    .array(
      z.object({ when: z.string().min(1), to: id.optional(), note: z.string().min(1).optional() }),
    )
    .min(1)
    .max(4),
  /** 部位の名前 */
  parts: z.array(z.string().min(1)).default([]),
  /** 紛らわしい言葉の違い */
  terms: z.array(z.object({ word: z.string().min(1), text: z.string().min(1) })).default([]),
  values: z
    .array(z.object({ label: z.string().min(1), value: z.string().min(1), source: sourceKey }))
    .default([]),
  keys: z.object({ text: z.string().min(1), source: sourceKey.optional() }).optional(),
  /** 読み上げ・HTML の書き方 */
  reader: z.string().min(1).optional(),
});
export type Guide = z.infer<typeof guideSchema>;

export const categorySchema = z.object({
  id,
  group: id,
  /** 大分類の中での番号。一度付けたら変えない・使い回さない（ADR 0005） */
  no: z.number().int().positive(),
  /** 大分類を移る前の場所。古い番号と URL を今のページへつなぎ、欠番として残す（ADR 0014） */
  movedFrom: z.array(z.object({ group: id, no: z.number().int().positive() })).default([]),
  name: z.string().min(1),
  /** 名前の読み（ひらがな）。索引の五十音順に使う */
  reading: z.string().regex(/^[ぁ-ゖー]+$/, "読みはひらがなで書く"),
  /** 同じ部品を指す一般的な呼び名（英語も）。言葉で探すときに使う。印象の言葉は入れない */
  aliases: z.array(z.string().min(1).max(30)).default([]),
  definition: z.string().min(1).max(80),
  guide: guideSchema.optional(),
  related: z.array(id).default([]),
  media,
  renderMode: z.enum(RENDER_MODES),
  attributes: z.array(attributeSchema).default([]),
  targetCount: z.number().int().positive(),
  autoAdd: z.boolean().default(false),
  /** 一覧で PC とスマホの2つの幅を並べて見せる（ヘッダーなど、幅で形が変わる部品） */
  viewports: z.boolean().default(false),
  /** 一覧の先頭に置く見本（最大3件。1件目は大きく出す）。残りは番号順 */
  lead: z.array(id).max(3).default([]),
  /** 小さい部品：スマホの一覧を2列にし、見本をこの倍率に縮めて出す */
  dense: z.number().min(0.4).max(1).optional(),
});

/** フォントのライセンス：可・不可・条件付き・不明の4値（要件 §10.5） */
const permission = z.enum(["yes", "no", "conditional", "unknown"]);
export const fontLicenseSchema = z.object({
  license: z.string().min(1),
  source: z.url(),
  copyright: z.string().min(1),
  version: z.string().min(1),
  verifiedAt: z.iso.date(),
  desktopDownload: z.url(),
  web: permission,
  print: permission,
  pdfEmbed: permission,
  logo: permission,
  outline: permission,
  goods: permission,
  redistribute: permission,
});

/** 紙の色：人が確認した CMYK と変換条件は必ず組で持つ（自動計算はしない） */
export const printColorSchema = z.object({
  cmyk: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  cmykSource: z.string().min(1),
});

export const itemSchema = z
  .object({
    id,
    no: z.number().int().positive(),
    /** 打ち合わせで呼ぶための名前。見えているものを短い言葉で（分類の中で重ねない。感想は書かない） */
    name: z.string().min(1).max(19),
    /** この見本を指す一般的な呼び名・英語名と、前の名前。言葉で探すときに使い、詳細ページにも出す */
    aliases: z.array(z.string().min(1).max(30)).default([]),
    media: media.optional(),
    params: z.record(z.string(), z.unknown()).default({}),
    attrs: z.record(z.string(), z.unknown()).default({}),
    states: z.array(z.string()).optional(),
    posterAt: z.number().min(0).max(1).optional(),
    trigger: z.string().optional(),
    /** 何に使うか。場面や役割を短く書く（感想や雰囲気は書かない） */
    use: z.string().min(2).max(24).optional(),
    font: fontLicenseSchema.optional(),
    print: printColorSchema.optional(),
    createdBy: z.enum(["human", "auto"]),
    status: z.enum(ITEM_STATUS).default("approved"),
    addedAt: z.iso.date(),
  })
  .strict();

/**
 * 描画方式ごとの params の形。ここに無い描画方式は自由形式（作り込むときに足す）。
 * token-sample は分類ごとに形が違うので、分類 ID で引く
 */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "#rrggbb の6桁で書く");
export const paramsByRenderMode = {
  swatch: z.object({ hex }).strict(),
  /** 書体：@fontsource のパッケージ名と、同梱する太さ。familyWeights は書体全体の太さの数 */
  "type-specimen": z
    .object({
      family: z.string().min(1),
      package: z.string().regex(/^[a-z0-9-]+$/),
      weights: z.array(z.number().int().min(100).max(900)).min(1).max(3),
      familyWeights: z.number().int().positive(),
    })
    .strict(),
} as const;
const shadowLayer = {
  x: z.number(),
  y: z.number(),
  blur: z.number().min(0),
  spread: z.number(),
  alpha: z.number().gt(0).max(1),
};
export const paramsByCategory = {
  /** 角丸：Web は px、紙は mm */
  radius: z
    .object({
      web: z.number().min(0),
      print: z.number().min(0),
      /** 角ごとに変えるとき：左上・右上・右下・左下の px */
      corners: z
        .tuple([z.number(), z.number(), z.number(), z.number()])
        .refine((c) => c.every((v) => v >= 0), "角丸は 0 以上")
        .optional(),
    })
    .strict(),
  /** グラデーション：直線は角度、円形は中心の位置。色の位置は 0〜100% */
  gradient: z
    .object({
      type: z.enum(["linear", "radial"]),
      angle: z.number().min(0).max(360).optional(),
      at: z
        .string()
        .regex(/^\d{1,3}% \d{1,3}%$/)
        .optional(),
      stops: z.array(z.object({ hex, at: z.number().min(0).max(100) }).strict()).min(2),
    })
    .strict()
    .refine((g) => (g.type === "linear" ? g.angle !== undefined : true), "直線は angle が必須"),
  /** ダークモード：明るい側と暗い側の背景・文字・主色の組 */
  "dark-mode": z
    .object({
      light: z.object({ bg: hex, ink: hex, main: hex }).strict(),
      dark: z.object({ bg: hex, ink: hex, main: hex }).strict(),
    })
    .strict(),
  /** 4色の組：背景・文字・主色・差し色 */
  scheme: z.object({ bg: hex, ink: hex, main: hex, accent: hex }).strict(),
  /** グラフ配色：系列の順に並べた色 */
  "chart-colors": z.object({ colors: z.array(hex).min(2).max(12) }).strict(),
  /** 余白：Web は px、紙は mm */
  spacing: z.object({ web: z.number().min(0), print: z.number().min(0) }).strict(),
  /** 線：Web は px、紙は mm。種類は CSS の border-style の語 */
  border: z
    .object({
      web: z.number().positive(),
      print: z.number().positive(),
      style: z.enum(["solid", "dashed", "dotted", "double"]),
      /** 1辺だけに引くとき */
      side: z.enum(["top", "right", "bottom", "left"]).optional(),
    })
    .strict(),
  /** 影：Web だけ。色は黒の濃さ（0〜1）で持つ */
  shadow: z
    .object({
      ...shadowLayer,
      inset: z.boolean().optional(),
      /** 重ねる影（2枚目から） */
      more: z.array(z.object(shadowLayer).strict()).min(1).max(4).optional(),
    })
    .strict(),
  /** 文字サイズと行間：Web は px、紙は pt。行送りは倍率 */
  "type-scale": z
    .object({
      web: z.number().positive(),
      lineHeight: z.number().min(1).max(3),
      print: z.number().positive(),
    })
    .strict(),
} as const;

export type Group = z.infer<typeof groupSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Item = z.infer<typeof itemSchema>;
export type Vocab = z.infer<typeof vocabSchema>;
