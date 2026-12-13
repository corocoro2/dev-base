// 書体の見本：自由入力を全部の見本に反映し、太さを切り替える
export function setupSpecimen(): void {
  const input = document.querySelector<HTMLInputElement>("[data-specimen-input]");
  let upgraded = false;
  input?.addEventListener("input", () => {
    // 自由な文は見本の文の文字の外に出るので、書体の全体の CSS に切り替える（1回だけ）
    if (!upgraded) {
      upgraded = true;
      for (const link of document.querySelectorAll<HTMLLinkElement>("link[data-font-full]")) {
        const full = link.dataset.fontFull;
        if (full && !link.href.endsWith(full)) link.href = full;
      }
    }
    const text = input.value.trim();
    for (const el of document.querySelectorAll<HTMLElement>("[data-specimen]"))
      el.textContent = text || (el.dataset.default ?? "");
  });

  document.addEventListener("click", (e) => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-weight]");
    if (!btn) return;
    const group = btn.parentElement;
    const root = group?.parentElement?.querySelector<HTMLElement>("[data-specimen-root]");
    if (!root) return;
    root.style.fontWeight = btn.dataset.weight ?? "";
    for (const b of group?.querySelectorAll("[data-weight]") ?? [])
      b.setAttribute("aria-pressed", String(b === btn));
  });
}
