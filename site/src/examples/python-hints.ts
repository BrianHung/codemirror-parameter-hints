import { pythonLanguage } from "@codemirror/lang-python";
import { signatureFromTree, type SignatureInformation } from "codemirror-parameter-hints";

const builtins: Record<string, SignatureInformation[]> = {
  print: [
    {
      label: 'print(*values, sep: str = " ", end: str = "\\n")',
      parameters: [{ label: "*values" }, { label: 'sep: str = " "' }, { label: 'end: str = "\\n"' }],
    },
  ],
};

// A label's name, as `sep` in `sep: str = " "`
const nameOf = (label: unknown) => (typeof label == "string" ? /\w+/.exec(label)?.[0] : undefined);

export const pythonTreeSignatures = signatureFromTree({
  argumentList: "ArgList",
  separator: ",",
  lookup: (call, { state }) => {
    const signatures = builtins[call.name] ?? null;
    const range = call.argumentRanges[call.argument];
    const keyword = /^(\w+)\s*=/.exec(state.sliceDoc(range.from, range.to))?.[1];
    if (!signatures || !keyword) return signatures;
    return signatures.map((signature) => {
      const index = signature.parameters?.findIndex((p) => nameOf(p.label) == keyword) ?? -1;
      return { ...signature, activeParameter: index < 0 ? null : index };
    });
  },
});

export const pythonHints = pythonLanguage.data.of({ signatureHelp: pythonTreeSignatures, signatureTriggers: ["(", ","] });
