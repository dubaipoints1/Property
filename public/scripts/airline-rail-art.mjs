// Observe the viewport (not the rail as a custom root): a tile must be on
// screen both vertically and within its horizontally clipped scroll track.
const rail = document.querySelector("[data-runway-programme-rail]");
if (rail) {
  const slots = rail.querySelectorAll("[data-airline-rail-art]");
  const reveal = (slot) => {
    const template = slot.querySelector("template[data-airline-photo]");
    if (template) template.replaceWith(template.content.cloneNode(true));
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < 0.1) continue;
        observer.unobserve(target);
        reveal(target);
      }
    }, { threshold: 0.1 });
    slots.forEach((slot) => observer.observe(slot));
  } else {
    slots.forEach(reveal);
  }
}
