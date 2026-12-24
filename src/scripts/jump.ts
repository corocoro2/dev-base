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

// 帯の両端では送りボタンを押せなくする
export function setupStrips(): void {
  for (const strip of document.querySelectorAll<HTMLElement>("[id][class~=strip]")) {
    const btns = document.querySelectorAll<HTMLButtonElement>(
      `[data-strip][aria-controls="${strip.id}"]`,
    );
    const sync = () => {
      const end = strip.scrollWidth - strip.clientWidth - 2;
      for (const b of btns)
        b.disabled = b.dataset.strip === "-1" ? strip.scrollLeft <= 2 : strip.scrollLeft >= end;
    };
    strip.addEventListener("scroll", sync, { passive: true });
    sync();
  }
}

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
    const t = e.target as Element | null;
    if (t?.closest("[data-jump-open]")) open();
    // 横並びの帯を1画面ぶん送る（マウスでは横スクロールしにくいため）
    else if (t?.closest("[data-strip]")) {
      const b = t.closest("[data-strip]") as HTMLElement;
      const strip = document.getElementById(b.getAttribute("aria-controls") ?? "");
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      strip?.scrollBy({
        left: Number(b.dataset.strip) * strip.clientWidth * 0.85,
        behavior: still ? "auto" : "smooth",
      });
    }
    // おまかせ：見本1件を選んで開く。一覧には大分類・分類の番号も入るので、3段の番号だけを使う
    else if (t?.closest("[data-random]")) {
      const all = [...known].filter((n) => n.split("-").length === 3);
      const no = all[Math.floor(Math.random() * all.length)];
      if (no) location.href = `${dlg.dataset.base}${no}/`;
    }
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
