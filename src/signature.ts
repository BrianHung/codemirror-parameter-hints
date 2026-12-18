import {ChangeDesc, EditorState, StateEffect} from "@codemirror/state"
import {EditorView} from "@codemirror/view"

/// Documentation in LSP's markup format. Markdown shows as its source
/// text.
export interface MarkupContent {
  /// The format of `value`.
  kind: "plaintext" | "markdown"
  /// The text.
  value: string
}

/// Content built for the tooltip: a DOM node, or one with a
/// `destroy` method to call when it goes away, as autocomplete's
/// `CompletionInfo`.
export type SignatureInfo = Node | {dom: Node, destroy?(): void}

/// Documentation for a signature or parameter: text, LSP markup, or
/// a function that builds the content to show. A new function or
/// object redraws the tooltip, so give the same one for the same
/// text.
export type Documentation = string | MarkupContent | ((view: EditorView) => SignatureInfo)

/// A parameter of a signature, as LSP's `ParameterInformation`.
export interface ParameterInformation {
  /// The parameter's text in the signature's label, or its start and
  /// end offsets there.
  label: string | readonly [number, number]
  /// The parameter's documentation.
  documentation?: Documentation
}

/// A signature of a function, as LSP's `SignatureInformation`.
export interface SignatureInformation {
  /// The signature as the tooltip shows it, such as
  /// `setTimeout(handler, timeout, ...args)`.
  label: string
  /// The signature's documentation.
  documentation?: Documentation
  /// The parameters, in order, which the tooltip marks in the label.
  parameters?: readonly ParameterInformation[]
  /// The parameter the argument at the caret goes to, or null for
  /// none, overriding the help's. Unlike in LSP, this may list
  /// several, as for both of a repeating pair `...value, ...weight`.
  activeParameter?: number | readonly number[] | null
}

/// Signature help, as LSP's `SignatureHelp`.
export interface SignatureHelp {
  /// The signatures the call may have. The tooltip shows one at a
  /// time.
  signatures: readonly SignatureInformation[]
  /// The index of the signature to show. Defaults to 0.
  activeSignature?: number
  /// The active parameter, or parameters, for signatures that don't
  /// name their own.
  activeParameter?: number | readonly number[] | null
}

/// The signatures of the call at a position.
export interface SignatureResult extends SignatureHelp {
  /// Where the call starts, or the caret when a source doesn't know.
  /// The tooltip shows there, or at the start of the caret's line
  /// when that is further down.
  from: number
  /// Where the call ends: before its closing bracket, or at the end
  /// of an unclosed argument list. While the caret is outside `from`
  /// to `to`, the hint hides. Without it, the caret's position never
  /// hides the hint, and a later call with the same signatures keeps
  /// this call's start and chosen overload.
  to?: number
  /// Where each argument is. With these, clicking a parameter in the
  /// tooltip selects its argument, and calls that start at the same
  /// place, as in `a.b().c()`, are told apart.
  argumentRanges?: readonly {from: number, to: number}[]
}

/// The request a
/// [source](#codemirror-parameter-hints.SignatureSource) answers,
/// after LSP's `SignatureHelpContext`.
export class SignatureContext {
  /// @internal
  abortListeners: (() => void)[] | null = []
  /// @internal
  abortOnDocChange = false

  /// Create a new context. Mostly useful for testing sources.
  constructor(
    /// The editor state.
    readonly state: EditorState,
    /// The position of the caret.
    readonly pos: number,
    /// Whether the request came from
    /// [`showSignatureHelp`](#codemirror-parameter-hints.showSignatureHelp).
    readonly explicit: boolean,
    /// The editor view, when the request comes from one.
    readonly view?: EditorView,
    /// What else LSP's `SignatureHelpContext` tells a source.
    options: {triggerCharacter?: string, activeSignatureHelp?: SignatureHelp} = {}
  ) {
    this.triggerCharacter = options.triggerCharacter
    this.activeSignatureHelp = options.activeSignatureHelp
  }

