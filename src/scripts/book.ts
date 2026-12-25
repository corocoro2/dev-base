// 見本帳（pages/book）：受け渡しの URL にある見本、無ければこの端末のお気に入りだけを出す
import { DEFAULT_PICK, decodeShare } from "../lib/share";
import { FAV_KEY, readList } from "../lib/store";
import { pickItems } from "./all-items";

export function setupBook(): void {
  const book = document.querySelector<HTMLElement>("[data-book]");
  if (!book) return;
  const shared = decodeShare(location.hash, DEFAULT_PICK);
  const fromUrl = (shared?.favorites.length ?? 0) > 0;
  const ids = new Set(fromUrl ? shared?.favorites : readList(FAV_KEY));

  const count = pickItems(book, (card) => ids.has(card.id));
  // 印刷でも抜けないよう、選ばれた見本は全部すぐに入れる
  if (count > 0) void import("./fill").then((m) => m.fillPicked(book, true));

  const set = (sel: string, text: string) => {
    const el = book.querySelector(sel);
    if (el) el.textContent = text;
  };
  set("[data-book-from]", fromUrl ? "送られてきた見本" : "お気に入り");
  set(
    "[data-book-lead]",
    count === 0
      ? "見本がありません。"
      : `${count}件の見本を実物で並べています。${fromUrl ? "色の組も、送った人が選んだものです。" : ""}`,
  );
  const empty = book.querySelector<HTMLElement>("[data-book-empty]");
  if (empty) empty.hidden = count > 0;
  const acts = book.querySelector<HTMLElement>("[data-book-acts]");
  if (acts) acts.hidden = count === 0;

  // 送られてきたときは取り込み（お気に入りのページで選べる）、自分のお気に入りのときはプレビューへ
  const imp = book.querySelector<HTMLAnchorElement>("[data-book-import]");
  if (imp && fromUrl) {
    imp.hash = location.hash;
    imp.hidden = false;
  }
  const pre = book.querySelector<HTMLElement>("[data-book-preview]");
  if (pre) pre.hidden = fromUrl || count === 0;
  book.querySelector("[data-book-print]")?.addEventListener("click", () => print());
}
