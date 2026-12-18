import type { SiteConfig } from "@brianhung/docs-ui";

export const PACKAGE = "codemirror-parameter-hints";
export const REPO = "https://github.com/BrianHung/codemirror-parameter-hints";

export const site: SiteConfig = {
  name: "CodeMirror Parameter Hints",
  url: "https://parameter-hints.brianhung.me",
  nav: [
    { id: "docs", label: "Docs", href: "/" },
    { id: "reference", label: "Reference", href: "/docs/" },
  ],
  github: REPO,
  npm: PACKAGE,
  card: { image: "/card.png" },
  prompt: "Read {url} and help me add codemirror-parameter-hints to my editor.",
};
