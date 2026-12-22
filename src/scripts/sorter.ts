// 分類ページの並べ替え・絞り込み。DOM の順番ごと並べ替えるので、キーボードの移動順も見た目と揃う
import { hooks } from "./hooks";

export function setupSorter(): void {
  const box = document.querySelector<HTMLElement>("[data-sorter]");
  const grid = document.querySelector<HTMLElement>("ol.grid");
  if (!box || !grid) return;
  const cards = [...grid.querySelectorAll<HTMLElement>(":scope > li")];
  const sortSel = box.querySelector<HTMLSelectElement>("[data-sort]");
  const filterSels = [...box.querySelectorAll<HTMLSelectElement>("[data-filter]")];
  const shown = box.querySelector<HTMLElement>("[data-shown]");
  const params = new URLSearchParams(location.search);

  // URL から復元（選択肢にない値は無視）
  const restore = (sel: HTMLSelectElement, key: string) => {
    const v = params.get(key);
    if (v !== null && [...sel.options].some((o) => o.value === v)) sel.value = v;
  };
  if (sortSel) restore(sortSel, "sort");
  for (const s of filterSels) restore(s, s.dataset.filter ?? "");

  const apply = (): void => {
    const key = sortSel?.value ?? "no";
    const sorted =
      key === "no"
        ? cards
        : [...cards].sort(
            (a, b) =>
              Number(a.getAttribute(`data-s-${key}`)) - Number(b.getAttribute(`data-s-${key}`)),
          );
    grid.append(...sorted);
    let n = 0;
    for (const card of cards) {
      const ok = filterSels.every((s) => {
        if (!s.value) return true;
        return (card.getAttribute(`data-f-${s.dataset.filter}`) ?? "").split("|").includes(s.value);
      });
      card.hidden = !ok;
      if (ok) n++;
    }
    if (shown) shown.textContent = String(n);
    // URL に残す（既定値は書かない）
    const q = new URLSearchParams();
    if (key !== "no") q.set("sort", key);
    for (const s of filterSels) if (s.value) q.set(s.dataset.filter ?? "", s.value);
    const qs = q.toString();
    history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
  };
  box.addEventListener("change", () => hooks.shuffle(cards, apply));
  if (params.size > 0) apply();
}
