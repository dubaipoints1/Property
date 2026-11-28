export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_FINDER_DETAIL_BYTES = 96 * 1024;
const HASH = /^[a-f0-9]{24}$/;

export function finderDetailPath(hash) {
  if (!HASH.test(hash ?? "")) throw Error("Invalid Finder detail identity");
  return `/_astro/finder-detail.${hash}.json`;
}

export async function readFinderDetail(response, slug, hash) {
  if (!response.ok || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "") ||
      !SLUG.test(slug ?? "") || Number(response.headers.get("content-length")) > MAX_FINDER_DETAIL_BYTES) {
    throw Error("Invalid Finder detail response");
  }
  finderDetailPath(hash);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_FINDER_DETAIL_BYTES) throw Error("Invalid Finder detail length");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  const check = Array.from(digest.slice(0,12),b => b.toString(16).padStart(2,"0")).join("");
  if (check !== hash) throw Error("Unexpected Finder detail content");
  const payload = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if (payload?.slug !== slug || typeof payload.html !== "string" || !payload.html) {
    throw Error("Finder detail has wrong card identity");
  }
  return payload.html;
}

export function initialiseFinderDetailFragments() {
  const grid = document.getElementById("finder-grid");
  if (!grid) return;
  const pending = new WeakSet();
  const load = async details => {
    const slot = details.querySelector(":scope > [data-finder-detail-fragment]");
    const slug = details.closest(".dp-finder-tile[data-slug]")?.getAttribute("data-slug");
    if (!slot || !SLUG.test(slug ?? "") || pending.has(slot)) return;
    pending.add(slot);
    const status = document.createElement("p");
    status.setAttribute("role","status");
    status.textContent = "Loading card details…";
    slot.replaceChildren(status);
    slot.hidden = false;
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 8000);
    try {
      const hash = slot.getAttribute("data-finder-detail-fragment");
      const response = await fetch(finderDetailPath(hash), {
        redirect: "error", mode: "same-origin", credentials: "omit",
        referrerPolicy: "no-referrer", signal: request.signal,
      });
      const html = await readFinderDetail(response,slug,hash);
      // The route and exact body digest are pinned at build time. This is
      // the original SSR markup, never response-inferred financial terms.
      const template = document.createElement("template");
      template.innerHTML = html;
      slot.replaceWith(template.content);
    } catch {
      status.textContent = "Couldn’t load the remaining card details.";
      const actions = document.createElement("p");
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "dp-ui-action dp-ui-secondary";
      retry.textContent = "Try again";
      retry.addEventListener("click", () => {
        details.querySelector("summary")?.focus({ preventScroll: true });
        void load(details);
      });
      const review = document.createElement("a");
      const cardPath = `/cards/${slug}/`;
      const current = details.closest(".dp-finder-tile")?.querySelector(".identity h3 a")?.getAttribute("href");
      const existing = new URL(current ?? cardPath,location.origin);
      // Reuse the already-rendered journey, without emitting another event.
      review.href = existing.origin === location.origin && existing.pathname === cardPath ? existing.href : cardPath;
      review.textContent = "Read the card review instead";
      actions.append(retry," ",review);
      slot.append(actions);
    } finally {
      clearTimeout(timeout);
      pending.delete(slot);
    }
  };
  grid.addEventListener("toggle", event => {
    const details = event.target;
    if (details instanceof HTMLDetailsElement && details.matches(".dp-finder-card-details[open]")) void load(details);
  }, true);
}
