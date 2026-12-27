// 押すと変わる見本に添える、短い JavaScript（持ち帰り用）。
// サイトの中の見本は scripts/behave.ts が同じ動きをさせる。書き方を変えるときは両方を直す
export interface BehaviorInput {
  id: string;
  html: string;
  trigger?: string | undefined;
}

export function behavior({ id, html, trigger }: BehaviorInput): string {
  if (trigger === "画面切替")
    return `// 押すたびに、前の画面と次の画面を切り替える
document.querySelectorAll(".dc-${id} .sw").forEach((sw) => {
  sw.addEventListener("click", () => sw.classList.toggle("is-next"));
});`;
  if (/role="tablist"/.test(html))
    return `// 押したタブを選ぶ。← → ↑ ↓・Home・End のキーでも動く。
// 中身（role="tabpanel"）をタブと同じ数・同じ順に置くと、選んだ番号の中身だけを出す
document.querySelectorAll(".dc-${id}").forEach((root) => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const select = (next) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === next));
      tab.tabIndex = i === next ? 0 : -1;
      if (panels.length === tabs.length) panels[i].hidden = i !== next;
    });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
    tab.addEventListener("keydown", (e) => {
      const last = tabs.length - 1;
      const to = {
        ArrowRight: i === last ? 0 : i + 1,
        ArrowDown: i === last ? 0 : i + 1,
        ArrowLeft: i === 0 ? last : i - 1,
        ArrowUp: i === 0 ? last : i - 1,
        Home: 0,
        End: last,
      }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(to);
      tabs[to].focus();
    });
  });
});`;
  if (/class="sc"/.test(html) && /role="dialog"/.test(html))
    return `// 窓の開閉。開くボタンに data-open="${id}" を付けて使う（付けるまでは開いたまま置かれる）。
// 窓の中のボタン・後ろの幕・Esc で閉じ、押したボタンへ戻る。開いている間、Tab は窓の中だけを回る
document.querySelectorAll(".dc-${id}").forEach((root) => {
  const openers = document.querySelectorAll('[data-open="${id}"]');
  if (openers.length === 0) return;
  const veil = root.querySelector(".sc");
  const dialog = root.querySelector('[role="dialog"]');
  const stops = () => [...dialog.querySelectorAll("button, input, select, textarea, a[href]")];
  let from;
  dialog.setAttribute("aria-modal", "true");
  Object.assign(root.style, { position: "fixed", inset: "0", zIndex: "100", padding: "0", display: "none" });
  Object.assign(veil.style, { boxSizing: "border-box", width: "100%", height: "100dvh", borderRadius: "0" });
  const close = () => {
    root.style.display = "none";
    from?.focus();
  };
  openers.forEach((b) => b.addEventListener("click", () => {
    from = b;
    root.style.display = "grid";
    stops()[0]?.focus();
  }));
  root.addEventListener("click", (e) => {
    if (e.target === veil || e.target.closest("button")) close();
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    if (e.key !== "Tab") return;
    const all = stops();
    const edge = e.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement !== edge) return;
    e.preventDefault();
    (e.shiftKey ? all.at(-1) : all[0]).focus();
  });
});`;
  if (/role="tooltip"/.test(html) && /aria-describedby/.test(html))
    return `// 説明は、印に重ねるかキーで選んだ時だけ出す。Esc でも消える
document.querySelectorAll(".dc-${id}").forEach((root) => {
  const tip = root.querySelector('[role="tooltip"]');
  const show = (on) => {
    tip.style.visibility = on ? "" : "hidden";
  };
  root.querySelectorAll("[aria-describedby]").forEach((b) => {
    b.addEventListener("pointerenter", () => show(true));
    b.addEventListener("pointerleave", () => show(false));
    b.addEventListener("focus", () => show(true));
    b.addEventListener("blur", () => show(false));
    b.addEventListener("keydown", (e) => e.key === "Escape" && show(false));
  });
  show(false);
});`;
  if (/<header|<nav/.test(html) && /<button[^>]*class="mb"/.test(html))
    return `// 3本線のボタンで、帯の下にメニューを開く。中身は帯の中のリンクから作る。Esc か、もう一度押すと閉じる
document.querySelectorAll(".dc-${id}").forEach((root) => {
  const button = root.querySelector(".mb");
  const bar = button.closest("header, .i") ?? button.parentElement;
  const inBar = bar.querySelectorAll("nav a");
  const links = inBar.length ? inBar : root.querySelectorAll("nav a");
  let ground = bar;
  while (ground && getComputedStyle(ground).backgroundColor === "rgba(0, 0, 0, 0)") ground = ground.parentElement;
  const menu = document.createElement("div");
  menu.id = "menu-${id}";
  menu.hidden = true;
  menu.style.background = ground ? getComputedStyle(ground).backgroundColor : "#fff";
  menu.style.color = getComputedStyle(button).color;
  links.forEach((link) => {
    const a = document.createElement("a");
    a.href = link.getAttribute("href");
    a.textContent = link.textContent;
    a.style.cssText = "display:block;padding:15px 20px;border-top:1px solid;color:inherit;font-weight:700;text-decoration:none";
    menu.append(a);
  });
  let after = bar;
  while (after !== root && /flex|grid/.test(getComputedStyle(after.parentElement).display)) after = after.parentElement;
  if (after === root) root.append(menu);
  else after.after(menu);
  button.setAttribute("aria-controls", menu.id);
  const open = (on) => {
    menu.hidden = !on;
    button.setAttribute("aria-expanded", String(on));
  };
  open(false);
  button.addEventListener("click", () => open(menu.hidden));
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || menu.hidden) return;
    open(false);
    button.focus();
  });
});`;
  return "";
}
