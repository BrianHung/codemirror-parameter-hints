import { signatureFromTree, type SignatureInformation } from "codemirror-parameter-hints";

declare const overloads: Record<string, SignatureInformation[]>;

export const overloadSignatures = signatureFromTree({
  argumentList: "ArgList",
  separator: ",",
  lookup: ({ name }) => overloads[name] ?? null,
  // The first with enough parameters for the arguments so far
  activeSignature: (signatures, call) => {
    const needed = call.argumentRanges.length;
    const index = signatures.findIndex((s) => (s.parameters?.length ?? 0) >= needed);
    return index < 0 ? signatures.length - 1 : index;
  },
});
