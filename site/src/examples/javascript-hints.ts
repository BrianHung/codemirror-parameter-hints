import { javascriptLanguage } from "@codemirror/lang-javascript";
import { signatureFromTree } from "codemirror-parameter-hints";

const parameters: Record<string, string[]> = {
  setTimeout: ["handler", "timeout", "...args"],
  "Math.max": ["...values"],
  "JSON.stringify": ["value", "replacer", "space"],
};

export const javascriptSignatures = javascriptLanguage.data.of({
  signatureHelp: signatureFromTree({
    argumentList: "ArgList",
    separator: ",",
    lookup: ({ name }) => {
      const names = parameters[name];
      if (!names) return null;
      const label = `${name}(${names.join(", ")})`;
      return [{ label, parameters: names.map((label) => ({ label })) }];
    },
  }),
  signatureTriggers: ["(", ","],
});
