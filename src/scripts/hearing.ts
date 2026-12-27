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
import { DEFAULT_PICK, encodeShare } from "../lib/share";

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
  const rules = JSON.parse(root.dataset.rules ?? "{}") as Record<
    string,
    Pick<Question, "when" | "unless" | "retired">
  >;
  const sections = [...root.querySelectorAll<HTMLElement>("section[data-hq]")];
  const ids = sections.map((s) => s.dataset.hq ?? "");
  const qOf = (id: string) => ({ id, ...rules[id] });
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

  // 聞く範囲：まず数問だけ（data-first）か、全部か。途中まで答えてあれば全部から始める
  const firsts = new Set(
    sections.filter((s) => s.hasAttribute("data-first")).map((s) => s.dataset.hq ?? ""),
  );
  let all = Object.keys(answers).some((id) => !firsts.has(id));
  const every = () => ids.filter((id) => id === "summary" || asks(qOf(id), answers));
  const live = () => every().filter((id) => all || id === "summary" || firsts.has(id));
  let now = live()[0] ?? "summary";

  const sync = (id: string) => {
    const sec = root.querySelector<HTMLElement>(`section[data-hq="${id}"]`);
    if (!sec) return;
    // 選んである見本は、はじめに出す数に入っていなくても見せる
    for (const x of answers[id]?.v ?? [])
      sec
        .querySelector(`[data-hear-pick="${x}"]`)
        ?.closest("[data-rest]")
        ?.removeAttribute("data-rest");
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
      st.hidden = qs.length === 0;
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

  const scope = (to: boolean) => {
    all = to;
    for (const b of root.querySelectorAll<HTMLButtonElement>(".mode [data-hear-scope]"))
      b.setAttribute("aria-pressed", String((b.dataset.hearScope === "all") === all));
  };

  const show = (id: string, focus = true) => {
    // まとめから、まだ聞いていない質問を開いたときは、全部を聞く側に切り替える
    if (!live().includes(id)) scope(true);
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

  /** 続きを聞くとき、もう答えた質問は通らない（一覧からは、いつでも開いて直せる） */
  const passed = new Set<string>();
  const pass = () => {
    passed.clear();
    for (const id of Object.keys(answers)) passed.add(id);
  };
  const step = (d: number) => {
    const on = d < 0 ? live() : live().filter((id) => id === now || !passed.has(id));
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
      "[data-opt],[data-each],[data-hear-pick],[data-set],[data-go],[data-jump],[data-hear-mode],[data-hear-scope],[data-hear-copy],[data-hear-more-items],[data-hear-rest-no],[data-hear-build],[data-hear-print],[data-hear-reset]",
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
    } else if (t.hasAttribute("data-hear-more-items")) {
      const box = t.closest<HTMLElement>("[data-few]");
      box?.removeAttribute("data-few");
      t.parentElement?.remove();
      box?.querySelector<HTMLElement>("[data-rest] [data-hear-pick]")?.focus();
    } else if (t.hasAttribute("data-hear-rest-no")) {
      const each = eachOf(a?.s === "d" ? a : undefined);
      for (const b of sec?.querySelectorAll<HTMLElement>('[data-to="n"]') ?? [])
        each[b.dataset.each ?? ""] ??= "n";
      set(id, { s: "d", v: Object.entries(each).map(([k, x]) => `${k}=${x}`) });
      say("残りをすべて不要にしました");
    } else if (t.hasAttribute("data-hear-build")) {
      // 戻ってきたときに次の質問から始まるよう、答えとして残してから移る
      if (sec?.dataset.kind === "build") set(id, { s: "d" });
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
    } else if (t.dataset.hearScope) {
      scope(t.dataset.hearScope === "all");
      if (all) pass();
      else passed.clear();
      // 全部にしたら、まだ聞いていない最初の質問へ。絞ったら、範囲の中に戻す
      const on = live();
      const rest = on.find((x) => x !== "summary" && !answers[x]);
      show(now === "summary" ? (rest ?? now) : on.includes(now) ? now : (on[0] ?? now));
    } else if (t.dataset.hearCopy) {
      const text = t.dataset.hearCopy === "text";
      navigator.clipboard
        .writeText(text ? asText() : location.href)
        .then(() =>
          note(
            text
              ? "文章でコピーしました。書き込んだ文章も入っています"
              : "URL をコピーしました。書き込んだ文章は入っていません",
          ),
        )
        .catch(() => note("コピーできませんでした。印刷・PDF を使ってください"));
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
  const note = (text: string) =>
    root.querySelector("[data-hear-note]")?.replaceChildren(document.createTextNode(text));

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
    const on = every().filter((x) => x !== "summary");
    const rest = on.filter((x) => !firsts.has(x)).length;
    const more = root.querySelector<HTMLElement>("[data-hear-more]");
    if (more) more.hidden = all;
    root.querySelector("[data-hear-rest]")?.replaceChildren(`続けて残り${rest}問を聞く`);
    note("");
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

  /** 組み立てる画面で作った案。見本の番号だけの URL にして添える */
  function built(): string {
    const paper = root
      ?.querySelector<HTMLAnchorElement>("a.gob")
      ?.pathname.endsWith("/build/paper/");
    try {
      const b = JSON.parse(
        localStorage.getItem(paper ? "build-paper:v1" : "build:v1") ?? "null",
      ) as {
        plans?: Record<string, string>[];
      } | null;
      const at = new URL(paper ? "../../build/paper/" : "../../build/", location.href);
      return (b?.plans ?? [])
        .map(
          (picks, i) =>
            `案${i + 1}：${at.origin}${at.pathname}${encodeShare({ favorites: [], picks }, DEFAULT_PICK)}`,
        )
        .join("\n");
    } catch {
      return "";
    }
  }

  /** メールやチャットに貼れる、答えの文章（書き込んだ文章も入る） */
  function asText(): string {
    const on = every().filter((x) => x !== "summary");
    const pick = (s: string) => on.filter((id) => (answers[id]?.s ?? "todo") === s);
    const list = (title: string, s: string) => {
      const qs = pick(s);
      if (!qs.length) return [];
      return [
        "",
        `■ ${title}`,
        ...qs.map(
          (id) =>
            `・${titleOf(id)}${s === "d" ? `\n　→ ${valueText(id).replaceAll("\n", "\n　　")}` : ""}`,
        ),
      ];
    };
    return [
      `${root?.querySelector("h1")?.textContent?.trim()}：ヒアリングの答え`,
      ...list("決めたこと", "d"),
      ...list("あとで決めること", "l"),
      ...list("まだ聞いていないこと", "todo"),
      "",
      location.href,
    ].join("\n");
  }

  function valueText(id: string): string {
    const a = answers[id];
    const sec = root?.querySelector<HTMLElement>(`section[data-hq="${id}"]`);
    if (!a || !sec) return "";
    const label = (sel: string) => sec.querySelector(sel)?.textContent?.trim() ?? "";
    if (sec.dataset.kind === "build") return built() || "組み立てはまだありません";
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
            label(`[data-name="${k}"]`) ||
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
  scope(all);
  // 途中まで答えてあれば、まだ答えていない質問から始める
  if (Object.keys(answers).length) {
    pass();
    now = live().find((id) => !answers[id]) ?? "summary";
  }
  store();
  show(now, false);
  // 準備ができるまでは押せないようにしてある（先に押した答えが消えないように）
  root.inert = false;
}
