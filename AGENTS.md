# Agent guide

`codemirror-parameter-hints` shows parameter hints (signature help) for
CodeMirror 6: a tooltip with the signature of the call at the caret and
its active parameter. Signatures come from sources registered in
language data, built from the syntax tree with `signatureFromTree` or
from a language server through `@codemirror/lsp-client`. The data has
the shape of LSP's `SignatureHelp`.

## Modules

Each module follows a file in the CodeMirror packages:

| Module | Counterpart |
| --- | --- |
| `src/index.ts` | `@codemirror/autocomplete` `index.ts` |
| `src/config.ts` | autocomplete `config.ts` |
| `src/state.ts` | autocomplete `state.ts` |
| `src/view.ts` | autocomplete `view.ts` |
| `src/tooltip.ts` | autocomplete `tooltip.ts` |
| `src/theme.ts` | autocomplete `theme.ts` |
| `src/signature.ts` | autocomplete `completion.ts` |
| `src/tree.ts` | `@codemirror/lsp-client` `signature.ts`, `@codemirror/lang-javascript` `complete.ts` |

`index.ts` alone decides the public surface.

## Build and check

```sh
npm run -s prepare        # build dist/
npm test                  # run the tests in a browser
npm run -s check:api      # compare the public API with test/api.snapshot
cd site && npx tsc --noEmit
```

Tests import the built package, so run `npm run -s prepare` before
`npm test`. `bin/build-docs.cjs` builds the site's reference from
`src/README.md` and the `///` comments. `site/` builds against the
repo itself (`file:..`).

## Working rules

- Write like the CodeMirror packages. Before changing a module, read
  its counterpart's TypeScript source in `github.com/codemirror/*`, not
  a `dist` build.
- A departure from the counterpart needs a one-line reason in
  `DECISIONS.md`.
- Every scenario in `SCENARIOS.md` has a test. Add scenarios; never
  remove one.
- Keep tests minimal. Each must fail when the code it covers is
  removed: mutate that code with a change that still type-checks,
  rebuild, run the tests, see one fail, then restore.
- Fix a class of bug, not one instance: find every path with the same
  shape and test the invariant.
- Comments only for a non-obvious reason. Docs are short and neutral.
- Record breaking changes, fixes and features under `## Unreleased` in
  `CHANGELOG.md`.

## Review checklist

- Every export has a counterpart in a reference package, or a reason
  in `DECISIONS.md`.
- Extensions are functions returning `Extension`. Config goes through
  the `signatureConfig` facet with `combineConfig`, and `DECISIONS.md`
  states how each option merges.
- Commands are `StateCommand`s that return false when they don't
  apply. Every bound command is exported; `defaultKeymap: false` turns
  the keymap off.
- State is read through plain functions of `EditorState`, named as
  nouns. Effects stay internal unless users dispatch them.
- Exposed types are readonly interfaces; options are objects, not
  positional booleans. A public constructor is documented.
- Context (`state` or `view`) comes first, then the subject, then
  options.
- Users never need anything marked `@internal`.
- Every export has a `///` doc whose first sentence says what it is,
  wrapped at about 70 columns. Every option says "Defaults to X."
- Stored state is a pure function of transactions. Timers, DOM and
  requests live in the view plugin or the tooltip.
- Async work follows autocomplete's `view.ts`: debounce, abort, replay
  updates, `updateSyncTime`. No `async` or `await` in `src/`.
- No stored state that could be derived, and no second mechanism for
  a job a reference package does with one.
- Dispatches that change the document set a dotted `userEvent`.
- All scenarios pass, each scenario class has one test, and every open
  API question is settled in `DECISIONS.md`.
