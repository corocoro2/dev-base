// 言葉で探す（pages/search）：入れた言葉に合う見本だけを出す。
// 言葉は URL の ?q=、絞った分類は ?c= に残す
import { matches } from "../lib/search";
import { nearWords, scoreOf, withoutTail } from "../lib/search-rank";
import { pickItems } from "./all-items";
import { fillPicked } from "./fill";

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

  const cards = new Map(secs.map((s) => [s, [...s.querySelectorAll<HTMLElement>(".card")]]));
  const nameOf = (s: HTMLElement) => s.querySelector("h2")?.dataset.reading ?? "";
  /** 同じ親の中を並べ替える。並びが同じなら DOM は動かさない（見本の動きが最初に戻らないように） */
  const put = (next: HTMLElement[]) => {
    const parent = next[0]?.parentElement;
    if (parent && next.some((el, i) => el !== parent.children[i])) parent.append(...next);
  };
  /** 名前や呼び名が言葉に合うものを先頭へ。分類どうしも、分類の中の見本どうしも */
  const arrange = (q: string) => {
    const rank = new Map<HTMLElement, number>();
    for (const [s, list] of cards) {
      const score = new Map(
        list.map((c) => [c, c.hasAttribute("data-pick") ? scoreOf(c.dataset.names ?? "", q) : 0]),
      );
      put([...list].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0)));
      // 分類の名前と同じ言葉なら、その分類が先（見本の名前よりわずかに強い）
      rank.set(s, Math.max(0, ...score.values(), scoreOf(nameOf(s), q) + 0.5));
    }
    order = [...secs].sort((a, b) => (rank.get(b) ?? 0) - (rank.get(a) ?? 0));
    put(order);
  };
  /** 0件のときに出す、近い言葉（分類の名前・見本の名前と呼び名から） */
  let words: string[] | undefined;
  const near = root.querySelector<HTMLElement>("[data-search-near]");
  const suggest = (q: string) => {
    if (!near) return;
    words ??= secs.flatMap((s) => [
      s.querySelector("h2")?.textContent ?? "",
      ...(cards.get(s) ?? []).flatMap((c) => (c.dataset.alias ?? "").split("|")),
    ]);
    const list = q ? nearWords(words.filter(Boolean), q) : [];
    near.hidden = list.length === 0;
    near.replaceChildren(
      "近い言葉",
      ...list.map((w) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "hint";
        b.dataset.searchHint = w;
        b.textContent = w;
        return b;
      }),
    );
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
    const find = (words: string) =>
      pickItems(root, (card) => words !== "" && matches(card.dataset.q ?? "", words));
    let words = q;
    let all = find(words);
    // 見つからなければ、語尾（リスト・ウィンドウなど）を外してもう一度探す
    if (all === 0 && q && withoutTail(q) !== q) {
      words = withoutTail(q);
      all = find(words);
    }
    arrange(words);
    suggest(all === 0 ? q : "");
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
    fillPicked(root);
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
