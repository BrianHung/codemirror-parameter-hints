import { MdxPage, pageMetadata } from "@brianhung/docs-ui/server";
import { reference } from "@/docs/reference";
import { site } from "@/lib/site";

const meta = { path: "/docs/", heading: "Reference", description: "The exports of codemirror-parameter-hints and their options." };

export const metadata = pageMetadata(site, meta);

const toc = [...reference.matchAll(/<h3 id="([^"]*)">(.*?)<\/h3>/g)].map(([, id, title]) => ({ title, url: `#${id}`, depth: 3 }));

function Reference() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: built at build time from the package's own doc comments
  return <div className="reference" dangerouslySetInnerHTML={{ __html: reference }} />;
}

export default function Docs() {
  return <MdxPage mdx={{ default: Reference, toc }} title={meta.heading} description={meta.description} md="" />;
}