  /// The trigger character typed, if that started the request.
  readonly triggerCharacter: string | undefined
  /// The signature help shown when the request started, if the
  /// tooltip is open.
  readonly activeSignatureHelp: SignatureHelp | undefined

  /// Whether the request was aborted, because the caret moved, the
  /// sources changed, or a newer request replaced it. A
  /// higher-priority answer or dismissal also aborts pending
  /// requests. An aborted request's answer is ignored.
  get aborted() { return this.abortListeners == null }

  /// Registers a function to call when the request is aborted, for a
  /// source that can stop its work, such as by cancelling a request
  /// to a server.
  ///
  /// A change to the document that doesn't set the selection, such as
  /// one from a collaborator, doesn't abort a request. Its answer is
  /// mapped through the change, and asked for again if the change
  /// touched the call. Passing `onDocChange: true` makes any document
  /// change abort it.
  addEventListener(type: "abort", listener: () => void, options?: {onDocChange: boolean}) {
    if (type == "abort" && this.abortListeners) {
      this.abortListeners.push(listener)
      if (options?.onDocChange) this.abortOnDocChange = true
    }
  }
}

/// Finds the signatures of the call at a position, synchronously or
/// not. Register one with a language's data under `signatureHelp`,
/// and the characters that ask at once when typed, as an array of
/// single characters such as `["(", ","]`, under `signatureTriggers`.
export type SignatureSource = (context: SignatureContext) => SignatureResult | null | Promise<SignatureResult | null>

/// The indices of a signature's active parameters, by default the
/// shown signature's: its own `activeParameter`, or else the help's.
/// For your own UI, with
/// [`parameterLabel`](#codemirror-parameter-hints.parameterLabel).
export function activeParameters(help: SignatureHelp,
                                 signature = help.signatures[help.activeSignature ?? 0]): readonly number[] {
  let active = signature?.activeParameter !== undefined ? signature.activeParameter : help.activeParameter
  return typeof active == "number" ? [active] : active ?? []
}

/// A parameter's text, also for a label given as offsets into the
/// signature's.
export function parameterLabel(signature: SignatureInformation, param: ParameterInformation): string {
  return typeof param.label == "string" ? param.label : signature.label.slice(...param.label)
}

export function singleParameter(help: SignatureHelp, signature = help.signatures[help.activeSignature ?? 0]) {
  let active = activeParameters(help, signature)
  return active.length == 1 ? signature.parameters?.[active[0]] : undefined
}

export function sameSignatures(a: SignatureHelp, b: SignatureHelp) {
  return a.signatures.length == b.signatures.length && a.signatures.every((s, i) => s.label == b.signatures[i].label)
}

export function sameActiveParam(a: SignatureHelp, b: SignatureHelp) {
  return a.activeSignature == b.activeSignature && activeParameters(a).join() == activeParameters(b).join()
}

export function mapHelp(help: SignatureResult, changes: ChangeDesc): SignatureResult {
  if (changes.empty) return help
  let ranges = help.argumentRanges?.map(({from, to}) => ({from: changes.mapPos(from), to: changes.mapPos(to, 1)}))
  let to = help.to == null ? undefined : changes.mapPos(help.to, 1)
  return {...help, from: changes.mapPos(help.from), to, argumentRanges: ranges}
}

export const startEffect = StateEffect.define<null>()

// Closes the hints. Unless `forget` is set, hints that showed stay
// closed for their call.
export const closeEffect = StateEffect.define<{forget: boolean}>()

// `stale` asks the sources again, for an answer that a change made
// since its request touched.
export const setHelpEffect = StateEffect.define<{help: SignatureResult | null, chosen: boolean, stale: boolean}>({
  map: (value, changes) => ({...value, help: value.help && mapHelp(value.help, changes)})
})

export const setSelectedEffect = StateEffect.define<number>()

// Whether the update that asked for the refresh had a user event.
export const refreshEffect = StateEffect.define<boolean>()
