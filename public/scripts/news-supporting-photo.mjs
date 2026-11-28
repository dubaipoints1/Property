const slots = document.querySelectorAll("[data-dp-news-supporting-photo]");
const reveal = (slot) => {
  const template = slot.querySelector("template[data-dp-news-photo-template]");
  if (template) template.replaceWith(template.content.cloneNode(true));
};
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!isIntersecting || intersectionRatio <= 0) continue;
      observer.unobserve(target);
      reveal(target);
    }
  }, { rootMargin: "96px 0px", threshold: 0.01 });
  slots.forEach(slot => observer.observe(slot));
} else slots.forEach(reveal);
