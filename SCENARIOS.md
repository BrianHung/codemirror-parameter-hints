# Scenarios

Behaviour that must hold. Add to this list; never remove from it.
Each class has one test.

## Requests
1. Typing in a call asks once after `delay`; a trigger character or an
   explicit request asks after 50 ms.
2. Fast typing asks once at the end, and the result matches the caret.
3. With no sources, status stays null and no transaction is sent.
4. An explicit request survives typing and an unrelated reconfigure.
5. Reconfiguring re-asks only if the sources or hints config changed,
   and never aborts a running request otherwise.
6. A throwing source (sync or async) logs once and the status clears.
7. Of several sources, the earlier one wins after `updateSyncTime`.
8. Sources that read layout (`coordsAtPos`) work from every start path.

## Edits during requests
9. A change that leaves the caret in place does not abort a request.
10. A change that touches the call while a request runs ends with the
    right active parameter (`0, ` inserted before the caret gives [1]).
11. A rewrite of the call while a request runs leaves no stale help.
12. Changes outside the call never ask, and a storm of them does not
    starve a scheduled request.

## Closing
13. Escape closes shown hints; typing in the same call keeps them
    closed, and asks the sources only on a trigger character; leaving
    the call, or moving the caret other than by an edit, ends that,
    also with `activateOnTyping: false` and for a source that gives no
    `to`.
14. Escape with an active or pending completion goes to completion,
    and the next Escape closes the hints.
15. Escape with nothing shown cancels a pending request and returns
    false.
16. Blur closes the hints unless `closeOnBlur` is false; refocusing and
    typing shows them again. Focus moving into the tooltip keeps them. With
    several configs, the longest `delay` applies, and any config's false
    `closeOnBlur` or `defaultKeymap` turns that off.
17. Moving the caret out of the call hides the hints.

## Display
18. Overloads cycle and wrap; the chosen one survives typing and an
    explicit request, also from a source without argument ranges, and
    resets in another call, also an earlier one from such a source, and
    a later one when the source gives the call's end.
19. A mapped answer with the same content does not redraw; a
    documentation function's `destroy` runs on redraw and close.
20. `above` can change at runtime; the tooltip moves side.
21. Clicking a parameter selects its argument and focuses the editor.
22. Two editors keep separate tooltips, ids and `aria-describedby`.
23. Destroying the view mid-request raises no errors.

## Tree helpers
24. `callAt` gives at least one argument slot when the caret is inside
    the list (`f(`, `f()`, `f( )`), skips comments, and accepts a tree.
25. Unclosed calls and multi-line argument lists stay open.

## Concurrent sources
26. An earlier source that never answers doesn't stop a later one from
    being asked again: `0, ` inserted before the caret gives [1].
27. Reconfiguring the hints while a request runs asks again once it
    answers.
28. A source has at most one running query; a dropped query is always
    aborted.

## Other views
29. Transactions without a user event never open closed hints: a
    caret move or refresh from elsewhere, as a mirroring view's, leaves
    them closed, also while a new state's first request is pending,
    and remote edits refresh only open hints.
