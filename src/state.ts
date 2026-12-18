import {completionStatus} from "@codemirror/autocomplete"
import {EditorState, StateField, Transaction} from "@codemirror/state"
import {EditorView, showTooltip, Tooltip} from "@codemirror/view"
import {signatureConfig} from "./config"
import {closeEffect, mapHelp, refreshEffect, SignatureResult, SignatureSource, setHelpEffect, setSelectedEffect,
        startEffect} from "./signature"
import {signatureTooltip} from "./tooltip"

export const enum Pending { None, Implicit, Explicit }

function typedTrigger(tr: Transaction): string | undefined {
  if (!tr.isUserEvent("input.type")) return undefined
  let {state} = tr, triggers = state.languageDataAt<readonly string[]>("signatureTriggers", state.selection.main.head)
  let found: string | undefined
  tr.changes.iterChanges((_fromA, _toA, _fromB, _toB, inserted) => {
    let text = inserted.toString()
    for (let chars of triggers) for (let ch of chars) if (text.includes(ch)) found = ch
  })
  return found
}

export function invalidates(tr: Transaction, help: SignatureResult | null) {
  let {head} = tr.startState.selection.main
  return tr.changes.touchesRange(help ? help.from : head, help ? help.to ?? tr.startState.doc.length : head) ||
    tr.state.facet(signatureConfig) != tr.startState.facet(signatureConfig)
}

// Only a transaction with a user event, such as typing or a caret
// move, opens closed hints, as autocomplete only activates on typing.
// Others, as remote edits or a caret moved by another view, refresh
// hints that are open, or pending if they leave the caret alone.
export function fromUser(tr: Transaction) {
  return tr.annotation(Transaction.userEvent) != null
}

const enum Change {
  None = 0,
  User = 1,
  Typed = 2,
  Selected = 4,
  Moved = 8,
  Touched = 16
}

function changeOf(tr: Transaction, help: SignatureResult | null): Change {
  let change = fromUser(tr) ? Change.User : Change.None
  if (tr.isUserEvent("input.type")) change |= Change.Typed
  return change | (tr.selection ? (tr.docChanged ? Change.Selected : Change.Selected | Change.Moved)
    : invalidates(tr, help) ? Change.Touched : Change.None)
}

// An answer still shown while the next one is pending may be for a
// call the caret has left.
function inCall(state: EditorState, help: SignatureResult) {
  let {head} = state.selection.main
  return help.to == null || head >= help.from && head <= help.to
}

export function sameCall(a: SignatureResult, b: SignatureResult) {
  return a.from == b.from && a.argumentRanges?.[0]?.from == b.argumentRanges?.[0]?.from
}

// Whether a change asks the sources, given that it opens closed hints
// or that the hints show or are pending.
function canAsk(state: EditorState, help: SignatureResult | null, dismissed: boolean) {
  return !dismissed && (state.facet(signatureConfig).activateOnTyping || !!help)
}

// Whether hints closed for their call stay closed with a new answer.
function keepsDismissal(help: SignatureResult | null, next: SignatureResult | null, pending: Pending) {
  return pending != Pending.Explicit && !!help && !!next && sameCall(help, next)
}

// Whether the hints show `help`. Below the line, they make way for
// open completion.
function shows(state: EditorState, help: SignatureResult | null, dismissed: boolean): help is SignatureResult {
  let conf = state.facet(signatureConfig)
  return !!help && !dismissed && inCall(state, help) &&
    (!conf.tooltip || conf.above || completionStatus(state) != "active")
}

// The call's start, or the start of the caret's line when that is
// further down, so that the tooltip doesn't cover the line being
// typed.
function anchor(state: EditorState, help: SignatureResult) {
  let line = state.doc.lineAt(state.selection.main.head)
  return help.from < line.from ? line.from : help.from
}

// The shown tooltip is kept while its place holds, so that the
// `showTooltip` facet, and the tooltip's measuring, change only then.
function helpTooltip(state: EditorState, help: SignatureResult, shown: Tooltip | null): Tooltip {
  let pos = anchor(state, help), {above} = state.facet(signatureConfig)
  return shown && shown.pos == pos && shown.above == above ? shown
    : {pos, above, create: above ? createAbove : createBelow}
}

// What the hints show once `help` arrives, as the field's update
// decides it, so the plugin can announce it.
export function shownAnswer(state: EditorState, help: SignatureResult | null): SignatureResult | null {
  let {dismissed, pending} = state.field(signatureState), current = state.field(signatureState).help
  return shows(state, help, dismissed && keepsDismissal(current, help, pending)) ? help : null
}

export class SignatureState {
  private constructor(
    readonly id: string,
    readonly sources: readonly SignatureSource[],
    readonly help: SignatureResult | null,
    readonly dismissed: boolean,
    readonly chosen: boolean,
    readonly pending: Pending,
    readonly trigger: string | undefined,
    readonly tooltip: Tooltip | null
  ) {}

