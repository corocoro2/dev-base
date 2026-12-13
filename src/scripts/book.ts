// 見本帳（pages/book）：受け渡しの URL にある見本、無ければこの端末のお気に入りだけを出す
import { DEFAULT_PICK, decodeShare } from "../lib/share";
import { FAV_KEY, readList } from "../lib/store";

export function setupBook(): void {
  const book = document.querySelector<HTMLElement>("[data-book]");
  if (!book) return;
  const shared = decodeShare(location.hash, DEFAULT_PICK);
  const fromUrl = (shared?.favorites.length ?? 0) > 0;
  const ids = new Set(fromUrl ? shared?.favorites : readList(FAV_KEY));

  let count = 0;
  for (const sec of book.querySelectorAll<HTMLElement>("[data-book-sec]")) {
    let n = 0;
    for (const card of sec.querySelectorAll<HTMLElement>(".card")) {
      const on = ids.has(card.id);
      card.toggleAttribute("data-pick", on);
      if (on) n++;
    }
    sec.hidden = n === 0;
    sec.style.setProperty("--n", String(n));
    count += n;
  }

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
