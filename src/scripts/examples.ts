// 完成例：書体は組んだページごとに違うので、枠が画面に近づいたときに、その書体だけを読み込む
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      for (const href of (e.target as HTMLElement).dataset.font?.split(" ") ?? []) {
        if (document.querySelector(`link[href="${href}"]`)) continue;
        const l = document.createElement("link");
        l.rel = "stylesheet";
        l.setAttribute("href", href);
        document.head.append(l);
      }
    }
  },
  { rootMargin: "300px" },
);
for (const el of document.querySelectorAll("[data-font]")) io.observe(el);

export {};
