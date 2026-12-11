import fs from "node:fs";
import site from "./src/_data/site.js";

const css = fs.readFileSync(new URL("./src/_css/style.css", import.meta.url), "utf8");

const isoDate = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || "").slice(0, 10));

/* Turn rendered article HTML into the pieces the article page needs:
   a lead paragraph, a table of contents, and a body whose h2s carry h0..hN ids. */
function articleParts(html, hasSources, sourcesLabel, tocLabel) {
  let n = 0;
  const heads = [];
  const withIds = String(html || "").replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/g, (m, attrs, inner) => {
    heads.push(inner);
    return `<h2 id="h${n++}">${inner}</h2>`;
  });

  let body = withIds.trim();
  let lead = "";
  const first = body.match(/^<p>[\s\S]*?<\/p>/);
  if (first) {
    lead = first[0];
    body = body.slice(lead.length).trim();
  }

  const items = heads.map((h, i) => `<li><a href="#h${i}">${h}</a></li>`);
  if (hasSources) items.push(`<li><a href="#h${heads.length}">${sourcesLabel}</a></li>`);
  const toc = items.length > 1 ? `<div class="toc"><b>${tocLabel}</b><ol>${items.join("")}</ol></div>` : "";

  return { lead, toc, body, heads: heads.length };
}

/* Plain text for the search page: drop front matter, HTML tags and Markdown markers. */
function plain(raw) {
  return String(raw || "")
    .replace(/^---[\s\S]*?\n---\n?/, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ public: "/" });
  eleventyConfig.addWatchTarget("src/_css/");
  eleventyConfig.addWatchTarget("public/");

  eleventyConfig.addGlobalData("css", css);

  eleventyConfig.addFilter("jsonld", (o) => JSON.stringify(o, null, 1));
  eleventyConfig.addFilter("isoDate", isoDate);
  eleventyConfig.addFilter("yearOf", (v) => isoDate(v).slice(0, 4));
  eleventyConfig.addFilter("absUrl", (u) => site.baseUrl + String(u || "").replace(/^\/+/, ""));
  eleventyConfig.addFilter("find", (arr, key, val) => (arr || []).find((o) => o[key] === val) || {});
  eleventyConfig.addFilter("articleParts", articleParts);
  eleventyConfig.addFilter("relatedTo", (items, link, count) =>
    (items || []).filter((a) => a.data.link !== link).slice(0, count)
  );
  eleventyConfig.addFilter("newestDate", (items, fallback) => {
    const ds = (items || []).map((a) => isoDate(a.data.date)).filter(Boolean).sort();
    return ds.length ? ds[ds.length - 1] : fallback;
  });
  eleventyConfig.addFilter("limit", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("inSection", (items, id) => (items || []).filter((a) => a.data.section === id));
  eleventyConfig.addFilter("idsMap", (items, secs) =>
    "{" +
    [...(items || []).map((a) => a.data.link), ...(secs || []).map((s) => s.id)]
      .map((k) => JSON.stringify(k) + ": 1")
      .join(", ") +
    "}"
  );
  eleventyConfig.addFilter("searchIndex", (items) =>
    "[" +
    (items || [])
      .map(
        (a) =>
          '{"u": ' + JSON.stringify(a.data.link + ".html") +
          ', "t": ' + JSON.stringify(a.data.title) +
          ', "s": ' + JSON.stringify(a.data.summary || a.data.description) +
          ', "x": ' + JSON.stringify(plain(a.data.page.rawInput)) + "}"
      )
      .join(", ") +
    "]"
  );

  const time = (d) => {
    const v = new Date(d).getTime();
    return Number.isFinite(v) ? v : 0;
  };
  eleventyConfig.addCollection("articles", (api) =>
    api.getFilteredByTag("articles").sort((a, b) => {
      const da = time(a.data.date);
      const db = time(b.data.date);
      if (db !== da) return db - da;
      return (a.data.order ?? 99) - (b.data.order ?? 99);
    })
  );

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    templateFormats: ["njk", "md", "html"],
  };
}
