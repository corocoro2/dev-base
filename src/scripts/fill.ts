// 名前だけ置いてある見本（ItemCard の later）に、中身を差し込む。
// 中身は同じサイトの分類ページから取り寄せる。1つの分類は1回だけ読む
import { setupDevices } from "./devices";
import { syncStars } from "./favorites";
import { watch } from "./playback";

/** 画面に入る前に読み始める距離 */
const AHEAD = "600px 0px";
const pages = new Map<string, Promise<Document>>();

/** Declarative Shadow DOM ごと読む。まだ対応していないブラウザでは、template から手で付ける */
export function parsePage(html: string): Document {
  const D = Document as unknown as { parseHTMLUnsafe?: (html: string) => Document };
  if (D.parseHTMLUnsafe) return D.parseHTMLUnsafe(html);
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const t of doc.querySelectorAll<HTMLTemplateElement>("template[shadowrootmode]")) {
    t.parentElement?.attachShadow({ mode: "open" }).append(t.content);
    t.remove();
  }
  return doc;
}

function load(path: string): Promise<Document> {
  let page = pages.get(path);
  if (!page) {
    page = fetch(path).then(async (r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return parsePage(await r.text());
    });
    // 電波が切れたときなどは、次に出すときにもう一度読む
    page.catch(() => pages.delete(path));
    pages.set(path, page);
  }
  return page;
}

async function fill(card: HTMLElement): Promise<void> {
  const wait = card.querySelector<HTMLElement>("[data-later]");
  const path = wait?.dataset.later;
  if (!wait || !path) return;
  try {
    const from = (await load(path)).getElementById(card.id);
    // 待っている間に、ほかの呼び出しが差し込んでいたら何もしない
    if (!wait.isConnected) return;
    if (!from) throw new Error(card.id);
    card.replaceChildren(...from.childNodes);
  } catch {
    wait.dataset.failed = "";
    wait.textContent = "読み込めませんでした。名前を押すと開けます";
    return;
  }
  setupDevices(card);
  watch([...card.querySelectorAll<HTMLElement>("dc-item")]);
  syncStars();
}

const near = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      near.unobserve(e.target);
      void fill(e.target as HTMLElement);
    }
  },
  { rootMargin: AHEAD },
);

/** 出している見本のうち、画面に近づいたものから中身を入れる。all なら全部すぐに（印刷する見本帳） */
export function fillPicked(root: ParentNode, all = false): void {
  for (const card of root.querySelectorAll<HTMLElement>(".card[data-pick]")) {
    if (!card.querySelector("[data-later]")) continue;
    if (all) void fill(card);
    else near.observe(card);
  }
}
