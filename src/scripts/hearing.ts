// 用途別ヒアリング：1問ずつ出し、答えを端末に残し、URL（#v=1&h=…&a=…）にも映す。
// 自由記述は端末だけ（URL には入れない）。設計は docs/hearing.md
import {
  type Answer,
  type Answers,
  asks,
  decodeHearing,
  eachOf,
  encodeHearing,
  type Question,
} from "../lib/hearing";

const KEY = "hearing:v1";
const MODE_KEY = "hearing-mode:v1";
const say = (text: string) => document.getElementById("announce")?.replaceChildren(text);

function load(purpose: string): Answers {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const v = all?.[purpose];
    return v && typeof v === "object" ? (v as Answers) : {};
  } catch {
    return {};
  }
}
function save(purpose: string, answers: Answers): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
    all[purpose] = answers;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}

const STATE_NAME = { d: "決めた", l: "あとで", n: "不要", todo: "まだ" } as const;

export function setupHearing(): void {
  const root = document.querySelector<HTMLElement>("[data-hearing]");
  if (!root) return;
  const purpose = root.dataset.hearing ?? "";
  const when = JSON.parse(root.dataset.when ?? "{}") as Record<string, Question["when"]>;
  const sections = [...root.querySelectorAll<HTMLElement>("section[data-hq]")];
  const ids = sections.map((s) => s.dataset.hq ?? "");
  const qOf = (id: string): Question => ({ id, when: when[id] }) as unknown as Question;
  const titleOf = (id: string) =>
    root.querySelector(`#q-${CSS.escape(id)}`)?.textContent?.trim() ?? id;

  let answers: Answers = load(purpose);
  const shared = decodeHearing(location.hash);
  if (shared?.purpose === purpose) {
    // 送られてきた答え：選択肢と見本だけ。端末の文章は同じ質問に残す
    for (const [k, a] of Object.entries(answers)) {
      const s = shared.answers[k];
      if (a.t && s) s.t = a.t;
    }
    answers = shared.answers;
    save(purpose, answers);
    say("送られてきた答えを読み込みました");
  }

  const live = () => ids.filter((id) => id === "summary" || asks(qOf(id), answers));
  let now = live()[0] ?? "summary";

  const sync = (id: string) => {
    const sec = root.querySelector<HTMLElement>(`section[data-hq="${id}"]`);
    if (!sec) return;
    const a = answers[id];
    const v = new Set(a?.s === "d" ? (a.v ?? []) : []);
    for (const b of sec.querySelectorAll<HTMLButtonElement>("[data-opt]"))
      b.setAttribute("aria-pressed", String(v.has(b.dataset.opt ?? "")));
    const each = a?.s === "d" ? eachOf(a) : {};
    for (const b of sec.querySelectorAll<HTMLButtonElement>("[data-each]"))
      b.setAttribute("aria-pressed", String((each[b.dataset.each ?? ""] ?? "l") === b.dataset.to));
    for (const b of sec.querySelectorAll<HTMLButtonElement>("[data-hear-pick]"))
      b.setAttribute("aria-pressed", String(v.has(b.dataset.hearPick ?? "")));
    const ta = sec.querySelector<HTMLTextAreaElement>("[data-text]");
    if (ta && document.activeElement !== ta) ta.value = a?.t ?? "";
    for (const b of sec.querySelectorAll<HTMLButtonElement>("[data-set]"))
      b.setAttribute("aria-pressed", String(a?.s === b.dataset.set));
  };

  const paint = () => {
    const on = live();
    for (const li of root.querySelectorAll<HTMLElement>("[data-toc]")) {
      const id = li.dataset.toc ?? "";
      li.hidden = !on.includes(id);
      li.dataset.s = id === "summary" ? "" : (answers[id]?.s ?? "todo");
      const a = li.querySelector("a");
      if (id === now) a?.setAttribute("aria-current", "step");
      else a?.removeAttribute("aria-current");
      if (a && id !== "summary")
        a.setAttribute(
          "aria-label",
          `${titleOf(id)}（${STATE_NAME[(answers[id]?.s ?? "todo") as keyof typeof STATE_NAME]}）`,
        );
    }
    // 段ごとの進み具合（聞く質問のうち、答えたもの）
    const nowStage = root.querySelector<HTMLElement>(`section[data-hq="${now}"]`)?.dataset.stage;
    for (const st of root.querySelectorAll<HTMLElement>(".stages li")) {
      const qs = on.filter(
        (id) =>
          root.querySelector<HTMLElement>(`section[data-hq="${id}"]`)?.dataset.stage ===
          st.dataset.stage,
      );
      const done = qs.filter((id) => answers[id]).length;
      st.style.setProperty("--done", `${qs.length ? (done / qs.length) * 100 : 0}%`);
      st.toggleAttribute("data-now", st.dataset.stage === nowStage);
    }
    const qs = on.filter((x) => x !== "summary");
    const i = qs.indexOf(now);
    const pos = root.querySelector<HTMLElement>(`section[data-hq="${now}"] [data-hear-pos]`);
    if (pos)
      pos.textContent = `${pos.closest("section")?.dataset.stage} ・ ${i + 1} / ${qs.length}`;
    const back = root.querySelector<HTMLButtonElement>(`section[data-hq="${now}"] .back`);
    if (back) back.disabled = i === 0;
    if (now === "summary") summary();
  };

  const store = () => {
    save(purpose, answers);
    history.replaceState(
      null,
      "",
      location.pathname + location.search + encodeHearing(purpose, answers),
    );
    paint();
  };

  const show = (id: string, focus = true) => {
    now = id;
    for (const s of sections) s.hidden = s.dataset.hq !== id;
    sync(id);
    paint();
    if (focus) {
      root.querySelector<HTMLElement>(`#q-${CSS.escape(id)}`)?.focus({ preventScroll: true });
      const top = root.getBoundingClientRect().top + scrollY - 70;
      if (scrollY > top) scrollTo({ top, behavior: "instant" as ScrollBehavior });
    }
  };

  const step = (d: number) => {
    const on = live();
    const next = on[Math.min(on.length - 1, Math.max(0, on.indexOf(now) + d))];
    if (next) show(next);
  };

  const set = (id: string, a: Answer | undefined) => {
    if (a) answers[id] = a;
    else delete answers[id];
    sync(id);
    store();
  };

  // —— 答える操作 ——
  root.addEventListener("click", (e) => {
    const t = (e.target as Element).closest<HTMLElement>(
      "[data-opt],[data-each],[data-hear-pick],[data-set],[data-go],[data-jump],[data-hear-mode],[data-hear-copy],[data-hear-print],[data-hear-reset]",
    );
    if (!t) return;
    const sec = t.closest<HTMLElement>("section[data-hq]");
    const id = sec?.dataset.hq ?? "";
    const a = answers[id];
    const vals = a?.s === "d" ? [...(a.v ?? [])] : [];
    if (t.dataset.opt) {
      const one = sec?.dataset.kind === "one";
      const o = t.dataset.opt;
      const next = vals.includes(o) ? vals.filter((x) => x !== o) : one ? [o] : [...vals, o];
      set(id, next.length ? { s: "d", v: next, ...(a?.t ? { t: a.t } : {}) } : undefined);
      // 1つ選ぶ質問は、選んだら少し待って次へ（取り消しやすいように、すぐには進まない）
      if (one && next.length) setTimeout(() => now === id && step(1), 420);
    } else if (t.dataset.each) {
      const each = eachOf(a?.s === "d" ? a : undefined);
      each[t.dataset.each] = t.dataset.to ?? "l";
      const v = Object.entries(each)
        .filter(([, x]) => x !== "l")
        .map(([k, x]) => `${k}=${x}`);
      set(id, v.length ? { s: "d", v } : undefined);
    } else if (t.dataset.hearPick) {
      const o = t.dataset.hearPick;
      const on = !vals.includes(o);
      const next = on ? [...vals, o] : vals.filter((x) => x !== o);
      set(id, next.length ? { s: "d", v: next } : undefined);
      // 選んだ見本はお気に入りにも入れる（プレビュー・書き出しにそのままつなぐ）。外すときは触らない
      const fav = t.closest(".card")?.querySelector<HTMLButtonElement>("[data-fav]");
      if (on && fav?.getAttribute("aria-pressed") === "false") fav.click();
    } else if (t.dataset.set) {
      const s = t.dataset.set as "l" | "n";
      set(id, a?.s === s ? undefined : { s });
      if (a?.s !== s) step(1);
    } else if (t.dataset.go) {
      step(Number(t.dataset.go));
    } else if (t.dataset.jump) {
      e.preventDefault();
      show(t.dataset.jump);
    } else if (t.dataset.hearMode) {
      mode(t.dataset.hearMode);
    } else if (t.hasAttribute("data-hear-copy")) {
      navigator.clipboard
        .writeText(location.href)
        .then(() => say("URL をコピーしました。書き込んだ文章は入っていません"))
        .catch(() => say("コピーできませんでした"));
    } else if (t.hasAttribute("data-hear-print")) {
      print();
    } else if (t.hasAttribute("data-hear-reset")) {
      if (!confirm("この用途の答えをすべて消します。よろしいですか？")) return;
      answers = {};
      for (const s of sections) sync(s.dataset.hq ?? "");
      store();
      show(live()[0] ?? "summary");
      say("答えを消しました");
    }
  });

  root.addEventListener("input", (e) => {
    const ta = e.target as HTMLTextAreaElement;
    if (!ta.matches("[data-text]")) return;
    const id = ta.closest<HTMLElement>("section[data-hq]")?.dataset.hq ?? "";
    const t = ta.value.slice(0, 2000);
    set(id, t.trim() ? { s: "d", t } : undefined);
  });

  // ← → で前後（入力中は除く）
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as Element;
    if (el.closest("input,textarea,select,[contenteditable],dialog")) return;
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
  });

  // —— 使い方（相手が答える／見せながら入力する）——
  const mode = (m: string) => {
    root.toggleAttribute("data-guide", m === "guide");
    for (const b of root.querySelectorAll<HTMLButtonElement>("[data-hear-mode]"))
      b.setAttribute("aria-pressed", String(b.dataset.hearMode === m));
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {}
  };
  // 送られてきた URL を開いた人は「相手が答える」から
  let m = "answer";
  try {
    m = shared ? "answer" : (localStorage.getItem(MODE_KEY) ?? "answer");
  } catch {}
  mode(m);

  // —— まとめ ——
  function summary(): void {
    const box = root?.querySelector<HTMLElement>("[data-hear-sum]");
    if (!box || !root) return;
    const on = live().filter((x) => x !== "summary");
    const groups: Record<string, string[]> = { d: [], l: [], n: [], todo: [] };
    for (const id of on) (groups[answers[id]?.s ?? "todo"] as string[]).push(id);
    const t = root.querySelector("[data-hear-tally]");
    if (t)
      t.textContent = `決めた ${groups.d?.length} ・ あとで ${groups.l?.length} ・ 不要 ${groups.n?.length} ・ まだ聞いていない ${groups.todo?.length}`;
    const col = (key: keyof typeof groups, title: string) => {
      const wrap = document.createElement("section");
      const h = document.createElement("h3");
      h.textContent = `${title}（${groups[key]?.length}）`;
      const dl = document.createElement("dl");
      for (const id of groups[key] ?? []) {
        const dt = document.createElement("dt");
        const link = document.createElement("a");
        link.href = `#q-${id}`;
        link.dataset.jump = id;
        link.textContent = titleOf(id);
        dt.append(link);
        dl.append(dt);
        if (key === "d") {
          const dd = document.createElement("dd");
          dd.textContent = valueText(id);
          dl.append(dd);
        }
      }
      wrap.append(h, dl);
      return wrap;
    };
    box.replaceChildren(
      col("d", "決めたこと"),
      col("l", "あとで決める"),
      col("todo", "まだ聞いていない"),
      col("n", "不要"),
    );
  }

  function valueText(id: string): string {
    const a = answers[id];
    const sec = root?.querySelector<HTMLElement>(`section[data-hq="${id}"]`);
    if (!a || !sec) return "";
    const label = (sel: string) => sec.querySelector(sel)?.textContent?.trim() ?? "";
    const parts: string[] = [];
    for (const v of a.v ?? []) {
      const [k, x] = v.split("=");
      if (x) {
        if (x === "y") parts.push(label(`#e-${id}-${k}`));
      } else {
        parts.push(
          label(`[data-opt="${k}"]`) ||
            sec
              .querySelector(`[data-hear-pick="${k}"]`)
              ?.closest(".card")
              ?.querySelector(".no a")
              ?.textContent?.trim() ||
            (k as string),
        );
      }
    }
    if (sec.dataset.kind === "each") {
      const no = (a.v ?? []).filter((v) => v.endsWith("=n")).length;
      return `必要：${parts.join("、") || "なし"}${no ? `（不要 ${no}）` : ""}`;
    }
    return [parts.join("、"), a.t ?? ""].filter(Boolean).join("\n");
  }

  for (const s of sections) sync(s.dataset.hq ?? "");
  // URL に答えを映しておく（コピーしやすいように）
  store();
  show(now, false);
  // 準備ができるまでは押せないようにしてある（先に押した答えが消えないように）
  root.inert = false;
}
