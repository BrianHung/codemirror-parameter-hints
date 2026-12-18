import {syntaxTree} from "@codemirror/language"
import {EditorState} from "@codemirror/state"
import {NodeProp, SyntaxNode, Tree} from "@lezer/common"
import {parameterLabel, SignatureContext, SignatureInformation, SignatureResult, SignatureSource} from "./signature"

function closingBracket(list: SyntaxNode): SyntaxNode | null {
  let open = list.firstChild, close = list.lastChild
  return open && close && close.from > open.from &&
    open.type.prop(NodeProp.closedBy)?.includes(close.name) ? close : null
}

function argumentRanges(list: SyntaxNode, separator: string, end: number) {
  let ranges: {from: number, to: number}[] = [], from = -1, to = -1
  let add = (at: number) => { ranges.push(from < 0 ? {from: at, to: at} : {from, to}); from = -1 }
  for (let node = list.firstChild?.nextSibling; node && node.from < end; node = node.nextSibling) {
    if (node.name == separator) add(node.from)
    else if (!node.type.isSkipped) {
      if (from < 0) from = node.from
      to = node.to
    }
  }
  add(end)
  return ranges
}

/// How calls look in a language's syntax tree, for
/// [`callAt`](#codemirror-parameter-hints.callAt) and
/// [`signatureFromTree`](#codemirror-parameter-hints.signatureFromTree).
export interface CallSyntax {
  /// The name of the nodes that hold a call's arguments between
  /// brackets, such as `"ArgList"`.
  argumentList: string
  /// The name of the tokens between arguments, such as `","`.
  separator: string
  /// The node names a callee may have, such as `["VariableName",
  /// "MemberExpression"]`. An argument list after any other node
  /// isn't a call. Defaults to allowing any name.
  callees?: readonly string[]
}

/// A function call in the syntax tree, as
/// [`callAt`](#codemirror-parameter-hints.callAt) finds it.
export interface Call {
  /// The node before the argument list, past comments, punctuation
  /// such as `?.`, and type arguments, as in `f<T>(x)`.
  callee: SyntaxNode
  /// The callee's text, such as `"Math.max"`.
  name: string
  /// The node that holds the arguments.
  argumentList: SyntaxNode
  /// The index of the argument at the position asked about.
  argument: number
  /// Whether the argument list has its closing bracket.
  closed: boolean
  /// Where the arguments end: before the closing bracket, or at the
  /// end of an unclosed list.
  to: number
  /// Where each argument is, without surrounding whitespace. An empty
  /// argument, as the one in an empty list, has an empty range, so
  /// `argument` is always less than the length.
  argumentRanges: readonly {from: number, to: number}[]
}

const isWord = (node: SyntaxNode) => !node.type.isSkipped && /\w/.test(node.name)

function wordBefore(node: SyntaxNode | null) {
  while (node && !isWord(node)) node = node.prevSibling
  return node
}

// A callee that is a name and then a bracketed list other than
// arguments, as `f<T>` is a name and type arguments, is taken to be
// the name.
function calleeOf(list: SyntaxNode): SyntaxNode | null {
  let callee = wordBefore(list.prevSibling), last = callee?.lastChild
  let name = last && last.name != list.name && last.firstChild && !isWord(last.firstChild) &&
    wordBefore(last.prevSibling)
  return name && callee && name.from == callee.from ? name : callee
}

/// Find the innermost call whose argument list holds `pos`, in the
/// syntax tree of a language whose calls are `callee(a, b)`. `tree`
/// defaults to the state's syntax tree; pass
/// [`ensureSyntaxTree`](#language.ensureSyntaxTree)'s result for a
/// complete parse.
export function callAt(state: EditorState, pos: number, syntax: CallSyntax,
                       tree: Tree = syntaxTree(state)): Call | null {
  for (let list: SyntaxNode | null = tree.resolveInner(pos, -1); list; list = list.parent) {
    if (list.name != syntax.argumentList) continue
    let close = closingBracket(list), callee = calleeOf(list), {callees} = syntax
    if (pos <= list.from || close && pos >= list.to || !callee || callees && !callees.includes(callee.name))
      continue
    let separators = list.getChildren(syntax.separator), to = close ? close.from : list.to
    return {
      callee, name: state.sliceDoc(callee.from, callee.to), argumentList: list,
      argument: separators.filter(node => node.to <= pos).length,
      closed: !!close,
      to,
      argumentRanges: argumentRanges(list, syntax.separator, to)
    }
  }
  return null
}

function defaultActive(signature: SignatureInformation, {argument}: Call): number | null {
  let parameters = signature.parameters ?? []
  let rest = parameters.findIndex(param => /^(\.\.\.|\*(?!\*))/.test(parameterLabel(signature, param)))
  return rest >= 0 && argument >= rest ? rest : argument < parameters.length ? argument : null
}

/// The configuration of
/// [`signatureFromTree`](#codemirror-parameter-hints.signatureFromTree):
/// how calls look, and where their signatures come from.
export interface SignatureTreeConfig extends CallSyntax {
  /// The signatures of the function called. `call.name` is the
  /// callee's text; `call.callee` is its node, for a lookup that
  /// needs its parts, such as the object of a method call.
  lookup: (call: Call, context: SignatureContext) =>
    readonly SignatureInformation[] | null | Promise<readonly SignatureInformation[] | null>
  /// The parameter, or parameters, the call's current argument goes
  /// to, for signatures that don't set their own `activeParameter`.
  /// Defaults to the parameter at the argument's index, or, from a
  /// parameter whose label starts with `...` or a single `*`, that one.
  activeParameter?: (signature: SignatureInformation, call: Call, context: SignatureContext) =>
    number | readonly number[] | null
  /// The index of the signature to show first, such as the overload
  /// that best fits the arguments. Defaults to 0. The user can still
  /// move to the others.
  activeSignature?: (signatures: readonly SignatureInformation[], call: Call, context: SignatureContext) =>
    number
}

/// Returns a source that finds the call at the caret in the syntax
/// tree, as for a language whose calls are `callee(a, b)`, and asks
/// `lookup` for the signatures of the function the callee names.
export function signatureFromTree(config: SignatureTreeConfig): SignatureSource {
  let {lookup, activeParameter = defaultActive, activeSignature} = config
  return context => {
    let call = callAt(context.state, context.pos, config)
    if (!call) return null
    let {callee, to, argumentRanges} = call
    let result = (signatures: readonly SignatureInformation[] | null): SignatureResult | null => signatures?.length ? {
      from: callee.from,
      to,
      signatures: signatures.map(signature => signature.activeParameter !== undefined ? signature
        : {...signature, activeParameter: activeParameter(signature, call, context)}),
      activeSignature: activeSignature ? activeSignature(signatures, call, context) : 0,
      argumentRanges
    } : null
    let signatures = lookup(call, context)
    return signatures && "then" in signatures ? signatures.then(result) : result(signatures)
  }
}
