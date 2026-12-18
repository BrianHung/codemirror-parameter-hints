import { mdxOptions } from "@brianhung/docs-ui/remark";
import { defineConfig, defineDocs, frontmatterSchema } from "fumadocs-mdx/config";

export const docs = defineDocs({ dir: "content", docs: { schema: frontmatterSchema, async: true } });

export default defineConfig({ mdxOptions });
