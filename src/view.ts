import {completionStatus, hasNextSnippetField} from "@codemirror/autocomplete"
import {EditorState, StateCommand, StateEffect, Transaction} from "@codemirror/state"
import {EditorView, getTooltip, logException, ViewPlugin, ViewUpdate} from "@codemirror/view"
import {signatureConfig} from "./config"
import {closeEffect, mapHelp, parameterLabel, refreshEffect, sameSignatures, setHelpEffect, setSelectedEffect,
        SignatureContext, SignatureResult, SignatureSource, singleParameter, startEffect} from "./signature"
import {currentSignatureHelp, fromUser, invalidates, Pending, sameCall, shownAnswer, signatureState} from "./state"

function ask(source: SignatureSource, context: SignatureContext): Promise<SignatureResult | null> {
  let failed = (e: unknown) => {
    if (!context.aborted || !(e instanceof Error && e.name == "AbortError")) logException(context.state, e)
    return null
  }
  try {
    return Promise.resolve(source(context)).catch(failed)
  } catch (e) {
    return Promise.resolve(failed(e))
  }
}

class RunningQuery {
  time = Date.now()
  updates: Transaction[] = []
  result: SignatureResult | null | undefined = undefined
  constructor(readonly source: SignatureSource, readonly context: SignatureContext) {}
}

const MaxUpdateCount = 50, MinAbortTime = 1000, TriggerDelay = 50

function activeLabel(help: SignatureResult | null): string | null {
  if (!help) return null
  let signature = help.signatures[help.activeSignature ?? 0], param = singleParameter(help, signature)
  return param ? parameterLabel(signature, param) : null
}

// Tells screen readers about a newly shown signature or parameter,
// since the tooltip is only read on focus.
function announce(state: EditorState, before: SignatureResult | null,
                  after: SignatureResult | null): readonly StateEffect<unknown>[] {
  let label = activeLabel(after)
  if (!after || !label || !state.facet(signatureConfig).tooltip ||
      before && label == activeLabel(before) && before.activeSignature == after.activeSignature) return []
  return [EditorView.announce.of(state.phrase("Parameter: $", label))]
}

