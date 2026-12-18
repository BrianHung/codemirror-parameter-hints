## 1.0.0-alpha.2 (2026-12-23)

### New features

`Call` has a `to` property, where its arguments end.

### Bug fixes

Moving focus out of the tooltip to anywhere but the editor now closes the hints when `closeOnBlur` is on, as autocomplete does.

Redrawing or closing the tooltip while focus is in it no longer throws an error.

A refresh that `needsRefresh` asks for is no longer dropped by a later change. `signatureHelpStatus` reports it as pending.

A refresh that `needsRefresh` asks for while an explicit request runs now asks again, also for hints closed for their call or with `activateOnTyping` off.

Moving to a later call with the same signatures, for a source that gives the call's end but no argument ranges, no longer leaves the tooltip at the earlier call or keeps the chosen overload.

## 1.0.0-alpha.1 (2026-12-17)

### Breaking changes

`getSignatureHelp` is now `currentSignatureHelp`, after autocomplete's `currentCompletions`.

The keymap has `Prec.high`, as lsp-client's, so it no longer matters whether `signatureHelp()` comes before `autocompletion()`. Escape closes pending completion before the hints, and `closeSignatureHelp` no longer returns false while completion is pending.

`SignatureContext` takes `triggerCharacter` and `activeSignatureHelp` in an options object.

The `keymap` option is now `defaultKeymap`, as in autocomplete.

### Bug fixes

An explicit request no longer moves the tooltip or drops the chosen overload for a source that gives no argument ranges.

A refresh with new documentation for the same signatures now shows it.

Moving to an earlier call with the same signatures, for a source that gives no argument ranges, no longer leaves the tooltip at the later call or keeps the chosen overload.

Closed or hidden hints are no longer read out to screen readers as you type.

Hints closed for their call no longer ask the sources on each keystroke, only on a trigger character.

Closing and reopening the hints in one update no longer leaves them pending.

### New features

The base theme styles links in documentation, such as a "Learn more" link.

`SignatureInfo` names what `render` and documentation functions return.

## 0.10.0 (2026-12-16)

### Breaking changes

`render` takes the help and the view and returns a DOM node or `{dom, destroy}`. It is called again when the shown content changes. `SignatureContent` is gone.

`selectSignatureArgument` is gone. Clicking a parameter still selects its argument.

The active parameter's class is `cm-signature-active-parameter`.

`closeOnBlur` defaults to true, as in autocomplete. The tooltip no longer hides while the editor is unfocused.

`closeSignatureHelp` does nothing while a snippet has a field to go to or completion is active, and returns false while completion is pending. Escape binds it.

### Bug fixes

A source that doesn't answer no longer keeps the others from being asked again.

Reconfiguring the hints while a request is running asks again once it answers.

New documentation for the same signatures is shown.

Text in the tooltip can be selected, and controls in documentation focused. Only a click on a parameter keeps focus in the editor.

Closed hints open again when the caret leaves their call or moves other than by an edit, also when `activateOnTyping` is false, and so in another call for a source that gives no `to`.

Only transactions with a user event open closed hints. Remote edits and selections from another view, such as one that mirrors this editor, refresh open hints but no longer open closed ones.

### New features

The `Documentation` type is exported.

## 0.9.0 (2026-12-15)

### Bug fixes

As in autocomplete, a change that doesn't move the caret, such as a collaborator's, asks again only when it touches the call, and doesn't put off a scheduled request. When one touches the call while a request is running, the answer is shown and the sources are asked again, so that the active parameter and argument ranges don't go stale.

With `closeOnBlur`, losing focus no longer keeps the hints closed once focus returns.

Closed hints open again once the caret leaves their call, also when `activateOnTyping` is false.

`selectSignatureArgument` no longer focuses the editor. Clicking a parameter still does.

### New features

A `documentation` function may return `{dom, destroy}`, as autocomplete's `info` does. `destroy` is called when the content is replaced or the tooltip closes.

`callAt` takes an optional syntax tree, such as `ensureSyntaxTree`'s, to use in place of the state's.

## 0.8.0 (2026-12-15)

### Breaking changes

`callAt` gives an empty argument list, as `f()`, one empty argument range, as it did `f(`, so that `argument` is always less than `argumentRanges.length`. Argument ranges leave out comments.

### Bug fixes

Document changes that don't move the caret, as from a collaborator, no longer abort running requests and leave the hints pending. As in autocomplete, the running request's answer is mapped through them.

Escape closes the hints while completion is pending, and leaves the key to completion so that it cancels its request too. List `signatureHelp()` before `autocompletion()` for this.

