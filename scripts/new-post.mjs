// Usage: npm run new "My post title"
// Creates src/posts/YYYY-MM-DD-my-post-title.md as a draft.
import fs from "node:fs/promises";
import path from "node:path";

const title = process.argv.slice(2).join(" ").trim();
if (!title) {
  console.error('Usage: npm run new "My post title"');
  process.exit(1);
}

const slug = title
  .toLowerCase()
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

const d = new Date();
const date = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
const file = path.join("src", "posts", `${date}-${slug}.md`);

const body = `---
title: ${title}
date: ${date}
summary: One or two sentences that appear on the posts list and in link previews.
tags: [learning]
draft: true
---

Write your post here. Remove the \`draft: true\` line when you are ready to publish.
`;

await fs.writeFile(file, body, { flag: "wx" }).catch((e) => {
  console.error(e.code === "EEXIST" ? `Already exists: ${file}` : e.message);
  process.exit(1);
});
console.log(`Created ${file}`);
