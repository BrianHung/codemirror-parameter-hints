import { EditorView } from "@codemirror/view";

export const hintTheme = EditorView.theme({
  ".cm-signature-active-parameter": { textDecoration: "none", color: "#0b7285" },
  ".cm-signature-documentation": { fontFamily: "system-ui, sans-serif" },
});