export const signaturePlugin = ViewPlugin.fromClass(class {
  running: RunningQuery[] = []
  debounceUpdate = -1
  debounceAccept = -1

  constructor(readonly view: EditorView) {
    if (view.state.field(signatureState).pending) this.schedule()
  }

  update(update: ViewUpdate) {
    let {state} = update, conf = state.facet(signatureConfig)
    let field = state.field(signatureState), prev = update.startState.field(signatureState)
    // The field decides on a refresh, dispatched from outside the
    // update, as autocomplete starts completion after composition. An
    // update that only refreshes doesn't ask for another.
    let refreshes = update.transactions.filter(tr => tr.effects.some(effect => effect.is(refreshEffect)))
    if (field.sources.length && refreshes.length < update.transactions.length && conf.needsRefresh?.(update)) {
      let user = update.transactions.some(fromUser)
      setTimeout(() => this.view.dispatch({effects: refreshEffect.of(user)}))
    }
    let refresh = refreshes.length > 0 && !!field.pending
    if (field == prev && !update.docChanged && !update.selectionSet && !refresh) return
    // Closed hints drop running requests, as does a caret move, since
    // an answer for another position can't be brought up to date.
    // Other transactions are kept to replay over their answers, unless
    // there are too many.
    let reset = !field.open || update.selectionSet || refresh || field.sources != prev.sources ||
      field.pending == Pending.Explicit && prev.pending != Pending.Explicit
    this.drop(this.running.filter(query => reset || update.docChanged && query.context.abortOnDocChange ||
      query.updates.length + update.transactions.length > MaxUpdateCount && Date.now() - query.time > MinAbortTime))
    for (let query of this.running) query.updates.push(...update.transactions)
    // Changes that leave the caret don't put off a scheduled request,
    // so that a stream of them can't hold it off.
    if (!field.pending || field.sources.every(source => this.isRunning(source))) this.unschedule()
    else if (this.debounceUpdate < 0 || update.selectionSet || field.pending != prev.pending || refresh) this.schedule()
  }

  isRunning(source: SignatureSource) {
    return this.running.some(query => query.source == source && query.result === undefined)
  }

  // Sources are only asked from a timeout, outside the view's update,
  // so they may read its layout.
  schedule() {
    clearTimeout(this.debounceUpdate)
    let {pending, trigger} = this.view.state.field(signatureState)
    let delay = pending == Pending.Explicit || trigger ? TriggerDelay : this.view.state.facet(signatureConfig).delay
    this.debounceUpdate = setTimeout(() => this.startUpdate(), delay)
  }

  unschedule() {
    clearTimeout(this.debounceUpdate)
    this.debounceUpdate = -1
  }

  startUpdate() {
    this.unschedule()
    let {state} = this.view, field = state.field(signatureState), pos = state.selection.main.head
    let shown = currentSignatureHelp(state) ?? undefined, explicit = field.pending == Pending.Explicit
    for (let source of field.sources) {
      if (this.isRunning(source)) continue
      let context = new SignatureContext(state, pos, explicit, this.view,
                                         {triggerCharacter: field.trigger, activeSignatureHelp: shown})
      let query = new RunningQuery(source, context)
      this.drop(this.running.filter(q => q.source == source))
      this.running.push(query)
      ask(source, query.context).then(result => {
        if (!this.running.includes(query)) return
        query.result = result?.signatures.length ? result : null
        this.scheduleAccept()
      })
    }
  }

  settled() {
    let pending = false
    for (let source of this.view.state.field(signatureState).sources) {
      let query = this.running.find(q => q.source == source)
      if (query?.result) return {found: query, pending}
      if (query && query.result === undefined) pending = true
    }
    return {found: undefined, pending}
  }

  // Earlier sources get a short time to catch up, since only they can
  // still change the answer.
  scheduleAccept() {
    let {found, pending} = this.settled()
    if (!pending) this.accept()
    else if (found && this.debounceAccept < 0)
      this.debounceAccept = setTimeout(() => this.accept(), this.view.state.facet(signatureConfig).updateSyncTime)
  }

  accept() {
    clearTimeout(this.debounceAccept)
    this.debounceAccept = -1
    let {found, pending} = this.settled()
    if (!found && pending) return
    let help = found?.result ?? null, stale = false
    for (let query of found ? [found] : this.running) for (let tr of query.updates) {
      if (invalidates(tr, help)) stale = true
      if (help) help = mapHelp(help, tr.changes)
    }
    if (!pending) this.drop()
    this.apply(help, stale)
    if (stale) this.startUpdate()
  }

  // A source without argument ranges, such as a language server
  // answering at the caret, may give another call's start for the
  // same call, so that start is kept while the signatures are and the
  // answer doesn't start before it or past the call's end.
  apply(help: SignatureResult | null, stale: boolean) {
    let {state} = this.view, field = state.field(signatureState, false)
    if (!field) return
    let current = field.help, chosen = false
    if (help) {
      let active = help.activeSignature
      if (current && sameSignatures(current, help)) {
        if (!help.argumentRanges && current.from <= help.from && help.from <= (current.to ?? help.from))
          help = {...help, from: current.from}
        chosen = field.chosen && sameCall(current, help)
        if (chosen) active = current.activeSignature
      }
      help = {...help, activeSignature: Math.max(0, Math.min(help.signatures.length - 1, active ?? 0))}
    }
    this.view.dispatch({effects: [setHelpEffect.of({help, chosen, stale}),
                                  ...announce(state, currentSignatureHelp(state), shownAnswer(state, help))]})
  }

  drop(queries = this.running) {
    this.running = this.running.filter(query => !queries.includes(query))
    if (!this.running.length) {
      clearTimeout(this.debounceAccept)
      this.debounceAccept = -1
    }
    for (let {context, result} of queries) {
      let listeners = context.abortListeners
      if (result !== undefined || !listeners) continue
      context.abortListeners = null
      for (let listener of listeners) {
        try { listener() } catch (e) { logException(this.view.state, e) }
      }
    }
  }

  destroy() {
    this.unschedule()
    this.drop()
  }
}, {
  eventHandlers: {
    // Closes a moment later, since focus can leave during an update,
    // and not when focus moves into the tooltip. Also forgets hints
    // closed for their call, hence `help || pending` rather than
    // `open`.
    blur(event) {
      let {state} = this.view, field = state.field(signatureState)
      let dom = field.tooltip && getTooltip(this.view, field.tooltip)?.dom
      if (state.facet(signatureConfig).closeOnBlur && (field.help || field.pending) &&
          !dom?.contains(event.relatedTarget as Node | null))
        setTimeout(() => this.view.dispatch({effects: closeEffect.of({forget: true})}), 10)
    }
  }
})

/// Ask the sources for signature help at the caret, and show it even
/// if it was closed.
export const showSignatureHelp: StateCommand = ({state, dispatch}) => {
  if (!state.field(signatureState, false)) return false
  dispatch(state.update({effects: startEffect.of(null)}))
  return true
}

function moveSignature(by: number): StateCommand {
  return ({state, dispatch}) => {
    let help = currentSignatureHelp(state)
    if (!help || help.signatures.length < 2) return false
    let count = help.signatures.length, activeSignature = ((help.activeSignature ?? 0) + by + count) % count
    dispatch(state.update({effects: [setSelectedEffect.of(activeSignature),
                                     ...announce(state, help, {...help, activeSignature})]}))
    return true
  }
}

/// Move to the next signature, wrapping from the last to the first.
/// Returns false when the hints show fewer than two.
export const nextSignature: StateCommand = moveSignature(1)

/// Move to the previous signature, wrapping from the first to the
/// last. Returns false when the hints show fewer than two.
export const prevSignature: StateCommand = moveSignature(-1)

/// Close the parameter hints and cancel a pending request. They stay
/// closed until the user moves the caret out of the call or other
/// than by an edit, the editor loses focus, or
/// [`showSignatureHelp`](#codemirror-parameter-hints.showSignatureHelp)
/// shows them again.
///
/// Does nothing while a snippet has a field to go to or completion is
/// active, so that Escape goes to those. Returns true only if the
/// hints were open, so that cancelling only a request, which happens
/// after most caret moves, leaves the key to others.
export const closeSignatureHelp: StateCommand = ({state, dispatch}) => {
  let field = state.field(signatureState, false)
  if (!field || hasNextSnippetField(state) || completionStatus(state) == "active") return false
  if (field.open) dispatch(state.update({effects: closeEffect.of({forget: false})}))
  return !!field.tooltip
}
