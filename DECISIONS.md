# Decisions

Settled API questions. Reopen one only with new evidence.

- `activeParameter` may be an array: codemirror-spreadsheet highlights
  both parameters of a repeating pair. LSP's single number is a subset.
- `signatureHelpStatus` checks "active" before "pending", so it does not
  flicker while a shown hint is being refreshed.
- Escape binds the exported `closeSignatureHelp`, as autocomplete binds
  `closeCompletion`. It leaves the key to a snippet field or active
  completion, and cancels a pending request but returns true only if
  hints were shown, so Escape falls through otherwise.
- Without `to` or argument ranges, an answer in a later call with the
  same signatures counts as the same call and keeps its start and
  chosen overload, as in lsp-client's `signature.ts`, since a source
  answering at the caret gives a new start for every position.
- `nextSignature` and `prevSignature` wrap around, as autocomplete's
  `moveCompletionSelection` does; lsp-client stops at the ends.
- Closed hints open again on a caret move that isn't an edit, as
  autocomplete resets on one (`getUpdateType`), so a source that gives
  no `to`, as a language server, still shows in another call.
- Only a transaction with a user event opens closed hints, as
  autocomplete activates only on `input.type` (`getUpdateType`).
  Others, such as remote edits or a selection a second view mirrors,
  refresh hints that are open, or pending if they leave the caret
  alone, so a new state's first request doesn't follow a caret that a
  program moves. They never open closed hints. Any user
  event counts, not a list: commands' cursor moves set `select`, the
  view sets `select` or `select.pointer` for DOM selection changes,
  and deletions should open hints too.
- `closeOnBlur` defaults to true and is the only blur behaviour, as in
  autocomplete; there is no hiding while unfocused. The plugin's
  `blur` handler skips focus moving into the tooltip, and the
  tooltip's `focusout` handler closes the hints when focus then leaves
  for anywhere but the editor, as autocomplete's tooltip does.
- Trigger characters come only from language data, never from
  `override` sources (autocomplete's `activateOn` has no equivalent).
- Running queries are dropped on caret moves, not replayed: the active
  parameter depends on the caret, and there is no `validFor`
  (lsp-client `signature.ts` drops on `selectionSet`).
- An answer touched by a later change is shown mapped while re-asking,
  unlike autocomplete, which discards it. Otherwise a stream of remote
  edits to the call would never show hints.
- `SignatureInfo` follows autocomplete's `CompletionInfo` (a DOM node,
  or `dom` with an optional `destroy`), not LSP's `SignatureInformation`.
- Names mirror lsp-client (`signatureHelp`, `signatureKeymap`,
  `showSignatureHelp`, `nextSignature`, `prevSignature`), so this
  package can replace it.
- `cm-signature-*` class names are API (lsp-client style), all in that
  namespace, `cm-signature-active-parameter` included.
- The keymap is `Prec.high`, as lsp-client's, below completion's
  `Prec.highest`, so Escape goes to active or pending completion first
  whatever the order of the extensions.
- Escape closes hints for their call, and typing there asks the
  sources only on a trigger character; blur forgets them, so typing
  after refocusing shows them again.
- `tooltip: false` stays, for status-bar or other custom UI.
- `parameterLabel` and `activeParameters` are exported for custom
  `render` functions.
- `callAt` and `signatureFromTree` mirror lang-javascript's
  `completionPath` (the syntax at a position, as data) and
  `scopeCompletionSource` (a source built from a lookup).
- `callAt(state, pos, syntax, tree?)`: `tree` is an optional override
  that defaults from `state`, so it goes last, like the optional
  trailing arguments of CodeMirror's helpers.
- `Documentation` is exported for sources that convert documentation,
  and `SignatureInfo` for what `render` returns, as autocomplete's
  `CompletionInfo`.
- `SignatureResult` is LSP's `SignatureHelp` with the call's place,
  which LSP leaves to the client, and `MarkupContent` is LSP's.
- `createAbove`/`createBelow` are separate because view's tooltip
  manager reuses a view by `create` identity and keeps its side.
- `render` is a stateless function of the help that returns a node or
  `{dom, destroy}` (autocomplete `Completion.info`, lint
  `renderMessage`), called again when the shown content changes.
- No `selectSignatureArgument`: clicking a parameter selects its
  argument, and custom UI can dispatch from `argumentRanges`.
- Each source has at most one running query; pending hints ask the
  sources that have none (autocomplete `startUpdate`).
- Signatures compare by label for the chosen overload and a server's
  call start (lsp-client `sameSignatures`); the tooltip also compares
  documentation by identity, so new documentation redraws.
- Commands are `StateCommand`s (@codemirror/commands convention).
- `delay` merges with `Math.max`; `closeOnBlur`, `tooltip`,
  `activateOnTyping` and `defaultKeymap` with `&&`; `needsRefresh` with `||`.
  Other options must agree, as `combineConfig` requires (lint and
  autocomplete config merges).
