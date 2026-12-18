import { join } from "node:path";
import { llmsTxt as llms, markdownResponse as response, mdxPage } from "@brianhung/docs-ui/markdown";
import * as api from "@/docs/api";
import { site } from "./site";

const page = () =>
  mdxPage(join(process.cwd(), "content"), {
    site: site.url,
    tables: api,
    resolve: (dir, path) => (path.startsWith("@/") ? join(process.cwd(), "src", path.slice(2)) : join(dir, path)),
    // The live demo has no Markdown: the page's code shows what it does.
    blocks: { JavaScriptHintsDemo: () => "" },
  });

/** The home page as Markdown, for Copy Page. */
export const markdownResponse = () => response(page(), `${site.url}/`);

/** `/llms.txt`: the page's Markdown. */
export function llmsTxt() {
  const { title, description } = page();
  return llms(site.name, description, { Docs: [{ title, url: `${site.url}/docs.md`, description }] });
}
