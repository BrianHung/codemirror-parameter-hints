import {EditorView} from "@codemirror/view"

export const baseTheme = EditorView.baseTheme({
  ".cm-tooltip.cm-signature-tooltip": {
    padding: "4px 8px",
    width: "max-content",
    maxWidth_fallback: "480px",
    maxWidth: "min(480px, 90vw)",
    fontSize: "12px",
    lineHeight: "1.5"
  },
  ".cm-signature": {fontFamily: "monospace", whiteSpace: "pre-wrap"},
  ".cm-signature-num": {float: "right", marginLeft: "8px", opacity: "0.7"},
  ".cm-signature-parameter": {opacity: "0.7", whiteSpace: "nowrap"},
  ".cm-signature-active-parameter": {opacity: "1", fontWeight: "bold", textDecoration: "underline"},
  ".cm-signature-documentation": {opacity: "0.8", marginTop: "2px"},
  ".cm-signature-documentation > a": {display: "inline-block", marginTop: "2px", color: "inherit"}
})
