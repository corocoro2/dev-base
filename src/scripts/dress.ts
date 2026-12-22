// 見本の着せ替え：パネルで選んだ色の組を、全部の見本が読む --dc-* に入れる。
// 選んだものはこの端末に残し（描画前に boot.js が戻す）、受け渡し URL の d= でも渡せる
import { unpackDress } from "../lib/dress-pack";
import { paletteDress, proposalFromId } from "../lib/palette";
import { DEFAULT_PICK, decodeShare, withoutKeys } from "../lib/share";
import { DRESS_KEY } from "../lib/store";
import { hooks } from "./hooks";

const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);
const root = document.documentElement;

/** 今の着せ替えの ID（なければ空） */
export function currentDress(): string {
  try {
    return (
      (JSON.parse(localStorage.getItem(DRESS_KEY) ?? "null") as { id?: string } | null)?.id ?? ""
    );
  } catch {
    return "";
  }
}

function clear(): void {
  for (const p of [...root.style]) if (p.startsWith("--dc-")) root.style.removeProperty(p);
}

function mark(id: string): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-dress]"))
    b.setAttribute("aria-pressed", String(b.dataset.dress === id));
  document.querySelector<HTMLElement>("[data-dress-box]")?.toggleAttribute("data-on", id !== "");
  document.dispatchEvent(new CustomEvent("dc-dress", { detail: id }));
}

/** 着せ替えの値。パネルのボタンにあればその値、配色案の ID（pl-…）ならその場で計算する */
function varsOf(id: string): Record<string, string> | null {
  if (!id) return null;
  const btn = document.querySelector<HTMLButtonElement>(`[data-dress="${CSS.escape(id)}"]`);
  if (btn?.dataset.v) return unpackDress(btn.dataset.v);
  const p = proposalFromId(id);
  return p ? paletteDress(p) : null;
}

/** ID の着せ替えを当てる。見つからなければ既定に戻して false */
export function wear(id: string): boolean {
  const vars = varsOf(id);
  clear();
  try {
    if (vars) localStorage.setItem(DRESS_KEY, JSON.stringify({ id, vars }));
    else localStorage.removeItem(DRESS_KEY);
  } catch {}
  if (vars) for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  mark(vars ? id : "");
  return Boolean(vars);
}

export function setupDress(): void {
  const shared = decodeShare(location.hash, DEFAULT_PICK);
  if (shared?.dress) {
    if (wear(shared.dress)) say("送られてきた色の組で見本を表示しています");
    history.replaceState(
      null,
      "",
      location.pathname + location.search + withoutKeys(location.hash, ["d"]),
    );
  } else {
    // boot.js が当てた値と、今のボタンの値を合わせ直す（色の計算が変わっていても追いつく）
    const id = currentDress();
    if (id) wear(id);
    else mark("");
  }
  const box = document.querySelector<HTMLDetailsElement>("[data-dress-box]");
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    const b = t?.closest<HTMLButtonElement>("[data-dress]");
    if (b) {
      hooks.reveal(b, () => {
        const ok = wear(b.dataset.dress ?? "");
        say(
          ok
            ? `見本の色を ${b.title || b.textContent?.trim() || b.dataset.dress} にしました`
            : "見本の色を既定に戻しました",
        );
      });
      return;
    }
    if (box?.open && t && !box.contains(t)) box.open = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && box?.open) {
      box.open = false;
      box.querySelector("summary")?.focus();
    }
  });
}
