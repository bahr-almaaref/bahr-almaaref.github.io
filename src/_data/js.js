import fs from "node:fs";

const read = (name) =>
  fs.readFileSync(new URL(`../_includes/scripts/${name}.txt`, import.meta.url), "utf8");

export default {
  theme: read("theme"),
  index: read("index"),
  search: read("search"),
  join: read("join"),
};
