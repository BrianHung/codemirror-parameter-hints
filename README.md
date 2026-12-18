# codemirror-parameter-hints [![NPM version](https://img.shields.io/npm/v/codemirror-parameter-hints.svg)](https://www.npmjs.org/package/codemirror-parameter-hints)

[ [**WEBSITE**](https://parameter-hints.brianhung.me) | [**DOCS**](https://parameter-hints.brianhung.me/docs/) | [**ISSUES**](https://github.com/BrianHung/codemirror-parameter-hints/issues) | [**CHANGELOG**](https://github.com/BrianHung/codemirror-parameter-hints/blob/main/CHANGELOG.md) ]

This package implements parameter hints for the
[CodeMirror](https://codemirror.net/) code editor. A tooltip shows the
signature of the call at the caret and marks the active parameter, from
the syntax tree or from a language server.

This code is released under an
[MIT license](https://github.com/BrianHung/codemirror-parameter-hints/blob/main/LICENSE).

## Usage

```typescript
import {javascript, javascriptLanguage} from "@codemirror/lang-javascript"
import {EditorView} from "@codemirror/view"
import {signatureFromTree, signatureHelp} from "codemirror-parameter-hints"

const parameters: Record<string, string[]> = {setTimeout: ["handler", "timeout", "...args"]}

new EditorView({
  parent: document.body,
  extensions: [
    javascript(),
    javascriptLanguage.data.of({
      signatureHelp: signatureFromTree({
        argumentList: "ArgList",
        separator: ",",
        lookup: ({name}) => parameters[name] ? [{
          label: `${name}(${parameters[name].join(", ")})`,
          parameters: parameters[name].map(label => ({label}))
        }] : null
      }),
      signatureTriggers: ["(", ","]
    }),
    signatureHelp()
  ]
})
```
