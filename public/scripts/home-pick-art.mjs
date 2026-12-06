// Native lazy loading may request all three below-the-fold Picks before
// the reader reaches them. Only these fixed-size slots are observed.
const picks = document.querySelector('[aria-labelledby="hp-cards-h"]');
if (picks) {
  const slots = picks.querySelectorAll("[data-home-pick-art]");
  const reveal = (slot) => {
    const template = slot.querySelector("template[data-home-pick-photo]");
    if (template) template.replaceWith(template.content.cloneNode(true));
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        reveal(target);
      }
    }, { rootMargin: "96px 0px" });
    slots.forEach((slot) => observer.observe(slot));
  } else {
    slots.forEach(reveal);
  }

  const rail = picks.querySelector("[data-home-picks-rail]");
  const nav = picks.querySelector("[data-home-picks-nav]");
  const hint = picks.querySelector("[data-home-picks-hint]");
  if (rail && nav && hint) {
    const prev = nav.querySelector("[data-home-picks-prev]");
    const next = nav.querySelector("[data-home-picks-next]");
    const position = nav.querySelector("[data-home-picks-index]");
    const status = nav.querySelector("[data-home-picks-status]");
    const slides = Array.from(rail.children);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const maxScroll = () => rail.scrollWidth - rail.clientWidth;
    const stop = (slide) => Math.min(slide.offsetLeft - slides[0].offsetLeft, maxScroll());
    const nearest = () => slides.reduce((closest, slide, index) => (
      Math.abs(stop(slide) - rail.scrollLeft) < Math.abs(stop(slides[closest]) - rail.scrollLeft) ? index : closest
    ), 0);
    const sync = () => {
      nav.hidden = maxScroll() <= 2;
      hint.hidden = !nav.hidden;
      rail.tabIndex = nav.hidden ? -1 : 0;
      rail.toggleAttribute("data-home-picks-enhanced", !nav.hidden);
      prev.setAttribute("aria-disabled", String(rail.scrollLeft <= 2));
      next.setAttribute("aria-disabled", String(rail.scrollLeft >= maxScroll() - 2));
      const active = nearest();
      slides.forEach((slide, index) => slide.toggleAttribute("data-home-pick-current", active === index));
      const count = `${active + 1} / ${slides.length}`;
      if (position.textContent !== count) position.textContent = count;
    };
    const move = (direction) => {
      const current = rail.scrollLeft;
      const target = direction > 0
        ? slides.find((slide) => stop(slide) > current + 3)
        : slides.findLast((slide) => stop(slide) < current - 3);
      rail.scrollTo({
        left: target ? stop(target) : direction > 0 ? maxScroll() : 0,
        behavior: reducedMotion.matches ? "instant" : "smooth",
      });
    };
    prev.addEventListener("click", () => {
      if (prev.getAttribute("aria-disabled") !== "true") move(-1);
    });
    next.addEventListener("click", () => {
      if (next.getAttribute("aria-disabled") !== "true") move(1);
    });
    rail.addEventListener("keydown", (event) => {
      if (event.target !== rail || nav.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        rail.scrollTo({ left: event.key === "Home" ? 0 : maxScroll(), behavior: reducedMotion.matches ? "instant" : "smooth" });
      }
    });
    let announcement;
    rail.addEventListener("scroll", () => {
      sync();
      window.clearTimeout(announcement);
      announcement = window.setTimeout(() => {
        if (nav.hidden) return;
        const active = nearest();
        const title = slides[active].querySelector(".dp-home-picks-name")?.textContent?.trim();
        const message = `Card ${active + 1} of ${slides.length}${title ? `: ${title}` : ""}`;
        if (status.textContent !== message) status.textContent = message;
      }, 180);
    }, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    window.addEventListener("pageshow", sync, { passive: true });
    sync();
  }
}