Reconfiguring the editor asks the sources again only when it changes them or the hints' configuration.

## 0.7.0 (2026-12-15)

### Breaking changes

`getSignatureHelp` returns null unless the hints are active, as autocomplete's `currentCompletions` does.

### Bug fixes

Escape no longer closes the hints while completion is pending, so that it closes the completion request first.

Reconfiguring the editor no longer cancels an explicit request, or drops running requests unless the sources changed.

Without sources, the hints no longer go pending or dispatch a transaction after each change.

Moving to another signature no longer cancels a pending request.

## 0.6.0 (2026-12-15)

### Breaking changes

`signatureHelpStatus` replaces `signatureHelpOpen`, as autocomplete's `completionStatus`: it returns `"active"` while the hints are open, `"pending"` while the sources are to be asked, or null.

`closeSignatureHelp` also cancels a pending request, as Escape did. It still returns whether the hints were open.

A trigger character or `showSignatureHelp` asks the sources after 50 milliseconds, as autocomplete's `startCompletion` does, instead of at once.

### Bug fixes

Sources are always asked from a timeout, so one that reads the editor's layout, as with `coordsAtPos`, no longer throws.

An explicit request stays explicit as you type, so typing before its answer no longer leaves closed hints closed.

The tooltip is redrawn only when the signatures or the active signature or parameters change, not on every keystroke, so documentation functions no longer run again as you type.

## 0.5.0 (2026-12-15)

### Breaking changes

`Call.count` is replaced by `closed`. `argumentRanges.length` gives the number of arguments.

The Escape binding no longer stops the event's propagation, as autocomplete's doesn't.

### Bug fixes

A signature's `activeParameter` of `null` now overrides the help's, as in LSP.

In a call with type arguments, as `f<number>(1, 2)`, the callee is `f`, so `callees` can leave out the node that wraps it.

With `activateOnTyping: false`, closed hints no longer ask again as you type.

Configurations with different `delay` values no longer throw; the longest wins.

### New features

`SignatureHelp.activeParameter` may list several parameters, as a signature's can.

`showSignatureHelp` is a `StateCommand`, which starts a request through the state.

## 0.4.0 (2026-12-15)

### Breaking changes

`callAt` takes the editor state instead of a tree, as `matchBrackets` does: `callAt(state, pos, syntax)`. Its `Call` now has the callee's `name` and the `argumentRanges`.

`SignatureCall` is merged into `Call`, which `signatureFromTree`'s callbacks now get.

`SignatureContent.update` takes only the help. `render` already gets the view.

The tooltip shows above the line by default, as lsp-client's does, so it shows with the completion list. `above: false` puts it below.

The `needsRefresh` option replaces `refreshSignatureHelpEffect`, as in `@codemirror/lint`.

### Bug fixes

With `closeOnBlur`, losing focus before the hint shows drops the pending request, and moving focus into the tooltip no longer closes or hides it.

Moving between signatures announces the active parameter to screen readers.

## 0.3.9 (2026-12-15)

### Bug fixes

The hint no longer hides after a space in an argument, as in `f(a |)`.

Two configurations that disagree on `closeOnBlur` no longer throw; it is on only if all set it.

### New features

`SignatureResult.to` gives where the call ends. Outside the call, the hint hides.

## 0.3.8 (2026-12-15)

### Bug fixes

A source that gives new documentation functions with every answer, such as Markdown rendered to HTML, keeps the tooltip in place and the overload chosen.

The hint hides while the caret is outside its call, instead of showing the last call's until the next answer.

## 0.3.7 (2026-12-15)

### New features

`activeParameters` and `parameterLabel` find the shown signature's active parameters and their text, for your own `render` or UI.

## 0.3.6 (2026-12-15)

### Bug fixes

Escape before the hint shows drops the pending request, so the hint doesn't appear after it. It leaves the key to other handlers.

## 0.3.5 (2026-12-15)

### Bug fixes

`nextSignature` and `prevSignature` go around, from the last signature to the first and back.

## 0.3.4 (2026-12-15)

### Bug fixes

A short label no longer wraps beside the count of signatures, which is now part of the label's line.

## 0.3.3 (2026-12-15)

### Bug fixes

`signatureFromTree` also takes a parameter whose label starts with `*`, as Python's `*args`, to take the rest of the arguments, and sends every argument from such a parameter on to it, wherever it is in the list.

## 0.3.2 (2026-12-15)

### Bug fixes

`signatureFromTree` keeps an `activeParameter` that `lookup` sets on a signature.

### New features

`signatureFromTree`'s `activeParameter` and `activeSignature` callbacks get the context as a third argument, so they can read the arguments' text.

