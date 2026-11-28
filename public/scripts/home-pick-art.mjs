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
}
