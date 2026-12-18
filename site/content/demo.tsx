"use client";

import { autocompletion } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { syntaxHighlighting } from "@codemirror/language";
import { EditorView, keymap } from "@codemirror/view";
import { signatureHelp } from "codemirror-parameter-hints";
import * as React from "react";
import { javascriptSignatures } from "@/examples/javascript-hints";
import { highlight } from "@/highlight";

const extensions = [
  javascript(),
  javascriptSignatures,
  history(),
  keymap.of([...defaultKeymap, ...historyKeymap]),
  signatureHelp({ delay: 0 }),
  autocompletion({ activateOnTypingDelay: 0, interactionDelay: 0 }),
  syntaxHighlighting(highlight),
  EditorView.contentAttributes.of({ "aria-label": "JavaScript" }),
];

const example = "// Put the cursor in a call's arguments\nsetTimeout(() => {}, 1000)\nJSON.stringify(value, null, 2)";

export function JavaScriptHintsDemo({ doc = example }: { doc?: string }) {
  const parent = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const view = new EditorView({ doc, parent: parent.current!, extensions });
    return () => view.destroy();
  }, [doc]);

  return <div ref={parent} aria-label="Live example" className="editor overflow-hidden rounded-xl border border-border bg-code" />;
}
