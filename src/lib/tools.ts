// 分類以外の探し方・道具。左の木、表紙、各ページの見出しで同じ並び・同じ絵を使う
export interface Tool {
  id: string;
  label: string;
  /** 線の絵（16×16 の path） */
  icon: string;
  /** 見出しの色（site.css の [data-g]） */
  g: string;
}
export const TOOLS: readonly Tool[] = [
  { id: "hearing", label: "ヒアリング", icon: "M3 3h10v7H7l-3 3v-3H3zM6 6.5h4", g: "status" },
  {
    id: "build",
    label: "組み立てる",
    icon: "M2 2h12v3H2zM2 7h7v7H2zM11 7h3v3h-3zM11 12h3v2h-3z",
    g: "page",
  },
  {
    id: "try",
    label: "テストページ",
    icon: "M2 2h12v12H2zM2 5.5h12M4.5 8h3v3.5h-3zM10 8h1.5M10 11.5h1.5M8.5 5.5V14",
    g: "parts",
  },
  {
    id: "search",
    label: "言葉で探す",
    icon: "M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.5 10.5 14 14",
    g: "nav",
  },
  {
    id: "guide",
    label: "逆引き",
    icon: "M3 3h6a2 2 0 0 1 2 2v8M13 10l-2 3-2-3M3 7h4M3 11h3",
    g: "nav",
  },
  {
    id: "industry",
    label: "業種から",
    icon: "M2 7l1-4h10l1 4M3 7v6h10V7M2 7h12M7 13V9.5h2V13",
    g: "page",
  },
  { id: "all", label: "索引", icon: "M5 4h9M5 8h9M5 12h9M2 4h.5M2 8h.5M2 12h.5", g: "type" },
  {
    id: "new",
    label: "新着",
    icon: "M8 2v3M8 11v3M2 8h3M11 8h3M4 4l2 2M10 10l2 2M12 4l-2 2M6 10l-2 2",
    g: "motion",
  },
  {
    id: "favorites",
    label: "お気に入り",
    icon: "M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3 4.3 13.3l.8-4.1L2 6.3l4.2-.5z",
    g: "color",
  },
  {
    id: "book",
    label: "見本帳",
    icon: "M2 3h5a1 1 0 0 1 1 1v9a1 1 0 0 0-1-1H2zM14 3H9a1 1 0 0 0-1 1v9a1 1 0 0 1 1-1h5z",
    g: "print",
  },
  {
    id: "palette",
    label: "配色案",
    icon: "M8 2a6 6 0 1 0 0 12c1 0 1.3-.8.8-1.5-.6-.8 0-1.8 1-1.8H11a3 3 0 0 0 3-3C14 4.6 11.3 2 8 2zM5 7.5h.01M7 5h.01M10 5.5h.01",
    g: "color",
  },
  {
    id: "tempo",
    label: "動き比べ",
    icon: "M2 4h7M2 8h12M2 12h4M9 2v4M14 6v4M6 10v4",
    g: "motion",
  },
  {
    id: "examples",
    label: "完成例",
    icon: "M2 2h7v12H2zM2 5h7M4 8h3M4 10.5h3M11 5h3v9h-3zM12 7h1",
    g: "section",
  },
  { id: "preview", label: "プレビュー", icon: "M2 3h12v10H2zM2 6h12", g: "page" },
  { id: "export", label: "書き出し", icon: "M8 2v8M5 7l3 3 3-3M3 11v3h10v-3", g: "shape" },
  {
    id: "poster",
    label: "できるまで",
    icon: "M3 2h10v12H3zM5.5 11.5h5M8 4.5v4M10.5 4.5v4",
    g: "color",
  },
  {
    id: "made",
    label: "サイトの作り",
    icon: "M5 4 1.5 8 5 12M11 4l3.5 4-3.5 4M9.5 2.5l-3 11",
    g: "parts",
  },
  {
    id: "fonts",
    label: "フォント出典",
    icon: "M2 13 5.5 3h1L10 13M3.3 9.5h5.4M11 8.5a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM12.8 8v5",
    g: "deco",
  },
];
export const tool = (id: string): Tool => {
  const t = TOOLS.find((x) => x.id === id);
  if (!t) throw new Error(`道具がありません: ${id}`);
  return t;
};
