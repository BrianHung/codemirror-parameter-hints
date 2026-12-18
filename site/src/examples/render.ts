import { activeParameters, parameterLabel, signatureHelp } from "codemirror-parameter-hints";

export const plainHints = signatureHelp({
  render: (help) => {
    const signature = help.signatures[help.activeSignature ?? 0];
    const param = signature.parameters?.[activeParameters(help)[0]];
    return document.createTextNode(param ? `${parameterLabel(signature, param)} — ${signature.label}` : signature.label);
  },
});
