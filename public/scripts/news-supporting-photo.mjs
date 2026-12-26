const slots = document.querySelectorAll("[data-dp-news-supporting-photo]");
const reveal = (slot) => {
  const template = slot.querySelector("template[data-dp-news-photo-template]");
  if (template) template.replaceWith(template.content.cloneNode(true));
};
if ("IntersectionObserver" in window) {
  // The News desk places a second thumbnail just below the phone fold.
  // Keep the existing article photo look-ahead on all other pages.
  const desk = document.querySelector(".dp-desk [data-dp-news-supporting-photo]");
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!isIntersecting || intersectionRatio <= 0) continue;
      observer.unobserve(target);
      reveal(target);
    }
  }, { rootMargin: desk ? "0px" : "96px 0px", threshold: 0.01 });
  slots.forEach(slot => observer.observe(slot));
} else slots.forEach(reveal);
