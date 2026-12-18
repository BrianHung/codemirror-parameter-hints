import { fileURLToPath } from "node:url";
import { docsConfig } from "@brianhung/docs-ui/next";
import { createMDX } from "fumadocs-mdx/next";

export default createMDX()(
  docsConfig(import.meta.url, {
    webpack(config) {
      // The package links to the repository, whose own node_modules would add a second CodeMirror
      config.resolve.modules = [fileURLToPath(new URL("node_modules", import.meta.url)), "node_modules"];
      return config;
    },
  }),
);
