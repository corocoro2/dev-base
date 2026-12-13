// 見本の詳細：幅を変えて見る。ボタンで幅を決めるか、枠の右下をつまんで変える。今の幅を出す
export function setupWidths(): void {
  const detail = document.querySelector<HTMLElement>("[data-detail]");
  const show = detail?.querySelector<HTMLElement>(".show[data-mode=snippet]");
  if (!detail || !show) return;
  const now = detail.querySelector<HTMLOutputElement>("[data-width-now]");
  const buttons = detail.querySelectorAll<HTMLButtonElement>("[data-width]");

  new ResizeObserver(() => {
    if (now) now.textContent = `${Math.round(show.getBoundingClientRect().width)}px`;
  }).observe(show);

  detail.addEventListener("click", (e) => {
    const b = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-width]");
    if (!b) return;
    const w = Number(b.dataset.width);
    // 2列では狭いので、幅を決めたら見本を1列にして広く使う
    detail.toggleAttribute("data-wide", w > 0);
    show.style.width = "";
    if (w > 0) show.style.setProperty("--w", `${w}px`);
    else show.style.removeProperty("--w");
    for (const x of buttons) x.setAttribute("aria-pressed", String(x === b));
  });
}
