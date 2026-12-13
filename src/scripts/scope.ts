// 見せる分類を絞る（要件 §8.1）：依頼主に送った URL（#…&k=分類ID）で開くと、
// その分類だけを木と一覧に出す。絞り込みはこの端末のブラウザに残り、案内からいつでも外せる

import { DEFAULT_PICK, decodeShare, encodeShare, withoutScope } from "../lib/share";
import { FAV_KEY, readList, SCOPE_KEY, writeList } from "../lib/store";
import { currentDress } from "./dress";

const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);

function apply(scope: string[]): void {
  const on = scope.length > 0;
  const set = new Set(scope);
  for (const el of document.querySelectorAll<HTMLElement>("[data-cat]"))
    el.hidden = on && !set.has(el.dataset.cat ?? "");
  for (const el of document.querySelectorAll<HTMLElement>("[data-cats]"))
    el.hidden = on && !(el.dataset.cats ?? "").split(" ").some((c) => set.has(c));

  const box = document.querySelector<HTMLElement>("[data-scope]");
  if (!box) return;
  box.hidden = !on;
  if (!on) return;
  // 分類の名前とリンクは、木（いつもページにある）から取る
  const links = new Map<string, HTMLAnchorElement>();
  for (const li of document.querySelectorAll<HTMLElement>(".tree [data-cat]")) {
    const a = li.querySelector("a");
    if (a && li.dataset.cat) links.set(li.dataset.cat, a);
  }
  const shown = scope.filter((c) => links.has(c));
  const count = box.querySelector("[data-scope-count]");
  if (count) count.textContent = String(shown.length);
  box.querySelector("[data-scope-list]")?.replaceChildren(
    ...shown.map((c) => {
      const src = links.get(c) as HTMLAnchorElement;
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = src.href;
      a.textContent = src.textContent?.trim() ?? c;
      if (src.getAttribute("aria-current")) a.setAttribute("aria-current", "page");
      li.append(a);
      return li;
    }),
  );
}

export function setupScope(): void {
  const shared = decodeShare(location.hash, DEFAULT_PICK);
  if (shared?.scope) {
    writeList(SCOPE_KEY, shared.scope);
    // k は読んだら外す（お気に入りなど、ほかの中身は残してお気に入りのページで読む）
    history.replaceState(
      null,
      "",
      location.pathname + location.search + withoutScope(location.hash),
    );
  }
  apply(readList(SCOPE_KEY));
  document.addEventListener("click", async (e) => {
    const t = e.target as Element | null;
    if (t?.closest("[data-scope-clear]")) {
      writeList(SCOPE_KEY, []);
      apply([]);
      say("すべての分類を表示しました");
      return;
    }
    const picks = [...document.querySelectorAll<HTMLInputElement>("[data-scope-pick]")];
    if (t?.closest("[data-scope-none]")) {
      for (const p of picks) p.checked = false;
      return;
    }
    if (t?.closest("[data-scope-from-fav]")) {
      // お気に入りの見本の分類：詳細ページの URL（…/大分類/分類/見本/）から取る
      const raw = document.getElementById("item-index")?.textContent;
      const index: { id: string; href: string }[] = raw ? JSON.parse(raw) : [];
      const favs = new Set(readList(FAV_KEY));
      const cats = new Set(
        index
          .filter((e) => favs.has(e.id))
          .map((e) => e.href.split("/").filter(Boolean).at(-2) ?? ""),
      );
      for (const p of picks) p.checked = p.checked || cats.has(p.value);
      say(cats.size ? `お気に入りの ${cats.size} 分類を選びました` : "お気に入りがまだありません");
      return;
    }
    const make = t?.closest<HTMLElement>("[data-scope-make]");
    if (!make) return;
    const scope = picks.filter((p) => p.checked).map((p) => p.value);
    if (!scope.length) {
      say("分類を1つ以上選んでください");
      return;
    }
    const u = new URL(make.dataset.scopeMake ?? "", location.href);
    u.hash = encodeShare({ favorites: [], picks: {}, scope, dress: currentDress() }, DEFAULT_PICK);
    const out = document.querySelector<HTMLInputElement>("[data-scope-url]");
    if (out) {
      out.value = u.href;
      out.closest<HTMLElement>("[data-scope-out]")?.removeAttribute("hidden");
    }
    try {
      await navigator.clipboard.writeText(u.href);
      make.dataset.done = "";
      setTimeout(() => delete make.dataset.done, 1600);
      say(`${scope.length} 分類の URL をコピーしました`);
    } catch {
      out?.select();
      say("URL を表示しました。選んでコピーしてください");
    }
  });
  addEventListener("storage", (e) => {
    if (e.key === SCOPE_KEY) apply(readList(SCOPE_KEY));
  });
}
