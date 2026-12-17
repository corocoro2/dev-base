// 番号で移動のダイアログ。/ キー（入力中でないとき）か [data-jump-open] で開く
import { normalizeNumber } from "../lib/jump";
import { isWords } from "../lib/search";

// 見本の詳細で ← → を押すと前後の見本へ（入力中・修飾キー・発表中は除く）
// @made:pager
export function setupPager(): void {
  const pager = document.querySelector<HTMLElement>("[data-pager]");
  if (!pager) return;
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const rel = e.key === "ArrowLeft" ? "prev" : e.key === "ArrowRight" ? "next" : "";
    if (!rel || document.querySelector("dialog[open], html[data-present]")) return;
    const t = e.target as HTMLElement | null;
    if (
      t?.closest(
        "input, textarea, select, [contenteditable], dc-item, [role=tablist], [role=slider]",
      )
    )
      return;
    const a = pager.querySelector<HTMLAnchorElement>(`a[rel="${rel}"]`);
    if (!a) return;
    e.preventDefault();
    location.href = a.href;
  });
}
// @made:end

export function setupJump(): void {
  const dlg = document.getElementById("jump") as HTMLDialogElement | null;
  const form = dlg?.querySelector<HTMLFormElement>("[data-jump-form]");
  const input = dlg?.querySelector<HTMLInputElement>("input");
  const error = dlg?.querySelector<HTMLElement>(".error");
  if (!dlg || !form || !input || !error) return;
  const known = new Set((dlg.dataset.known ?? "").split(" "));

  const open = () => {
    error.textContent = "";
    input.value = "";
    dlg.showModal();
    input.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || dlg.open) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest("input, textarea, select, [contenteditable]")) return;
    e.preventDefault();
    open();
  });
  document.addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest("[data-jump-open]")) open();
  });
  dlg.querySelector("[data-jump-close]")?.addEventListener("click", () => dlg.close());
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (isWords(input.value)) {
      location.href = `${dlg.dataset.search}?q=${encodeURIComponent(input.value.trim())}`;
      return;
    }
    const no = normalizeNumber(input.value);
    if (!no) {
      error.textContent = "番号の形が読めません。例：07-03-05";
      return;
    }
    if (!known.has(no)) {
      error.textContent = `${no} はありません。`;
      return;
    }
    location.href = `${dlg.dataset.base}${no}/`;
  });
}