  get shown() { return this.tooltip ? this.help : null }

  get open() { return !!this.tooltip || !!this.pending }

  // Starts out asking, so that an editor shows the hint for a call
  // already at the caret.
  static start(state: EditorState) {
    let sources = activeSources(state)
    let pending = sources.length && state.facet(signatureConfig).activateOnTyping ? Pending.Implicit : Pending.None
    return new SignatureState(`cm-signature-${Math.floor(Math.random() * 2e6).toString(36)}`, sources,
                              null, false, false, pending, undefined, null)
  }

  update(tr: Transaction): SignatureState {
    let {state} = tr, change = changeOf(tr, this.help), sources = activeSources(state)
    if (sources.length == this.sources.length && sources.every((s, i) => s == this.sources[i])) sources = this.sources
    else change |= Change.Touched
    let help = this.help && mapHelp(this.help, tr.changes), {dismissed, chosen, pending} = this
    // Closed hints open again on a caret move that isn't an edit, and
    // once an edit leaves the caret outside their call.
    if (dismissed && (change & Change.User) && ((change & Change.Moved) || !help || !inCall(state, help)))
      dismissed = false
    let typed = typedTrigger(tr)
    // An explicit request stays explicit as you type. A typed trigger
    // asks, as does a user event with `activateOnTyping`. Other changes
    // ask only for hints that show or are pending, and hints closed for
    // their call only on a trigger.
    if (pending == Pending.Explicit ? change & Change.Moved
        : change & (Change.Typed | Change.Selected | Change.Touched))
      pending = typed || canAsk(state, help, dismissed) &&
        (!!(change & Change.User) || !!this.tooltip || !!this.pending && !tr.selection)
        ? Pending.Implicit : Pending.None
    for (let effect of tr.effects) {
      if (effect.is(startEffect)) {
        pending = Pending.Explicit
      } else if (effect.is(setHelpEffect)) {
        dismissed = dismissed && keepsDismissal(help, effect.value.help, pending)
        ;({help, chosen} = effect.value)
        pending = effect.value.stale ? pending || Pending.Implicit : Pending.None
      } else if (effect.is(refreshEffect)) {
        if (canAsk(state, help, dismissed) && (effect.value || this.open)) pending = pending || Pending.Implicit
      } else if (effect.is(setSelectedEffect)) {
        if (help) help = {...help, activeSignature: effect.value}
        chosen = true
      } else if (effect.is(closeEffect)) {
        if (effect.value.forget) help = null
        dismissed = !effect.value.forget && !!this.tooltip
        chosen = false
        pending = Pending.None
      }
    }
    if (!sources.length) {
      help = null
      dismissed = false
      pending = Pending.None
    }
    let trigger = !pending ? undefined : tr.docChanged || tr.selection ? typed : this.trigger
    let tooltip = shows(state, help, dismissed) ? helpTooltip(state, help, this.tooltip) : null
    if (sources == this.sources && help == this.help && dismissed == this.dismissed && chosen == this.chosen &&
        pending == this.pending && trigger == this.trigger && tooltip == this.tooltip) return this
    return new SignatureState(this.id, sources, help, dismissed, chosen, pending, trigger, tooltip)
  }
}

function activeSources(state: EditorState) {
  return state.facet(signatureConfig).override ??
    state.languageDataAt<SignatureSource>("signatureHelp", state.selection.main.head)
}

export const signatureState = StateField.define<SignatureState>({
  create: SignatureState.start,
  update: (value, tr) => value.update(tr),
  provide: field => [
    showTooltip.compute([field, signatureConfig], state =>
      state.facet(signatureConfig).tooltip ? state.field(field).tooltip : null),
    EditorView.contentAttributes.compute([field, signatureConfig], (state): Record<string, string> => {
      let {tooltip, id} = state.field(field)
      return state.facet(signatureConfig).tooltip && tooltip ? {"aria-describedby": id} : {}
    })
  ]
})

// The tooltip manager keeps a view whose `create` is unchanged, with
// its old side, so each side has its own.
const createAbove = signatureTooltip(signatureState), createBelow = signatureTooltip(signatureState)

/// The signature help the hints show, or null when they aren't
/// active. Its `activeSignature` is the one shown.
export function currentSignatureHelp(state: EditorState): SignatureResult | null {
  return state.field(signatureState, false)?.shown ?? null
}

/// Get the status of parameter hints: `"active"` while they are open
/// (the tooltip shows or, with `tooltip: false`, there is help at the
/// caret that wasn't closed), `"pending"` while the sources are to be
/// asked with none open, or null.
export function signatureHelpStatus(state: EditorState): "active" | "pending" | null {
  let field = state.field(signatureState, false)
  return field?.tooltip ? "active" : field?.pending ? "pending" : null
}
