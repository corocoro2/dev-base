// 見本の中で押したときの動き（タブの切り替え・窓の開閉・画面の切り替え）。
// 持ち帰り用の JavaScript（lib/code/behavior.ts）と同じ動きをする
import { press, setupLive } from "./live";

const tabOf = (e: Event): HTMLElement | undefined =>
  e
    .composedPath()
    .find((n): n is HTMLElement => n instanceof HTMLElement && n.getAttribute("role") === "tab");

function select(tab: HTMLElement, focus = false): void {
  const root = tab.getRootNode() as ShadowRoot | Document;
  const list = tab.closest('[role="tablist"]');
  if (!list || !(root instanceof ShadowRoot)) return;
  const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  tabs.forEach((t, i) => {
    t.setAttribute("aria-selected", String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    const p = panels[i];
    if (p && panels.length === tabs.length) p.hidden = t !== tab;
  });
  if (focus) tab.focus();
}

// —— 窓（モーダル） ——
// 閉じても見本の高さは変えない（下の並びを動かさない）。開き直すボタンを、同じ場所に出す
function closeDialog(dlg: HTMLElement): void {
  if (dlg.inert) return;
  const veil = dlg.closest<HTMLElement>(".sc");
  dlg.inert = true;
  dlg.style.visibility = "hidden";
  if (veil) veil.style.background = "none";
  const open = document.createElement("button");
  open.type = "button";
  open.className = "dc-reopen";
  open.textContent = "窓を開く";
  open.addEventListener("click", () => {
    open.remove();
    dlg.inert = false;
    dlg.style.visibility = "";
    if (veil) veil.style.background = "";
    dlg.querySelector<HTMLElement>("input, button")?.focus();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      dlg.animate([{ opacity: 0, translate: "0 12px" }, {}], { duration: 200, easing: "ease-out" });
  });
  dlg.getRootNode().appendChild(open);
  open.focus();
}
/** 窓の中の操作として受けたら true */
function dialogClick(e: Event): boolean {
  const path = e.composedPath().filter((n): n is HTMLElement => n instanceof HTMLElement);
  if (path[0]?.matches(".sc")) {
    const dlg = path[0].querySelector<HTMLElement>('[role="dialog"]');
    if (dlg) closeDialog(dlg);
    return true;
  }
  const btn = path.find((n) => n.localName === "button");
  const dlg = btn?.closest<HTMLElement>('[role="dialog"]');
  if (!btn || !dlg || !(dlg.closest(".sc") || "close" in btn.dataset)) return false;
  // 1つを選ぶ窓（並び順など）は、選んだ印を移してから閉じる
  if (btn.hasAttribute("aria-pressed")) {
    const mark = dlg.querySelector('[aria-pressed="true"] > [aria-hidden]');
    for (const b of dlg.querySelectorAll("[aria-pressed]"))
      b.setAttribute("aria-pressed", String(b === btn));
    if (mark) btn.append(mark);
  }
  closeDialog(dlg);
  return true;
}

/** 押して切り替わる部品（チェック・選択・開閉）を、実演で切り替える。見本の CSS は :checked / [open] を見ている */
function demoState(el: HTMLElement, on: boolean): void {
  const root = el.shadowRoot;
  const radios = [...(root?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? [])];
  if (radios.length > 0) {
    // 選ぶ部品は、入るたびに次へ送る
    const next = radios[(radios.findIndex((r) => r.checked) + 1) % radios.length];
    if (on && next) next.checked = true;
    return;
  }
  const box = root?.querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (box) box.checked = on;
  const details = root?.querySelector("details");
  if (details) details.open = on;
}

export function setupBehave(): void {
  setupLive();
  document.addEventListener("dc-demo", (e) => {
    const el = e.target as HTMLElement;
    if (el.dataset.trigger === "クリック") demoState(el, (e as CustomEvent<boolean>).detail);
  });
  document.addEventListener("click", (e) => {
    const tab = tabOf(e);
    if (tab) select(tab);
    else if (!dialogClick(e)) press(e);
    // 人が押して切り替えたら、自動の実演はしばらく休む（実演の切り替えでは click は起きない）
    const pressed = (e.target as Element | null)?.closest<HTMLElement>(
      'dc-item[data-trigger="クリック"]',
    );
    if (pressed) pressed.dataset.hand = String(Date.now());
    // 画面切替の見本：絵を押すか、右下のボタンで進む・戻る
    const btn = (e.target as Element | null)?.closest<HTMLElement>("[data-step]");
    const el = btn
      ? document.querySelector<HTMLElement>(`dc-item[data-id="${btn.dataset.step}"]`)
      : (e.target as Element | null)?.closest<HTMLElement>('dc-item[data-trigger="画面切替"]');
    if (!el) return;
    el.toggleAttribute("data-demo", !el.hasAttribute("data-demo"));
    // 手で動かしたら、自動の実演はしばらく休む（scripts/playback.ts）
    el.dataset.hand = String(Date.now());
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const dlg = e
        .composedPath()
        .find((n): n is HTMLElement => n instanceof HTMLElement && n.role === "dialog");
      if (dlg?.getRootNode() instanceof ShadowRoot) closeDialog(dlg);
    }
    const tab = tabOf(e);
    if (!tab) return;
    const tabs = [...(tab.closest('[role="tablist"]')?.querySelectorAll('[role="tab"]') ?? [])];
    const at = tabs.indexOf(tab);
    const n = tabs.length;
    const to = {
      ArrowRight: (at + 1) % n,
      ArrowDown: (at + 1) % n,
      ArrowLeft: (at - 1 + n) % n,
      ArrowUp: (at - 1 + n) % n,
      Home: 0,
      End: n - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(tabs[to] as HTMLElement, true);
  });
}