## 0.3.1 (2026-12-15)

### Bug fixes

An editor theme can now style the tooltip's parts, such as `.cm-active-parameter`, without repeating the tooltip's classes.

## 0.3.0 (2026-12-15)

### Breaking changes

Effects no longer make the sources answer again. Only changes to the document, selection or configuration do, or the new `refreshSignatureHelpEffect`, which a source that answers from other state dispatches when that state changes.

### New features

The new `updateSyncTime` and `closeOnBlur` options configure how long to wait for an earlier source and whether losing focus closes the hints.

`SignatureContext.addEventListener` takes an `onDocChange` option that makes any document change abort the request.

The `SignatureContent` and `SignatureTreeConfig` types are exported.

### Bug fixes

The sources are asked once per change, not again for the hint's own announcement or other extensions' effects.

A parameter label given as text is no longer found in the function's name.

## 0.2.0 (2026-12-14)

### Breaking changes

The `callee` option of `callAt` and `signatureFromTree` is now `callees`, so that it no longer shares a name with `Call.callee`.

### New features

The new `CallSyntax` type describes how calls look in a syntax tree.

### Bug fixes

Sources run concurrently. A slow source no longer holds up other hints indefinitely. A late answer no longer reopens a dismissed hint or resets an overload chosen while waiting.

Parameter labels distinguish literal text from offset pairs.

`signatureFromTree` returns no argument ranges for an empty argument list, including one containing only comments.

Turning off automatic hints cancels a scheduled request.

The language server example checks `client.serverCapabilities` for signature help support.

## 0.2.0-alpha.1 (2026-12-13)

### Bug fixes

Ask the sources when the editor starts again, so that an editor whose state is replaced shows the hint for the call at the caret.

## 0.2.0-alpha.0 (2026-12-13)

### Breaking changes

`signatureFromTree`'s `lookup` and `activeParameter` get the call as one object, a `SignatureCall`, so more of it can be added without breaking them: `lookup({name, callee, argumentList, argument, count, argumentRanges}, context)` and `activeParameter(signature, call)`. This replaces 0.1.0-alpha.1's `lookup(name, context, callee)` and `activeParameter(signature, argument, count)`.

`SignatureResult.arguments` is now `argumentRanges`, since `arguments` can't be destructured in a module.

`SignatureContext`'s constructor takes the view fourth, as `CompletionContext`'s does: `(state, pos, explicit, view, triggerCharacter, activeSignatureHelp)`.

`activeSignatureHelp` is only given while the tooltip is open.

Another extension's effect no longer postpones or aborts a request, so a stream of them, such as from a linter, can't keep the hint from showing.

### Bug fixes

Closing parameter hints no longer hides the next call of a chain, as in `a.then(x).catch(`.

A source's `activeSignature` is followed until the user moves to another signature in that call.

Clicking an active parameter, such as `...args`, selects the argument at the caret rather than the one at the parameter's index.

The tooltip updates when a source's documentation changes, and doesn't cover the line being typed in a call that spans several lines.

An answer from a source that doesn't give argument ranges, such as a language server, keeps the tooltip where it is while its signatures stay the same, so it doesn't move or reopen as you type.

Typing at the end of an argument grows its range. A request running when the configuration changes is dropped.

`callAt` skips comments and punctuation such as `?.` before the argument list, and counts no arguments in `f()`.

Escape leaves an open completion list to close first.

### New features

`SignatureContext.addEventListener("abort", listener)`, as in autocomplete's `CompletionContext`, lets a source stop its work, such as a server request, once the caret moves on.

The `Call` and `SignatureCall` types. A call's `callee` node gives a lookup the parts of the callee, such as the object of a method call, and its `argumentRanges` are where each argument is, for reading their text.

`signatureFromTree`'s `activeSignature` option picks the signature to show first, such as the overload that best fits the arguments.

The `activateOnTyping` option, as autocomplete's, limits requests to trigger characters and `showSignatureHelp`.

Screen readers announce the active parameter as it changes.

Several `signatureHelp()` configurations merge, as autocomplete's do: `keymap`, `tooltip` and `activateOnTyping` hold only if all of them are true.

## 0.1.0-alpha.1 (2026-12-13)

### New features

`signatureFromTree`'s `lookup` gets the callee's syntax node as a third argument.

## 0.1.0-alpha.0 (2026-12-13)

### New features

First release: `signatureHelp()`, its commands and keymap, `signatureFromTree` and `callAt`, with codemirror-spreadsheet's argument hints as their first user. With `tooltip: false`, a UI of your own shows the help, through `signatureHelpOpen` and `selectSignatureArgument`.
