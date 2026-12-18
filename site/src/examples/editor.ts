import { javascript } from "@codemirror/lang-javascript";
import { EditorView } from "@codemirror/view";
import { signatureHelp } from "codemirror-parameter-hints";
import { javascriptSignatures } from "./javascript-hints";

new EditorView({
  parent: document.body,
  extensions: [javascript(), javascriptSignatures, signatureHelp()],
});
