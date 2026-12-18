import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The reference, as `bin/build-docs.cjs` writes it from `src/README.md`. */
export const reference = readFileSync(join(process.cwd(), "src/docs/reference.html"), "utf8");
