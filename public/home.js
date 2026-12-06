// Homepage behaviour: the steps carousel, the working Copy button, the hero's Copy loop and one reveal.
(function () {
  document.documentElement.classList.add("js");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Steps carousel: native scroll-snap, driven by tabs, arrows and the arrow keys
  const track = document.getElementById("slides");
  if (track) {
    const slides = [...track.children];
    const tabs = [...document.querySelectorAll(".steps-tabs [data-go]")];
    const arrows = [...document.querySelectorAll(".how__nav .arrow")];
    let current = 0;
    const go = (i) => {
      current = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: slides[current].offsetLeft - track.offsetLeft, behavior: still ? "auto" : "smooth" });
      mark();
    };
    const mark = () => {
      tabs.forEach((t, i) => t.setAttribute("aria-selected", String(i === current)));
      arrows[0].disabled = current === 0;
      arrows[1].disabled = current === slides.length - 1;
    };
    tabs.forEach((t) => t.addEventListener("click", () => go(+t.dataset.go)));
    arrows.forEach((a) => a.addEventListener("click", () => go(current + +a.dataset.dir)));
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(current + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(current - 1); }
    });
    let t;
    track.addEventListener("scroll", () => {
      clearTimeout(t);
      t = setTimeout(() => { current = Math.round(track.scrollLeft / track.clientWidth); mark(); }, 80);
    }, { passive: true });
    mark();
  }

  // The example post's Copy button really copies
  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    const status = btn.parentElement.querySelector(".post__status");
    btn.addEventListener("click", async () => {
      const text = document.getElementById(btn.dataset.copyTarget).textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied"; btn.classList.add("is-done");
        if (status) status.textContent = "Ready to paste.";
      } catch {
        if (status) status.textContent = "Your browser blocked copying. Select the text instead.";
      }
      setTimeout(() => { btn.textContent = "Copy post"; btn.classList.remove("is-done"); }, 2200);
    });
  });

  // Hero: the Copy post button shows "Copied" every 3.5 s
  const fb = document.querySelector(".fbtn");
  if (fb && !still) {
    const cycle = () => { fb.classList.add("is-done"); setTimeout(() => fb.classList.remove("is-done"), 1600); };
    setTimeout(cycle, 1200);
    setInterval(cycle, 3500);
  }

  // One reveal: each section below the hero rises in once
  if (!still && "IntersectionObserver" in window) {
    const els = document.querySelectorAll("main > section:not(.hero) .container");
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    }), { rootMargin: "0px 0px -10% 0px" });
    els.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
  }
})();
