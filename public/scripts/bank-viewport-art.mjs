// These Bank surfaces retain their complete links, copy and fixed artwork
// geometry before loading the exact image in a reader's viewport.
const region = document.querySelector("[data-dp-bank-artwork]");
if (region) {
  const slots = region.querySelectorAll("[data-dp-bank-art-slot]");
  const reveal = (slot) => {
    const template = slot.querySelector("template[data-cards-art-template]");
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
