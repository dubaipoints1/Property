// Build-time registration, not approval. Read the existing content so retired
// or manually replaced stories don't leave stale paths in the delivery pass.
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

export function delegatedContent(root = new URL("../../", import.meta.url)) {
  const missing = {};
  const guides = [];
  for (const section of ["news", "guides"]) {
    const dir = new URL("src/content/" + section + "/", root);
    for (const file of readdirSync(dir).sort()) {
      if (!/^[a-z0-9-]+\.mdx$/.test(file)) continue;
      const raw = readFileSync(new URL(file, dir), "utf8");
      const front = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)?.[1];
      if (!front?.includes("editorialReview")) continue;
      const data = parse(front);
      if (data.editorialReview !== "ai-delegated") continue;
      const path = "src/content/" + section + "/" + file;
      const date = data.publishedAt;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error(path + ": invalid edition date");
      const receipt = new URL(".council/research/" + date.slice(0,7) + "/" + date + "-daily-review.json", root);
      const matches = JSON.parse(readFileSync(receipt, "utf8")).articles.filter(item => item.path === path);
      if (matches.length !== 1 || !matches[0].artReason?.trim()) throw Error(path + ": missing image decision");
      const id = file.slice(0,-4);
      missing[(section === "news" ? "news-" : "guide-") + id] = matches[0].artReason;
      if (section === "guides") guides.push("/guides/" + id + "/");
    }
  }
  return { missing, guides };
}
