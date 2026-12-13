// 言葉で探す（pages/search）：入れた言葉に合う見本だけを出す。言葉は URL の ?q= に残す
import { matches } from "../lib/search";
import { pickItems } from "./all-items";

export function setupSearch(): void {
  const root = document.querySelector<HTMLElement>("[data-search]");
  const input = root?.querySelector<HTMLInputElement>("input[type=search]");
  if (!root || !input) return;
  const count = root.querySelector<HTMLElement>("[data-search-count]");
  const hints = root.querySelector<HTMLElement>("[data-search-hints]");
  const present = root.querySelector<HTMLElement>("[data-search-present]");

  const run = () => {
    const q = input.value.trim();
    const n = q
      ? pickItems(root, (card) => matches(card.dataset.q ?? "", q))
      : pickItems(root, () => false);
    if (count)
      count.textContent = !q
        ? ""
        : n > 0
          ? `${n}件`
          : "見つかりませんでした。言葉を減らすか、別の言い方で探してください";
    if (hints) hints.hidden = n > 0;
    if (present) present.hidden = n === 0;
    const url = new URL(location.href);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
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
    const h = (e.target as Element | null)?.closest<HTMLElement>("[data-search-hint]");
    if (!h) return;
    input.value = h.dataset.searchHint ?? "";
    run();
    input.focus();
  });

  input.value = new URLSearchParams(location.search).get("q") ?? "";
  run();
  if (!input.value) input.focus();
}
