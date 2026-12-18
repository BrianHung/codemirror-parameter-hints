import { HighlightStyle } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

export const highlight = HighlightStyle.define([
  { tag: [t.number, t.bool, t.null], class: "tok-number" },
  { tag: t.string, class: "tok-string" },
  { tag: t.keyword, class: "tok-keyword" },
  { tag: t.lineComment, class: "tok-comment" },
  { tag: t.function(t.variableName), class: "tok-function" },
  { tag: t.operator, class: "tok-operator" },
  { tag: [t.separator, t.punctuation, t.paren, t.brace], class: "tok-punct" },
]);
