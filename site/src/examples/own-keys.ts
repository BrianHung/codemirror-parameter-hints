import { Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { closeSignatureHelp, nextSignature, prevSignature, showSignatureHelp, signatureHelp } from "codemirror-parameter-hints";

export const hintsWithOwnKeys = [
  signatureHelp({ defaultKeymap: false }),
  // Above the default keymap, whose Alt-ArrowUp and Alt-ArrowDown move lines
  Prec.high(
    keymap.of([
      { key: "Alt-h", run: showSignatureHelp },
      { key: "Alt-ArrowUp", run: prevSignature },
      { key: "Alt-ArrowDown", run: nextSignature },
      { key: "Escape", run: closeSignatureHelp },
    ]),
  ),
];
