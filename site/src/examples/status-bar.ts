import { EditorView } from "@codemirror/view";
import { activeParameters, currentSignatureHelp, parameterLabel, signatureHelp } from "codemirror-parameter-hints";

export function statusBar(dom: HTMLElement) {
  return [
    signatureHelp({ tooltip: false }),
    EditorView.updateListener.of(({ state }) => {
      const help = currentSignatureHelp(state);
      const signature = help?.signatures[help.activeSignature ?? 0];
      const param = help && signature?.parameters?.[activeParameters(help)[0]];
      dom.textContent = !signature ? "" : param ? `${signature.label} · ${parameterLabel(signature, param)}` : signature.label;
    }),
  ];
}
