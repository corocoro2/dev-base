// 言葉で探す（pages/search）：入れた言葉に合う見本だけを出す。
// 言葉は URL の ?q=、絞った分類は ?c= に残す
import { matches } from "../lib/search";
import { pickItems } from "./all-items";

export function setupSearch(): void {
  const root = document.querySelector<HTMLElement>("[data-search]");
  const input = root?.querySelector<HTMLInputElement>("input[type=search]");
  if (!root || !input) return;
  const count = root.querySelector<HTMLElement>("[data-search-count]");
  const hints = root.querySelector<HTMLElement>("[data-search-hints]");
  const present = root.querySelector<HTMLElement>("[data-search-present]");
  const browse = root.querySelector<HTMLElement>("[data-search-browse]");
  const cats = root.querySelector<HTMLElement>("[data-search-cats]");
  const secs = [...root.querySelectorAll<HTMLElement>("[data-all-sec]")];
  const params = new URLSearchParams(location.search);
  let cat = params.get("c") ?? "";
  let order = secs;

  /** 名前や呼び名が言葉に合う分類を先頭へ。並びが同じなら DOM は動かさない */
  const arrange = (q: string) => {
    const hit = (s: HTMLElement) => matches(s.querySelector("h2")?.dataset.reading ?? "", q);
    const next = [...secs.filter(hit), ...secs.filter((s) => !hit(s))];
    if (next.some((s, i) => s !== order[i])) secs[0]?.parentElement?.append(...next);
    order = next;
  };

  const catButton = (id: string, name: string, n: number) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.cat = id;
    b.setAttribute("aria-pressed", String(id === cat));
    const i = document.createElement("i");
    i.textContent = String(n);
    b.append(name, i);
    return b;
  };

  const run = () => {
    const q = input.value.trim();
    const all = pickItems(root, (card) => q !== "" && matches(card.dataset.q ?? "", q));
    arrange(q);
    const found = order.filter((s) => !s.hidden);
    if (!found.some((s) => s.dataset.allSec === cat)) cat = "";
    if (cats) {
      cats.hidden = found.length < 2;
      cats.replaceChildren(
        catButton("", "すべて", all),
        ...found
          .map((s) => ({ s, n: s.querySelectorAll(".card[data-pick]").length }))
          .sort((a, b) => b.n - a.n)
          .map(({ s, n }) =>
            catButton(s.dataset.allSec ?? "", s.querySelector("h2")?.textContent ?? "", n),
          ),
      );
    }
    let n = all;
    if (cat) {
      const only = found.find((s) => s.dataset.allSec === cat);
      // 1件ずつ見せるときも、絞った分類だけを対象にする
      n = pickItems(root, (c) => c.hasAttribute("data-pick") && c.closest("section") === only);
    }
    if (count)
      count.textContent = !q
        ? ""
        : n > 0
          ? `${n}件`
          : "見つかりませんでした。言葉を減らすか、別の言い方で探してください";
    if (browse) browse.hidden = q !== "";
    if (hints) hints.hidden = n > 0;
    if (present) present.hidden = n === 0;
    const url = new URL(location.href);
    for (const [k, v] of [
      ["q", q],
      ["c", cat],
    ] as const)
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    history.replaceState(null, "", url);
  };

  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });
  root.querySelector("[data-search-form]")?.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(timer);
    run();
  });
  root.addEventListener("click", (e) => {
    const el = e.target as Element | null;
    const c = el?.closest<HTMLElement>("[data-cat]");
    if (c) {
      cat = c.dataset.cat ?? "";
      run();
      // ボタンは作り直されるので、押した分類に焦点を戻す
      cats?.querySelector<HTMLElement>(`[data-cat="${cat}"]`)?.focus();
      return;
    }
    const h = el?.closest<HTMLElement>("[data-search-hint]");
    if (!h) return;
    input.value = h.dataset.searchHint ?? "";
    run();
    input.focus();
  });

  input.value = params.get("q") ?? "";
  run();
  if (!input.value) input.focus();
}
