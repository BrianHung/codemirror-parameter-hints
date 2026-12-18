import { reference } from "./reference";

// A top-level entry's id has no `.` or `^`, which its members' and parameters' ids have.
const entry = /<dt id="codemirror-parameter-hints\.[^".^]+">[\s\S]*?<a href="#[^"]+">(\w+)<\/a>[\s\S]*?<\/dt>\s*<dd><p>([\s\S]*?)<\/p>/g;
const text = (html: string) =>
  html
    .replace(/<code>(.*?)<\/code>/g, "`$1`")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
const summary = (doc: string) =>
  text(doc)
    .replace(/\s+/g, " ")
    .split(/(?<=[.:])\s/)[0]!
    .replace(/:$/, ".");

/** Each export in the reference, and the first sentence of its docs. */
export const exports = [...reference.matchAll(entry)].map(([, name, doc]) => [`\`${name}\``, summary(doc!)]);
