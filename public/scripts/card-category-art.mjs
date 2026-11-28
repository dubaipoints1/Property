// Share Finder's inert CompareCardArt slot protocol, but not its grid ID
// or search/filter lifecycle. Only three static category tables load this.
const region = document.querySelector("[data-dp-comparison-artwork]");
if (region) {
  const slots = region.querySelectorAll("[data-finder-art-viewport]");
  const reveal = (slot) => {
    const template = slot.querySelector("template[data-finder-art-template]");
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
