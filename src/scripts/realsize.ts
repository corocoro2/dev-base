// 紙の見本を実物と同じ大きさで見る。画面ごとに 1mm の点の数が違うので、
// 手元のカード（短い辺 54mm）を当てて合わせてもらい、この端末に覚える
const KEY = "mm:v1";
const CSS_MM = 96 / 25.4;
/** 合わせる前の仮の値。スマホの画面は 1mm に約6点 */
const guess = () => (matchMedia("(pointer: coarse) and (max-width: 600px)").matches ? 6 : CSS_MM);

function saved(): number | undefined {
  try {
    const v = Number(localStorage.getItem(KEY));
    return v >= 2 && v <= 10 ? v : undefined;
  } catch {
    return undefined;
  }
}

/** この画面で 1mm にあたる点の数 */
export const mmNow = (): number => saved() ?? guess();

export function setupRealsize(): void {
  const box = document.querySelector<HTMLElement>("[data-real]");
  const show = document.querySelector<HTMLElement>("[data-detail] .show");
  const stage = show?.querySelector<HTMLElement>(".stage");
  const host = stage?.querySelector("dc-item");
  const button = box?.querySelector<HTMLButtonElement>("[data-real-on]");
  if (!box || !show || !stage || !host || !button) return;
  const range = box.querySelector<HTMLInputElement>("[data-real-mm]");
  const note = box.querySelector("[data-real-note]");
  const sheet = stage.classList.contains("sheet");
  const paperMm = Number(box.dataset.real);
  let mm = saved() ?? guess();
  let on = false;

  const paper = (): Element =>
    (!sheet &&
      [...(host.shadowRoot?.children ?? [])].find((x) => !/^(STYLE|LINK)$/.test(x.tagName))) ||
    stage;

  const apply = () => {
    show.toggleAttribute("data-realsize", on);
    document.querySelector("[data-detail]")?.toggleAttribute("data-wide", on);
    stage.style.width = stage.style.maxWidth = stage.style.zoom = "";
    button.setAttribute("aria-pressed", String(on));
    box.toggleAttribute("data-on", on);
    box.style.setProperty("--mm", `${mm}px`);
    note?.replaceChildren(
      saved() ? "この端末の画面に合わせてあります" : "まだ画面に合わせていません（目安の大きさ）",
    );
    if (!on) return;
    // 今の組みのまま（幅を固定して）倍率だけを変える
    const natural = stage.getBoundingClientRect().width;
    const now = paper().getBoundingClientRect().width;
    stage.style.width = `${natural}px`;
    stage.style.maxWidth = "none";
    stage.style.zoom = String((paperMm * mm) / now);
    const p = paper().getBoundingClientRect();
    const s = show.getBoundingClientRect();
    show.scrollLeft +=
      p.width > s.width ? p.left - s.left - 8 : (p.left + p.right - s.left - s.right) / 2;
  };

  if (range) range.value = String(mm);
  button.addEventListener("click", () => {
    // 幅を変えて見る（widths.ts）は先に解く
    if (!on) document.querySelector<HTMLButtonElement>('[data-width="0"]')?.click();
    on = !on;
    apply();
  });
  for (const b of document.querySelectorAll("[data-width]"))
    b.addEventListener("click", () => {
      if (!on) return;
      on = false;
      apply();
      // 幅のボタンが決めた1列表示は残す
      document
        .querySelector("[data-detail]")
        ?.toggleAttribute("data-wide", (b as HTMLElement).dataset.width !== "0");
    });
  range?.addEventListener("input", () => {
    mm = Number(range.value);
    try {
      localStorage.setItem(KEY, range.value);
    } catch {}
    apply();
  });
  // 印刷は、いつもの紙に収まる大きさで
  let back = false;
  addEventListener("beforeprint", () => {
    back = on;
    on = false;
    apply();
  });
  addEventListener("afterprint", () => {
    on = back;
    apply();
  });
  apply();
}
