// 配色案のページ：色を選ぶたびに案を作り直し、#c= に色を残す（送ればそのまま開ける）
import { contrast } from "../lib/color/wcag";
import {
  isNeutral,
  PALETTE_ROLES,
  type Proposal,
  paletteCss,
  paletteId,
  proposals,
  toHex6,
} from "../lib/palette";
import { onColor } from "../lib/preview";
import { currentDress, wear } from "./dress";

const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);

async function copy(text: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    say(done);
  } catch {
    say("コピーできませんでした");
  }
}

/** 地の上で文字として読めるメイン（リンクの色） */
function mainText(p: Proposal): string {
  const c = p.colors;
  return contrast(c.main, c.base) >= 4.5 ? c.main : c.deep;
}

export function setupPalette(): void {
  const root = document.querySelector<HTMLElement>("[data-palette]");
  const list = root?.querySelector<HTMLOListElement>("[data-palette-list]");
  const tpl = root?.querySelector<HTMLTemplateElement>("[data-palette-tpl]");
  const well = root?.querySelector<HTMLInputElement>("[data-palette-color]");
  const field = root?.querySelector<HTMLInputElement>("[data-palette-hex]");
  if (!root || !list || !tpl || !well || !field) return;
  const note = root.querySelector<HTMLElement>("[data-palette-note]");
  const picks = root.querySelectorAll<HTMLButtonElement>("[data-palette-pick]");
  let hex = "";
  let current: Proposal[] = [];

  const syncWear = () => {
    const id = currentDress();
    list.querySelectorAll<HTMLButtonElement>("[data-wear]").forEach((b, i) => {
      b.setAttribute("aria-pressed", String(id === paletteId(hex, i)));
    });
  };

  const render = () => {
    current = proposals(hex);
    note?.toggleAttribute("hidden", !isNeutral(hex));
    list.replaceChildren(
      ...current.map((p, i) => {
        const li = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
        li.dataset.plan = p.relation.id;
        (li.querySelector(".n") as HTMLElement).textContent = `案${i + 1}`;
        (li.querySelector(".t") as HTMLElement).textContent = p.relation.label;
        (li.querySelector(".rule") as HTMLElement).textContent = p.relation.rule;
        for (const r of PALETTE_ROLES) {
          const v = p.colors[r.key];
          const cell = li.querySelector(`[data-role="${r.key}"]`) as HTMLElement;
          (cell.querySelector("i") as HTMLElement).style.background = v;
          (cell.querySelector(".hx") as HTMLElement).textContent = v;
          cell.querySelector("button")?.setAttribute("aria-label", `${r.label} ${v} をコピー`);
          cell.querySelector("button")?.setAttribute("data-copy", v);
        }
        const s = li.style;
        for (const [k, v] of Object.entries(p.colors)) s.setProperty(`--p-${k}`, v);
        s.setProperty("--p-on", onColor(p.colors.main));
        s.setProperty("--p-on-accent", onColor(p.colors.accent));
        s.setProperty("--p-main-text", mainText(p));
        const checks = li.querySelector(".checks") as HTMLElement;
        checks.replaceChildren(
          ...p.checks.map((c) => {
            const row = document.createElement("li");
            const ok = c.ratio >= c.need;
            row.className = ok ? "ok" : "ng";
            const name = document.createElement("span");
            name.textContent = c.label;
            const val = document.createElement("b");
            val.textContent = `${(Math.floor(c.ratio * 100) / 100).toFixed(2)}：1（${ok ? "満たす" : `${c.need} に届かない`}）`;
            row.append(name, val);
            return row;
          }),
        );
        (li.querySelector("[data-wear]") as HTMLElement).dataset.wear = String(i);
        (li.querySelector("[data-css]") as HTMLElement).dataset.css = String(i);
        return li;
      }),
    );
    for (const b of picks) b.setAttribute("aria-pressed", String(b.dataset.palettePick === hex));
    syncWear();
  };

  const choose = (raw: string, from?: HTMLInputElement) => {
    const next = toHex6(raw);
    field.setAttribute("aria-invalid", String(!next));
    if (!next) return;
    if (from !== field) field.value = next;
    if (from !== well) well.value = next;
    if (next === hex) return;
    hex = next;
    history.replaceState(null, "", `${location.pathname}${location.search}#c=${hex.slice(1)}`);
    render();
  };

  well.addEventListener("input", () => choose(well.value, well));
  field.addEventListener("input", () => choose(field.value, field));
  root.addEventListener("click", (e) => {
    const t = (e.target as Element).closest<HTMLElement>(
      "[data-palette-pick],[data-copy],[data-wear],[data-css]",
    );
    if (!t) return;
    if (t.dataset.palettePick) {
      choose(t.dataset.palettePick);
      say(`メインの色を ${hex} にしました`);
    } else if (t.dataset.copy) {
      void copy(t.dataset.copy, `${t.dataset.copy} をコピーしました`);
    } else if (t.dataset.wear !== undefined) {
      const n = Number(t.dataset.wear);
      const id = paletteId(hex, n);
      const on = currentDress() === id;
      wear(on ? "" : id);
      say(on ? "見本の色を既定に戻しました" : `案${n + 1}の色を見本に着せました`);
    } else if (t.dataset.css !== undefined) {
      const p = current[Number(t.dataset.css)];
      if (p) void copy(paletteCss(p), "CSS 変数をコピーしました");
    }
  });
  document.addEventListener("dc-dress", syncWear);

  const fromHash = /(?:^#|&)c=([0-9a-fA-F]{6})\b/.exec(location.hash)?.[1];
  choose(fromHash ? `#${fromHash}` : (root.dataset.first ?? "#8c6f5a"));
}
