import {combineConfig, Facet} from "@codemirror/state"
import {EditorView, ViewUpdate} from "@codemirror/view"
import {SignatureInfo, SignatureResult, SignatureSource} from "./signature"

export interface SignatureConfig {
  /// Sources to use instead of the language's `signatureHelp` data.
  /// Sources run concurrently. Earlier sources take precedence, but a
  /// later source may show a hint while an earlier one is still
  /// pending. Defaults to null, which reads sources from the
  /// language data.
  override?: readonly SignatureSource[] | null
  /// Whether the tooltip shows above the line, or below it when there
  /// is no room above. Defaults to true, so that it shows with the
  /// completion list. Below the line, it hides while the completion
  /// list is open.
  above?: boolean
  /// Whether to show the tooltip. Defaults to true. Set it to false
  /// to show the help elsewhere, as in a status bar, from
  /// [`currentSignatureHelp`](#codemirror-parameter-hints.currentSignatureHelp).
  /// The keys still work.
  tooltip?: boolean
  /// How long to wait, in milliseconds, after a change before asking
  /// the sources again. Defaults to 100. A trigger character or
  /// explicit request asks after 50.
  delay?: number
  /// How long to wait, in milliseconds, for an earlier source before
  /// showing a later source's answer. Defaults to 100.
  updateSyncTime?: number
  /// Whether to close the hints when the editor loses focus, unless
  /// focus moves into the tooltip. Defaults to true.
  closeOnBlur?: boolean
  /// Whether typing and moving the caret ask the sources. Defaults
  /// to true. When false, only trigger characters and
  /// [`showSignatureHelp`](#codemirror-parameter-hints.showSignatureHelp)
  /// do. Either way, only a transaction with a
  /// [user event](#state.Transaction^userEvent) opens closed hints.
  activateOnTyping?: boolean
  /// Whether an update that doesn't change the document, selection,
  /// or configuration should make the sources answer again, for a
  /// source that answers from other state. Hints closed for their
  /// call stay closed. Defaults to null.
  needsRefresh?: ((update: ViewUpdate) => boolean) | null
  /// Whether to bind
  /// [`signatureKeymap`](#codemirror-parameter-hints.signatureKeymap).
  /// Defaults to true.
  defaultKeymap?: boolean
  /// Builds the tooltip's content. Its `destroy`, if any, is called
  /// when it is replaced or the tooltip closes. Called when the
  /// signatures, their documentation, or the active signature or
  /// parameters change. By default, shows the active signature, then
  /// the active parameter's and the signature's documentation.
  render?: ((help: SignatureResult, view: EditorView) => SignatureInfo) | null
}

export const signatureConfig = Facet.define<SignatureConfig, Required<SignatureConfig>>({
  combine: configs => combineConfig(configs, {
    override: null,
    above: true,
    tooltip: true,
    delay: 100,
    updateSyncTime: 100,
    closeOnBlur: true,
    activateOnTyping: true,
    needsRefresh: null,
    defaultKeymap: true,
    render: null
  }, {
    delay: Math.max,
    tooltip: (a, b) => a && b,
    closeOnBlur: (a, b) => a && b,
    activateOnTyping: (a, b) => a && b,
    needsRefresh: (a, b) => !a ? b : !b ? a : update => a(update) || b(update),
    defaultKeymap: (a, b) => a && b
  })
})
