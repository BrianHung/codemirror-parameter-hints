import {Extension, Prec} from "@codemirror/state"
import {KeyBinding, keymap} from "@codemirror/view"
import {SignatureConfig, signatureConfig} from "./config"
import {signatureState} from "./state"
import {baseTheme} from "./theme"
import {closeSignatureHelp, nextSignature, prevSignature, showSignatureHelp, signaturePlugin} from "./view"

export {SignatureContext, activeParameters, parameterLabel, type SignatureSource, type SignatureResult,
        type SignatureHelp, type SignatureInformation, type ParameterInformation,
        type Documentation, type MarkupContent, type SignatureInfo} from "./signature"
export {currentSignatureHelp, signatureHelpStatus} from "./state"
export {showSignatureHelp, nextSignature, prevSignature, closeSignatureHelp} from "./view"
export {signatureFromTree, callAt, type Call, type CallSyntax, type SignatureTreeConfig} from "./tree"

/// The keys
/// [`signatureHelp`](#codemirror-parameter-hints.signatureHelp)
/// binds:
///
/// - Ctrl-Shift-Space (Cmd-Shift-Space on macOS):
///   [`showSignatureHelp`](#codemirror-parameter-hints.showSignatureHelp)
/// - Ctrl-Shift-ArrowUp (Cmd-Shift-ArrowUp on macOS):
///   [`prevSignature`](#codemirror-parameter-hints.prevSignature)
/// - Ctrl-Shift-ArrowDown (Cmd-Shift-ArrowDown on macOS):
///   [`nextSignature`](#codemirror-parameter-hints.nextSignature)
/// - Escape:
///   [`closeSignatureHelp`](#codemirror-parameter-hints.closeSignatureHelp)
export const signatureKeymap: readonly KeyBinding[] = [
  {key: "Mod-Shift-Space", run: showSignatureHelp},
  {key: "Mod-Shift-ArrowUp", run: prevSignature},
  {key: "Mod-Shift-ArrowDown", run: nextSignature},
  {key: "Escape", run: closeSignatureHelp}
]

const signatureKeys = Prec.high(keymap.computeN([signatureConfig],
  state => state.facet(signatureConfig).defaultKeymap ? [signatureKeymap] : []))

/// Returns an extension that enables parameter hints: the signature
/// of the call at the caret, from the sources in the language's data
/// under `signatureHelp`. Binds
/// [`signatureKeymap`](#codemirror-parameter-hints.signatureKeymap)
/// unless `defaultKeymap` is false.
///
/// The tooltip is a `cm-signature-tooltip` element. Its default
/// content is a `cm-signature` of the label, whose parameters are
/// `cm-signature-parameter` elements, the active one also
/// `cm-signature-active-parameter`, then `cm-signature-documentation`
/// elements. With several signatures, a `cm-signature-num` at the
/// start of the label counts them. These class names are part of the
/// interface.
export function signatureHelp(config: SignatureConfig = {}): Extension {
  return [signatureConfig.of(config), signatureState, signaturePlugin, baseTheme, signatureKeys]
}
