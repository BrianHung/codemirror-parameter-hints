import {EditorSelection, StateField} from "@codemirror/state"
import {EditorView, TooltipView, ViewUpdate} from "@codemirror/view"
import {signatureConfig} from "./config"
import {activeParameters, closeEffect, Documentation, SignatureInfo, ParameterInformation, parameterLabel,
        sameActiveParam, sameSignatures, SignatureHelp, SignatureInformation, SignatureResult,
        singleParameter} from "./signature"
import type {SignatureState} from "./state"

// Text is looked for past the label's first `(`, so that it isn't
// found in the function's name.
function labelRange(signature: SignatureInformation, param: ParameterInformation, from: number) {
  if (typeof param.label != "string") return param.label
  let found = signature.label.indexOf(param.label, Math.max(from, signature.label.indexOf("(") + 1))
  return found < 0 ? [-1, -1] : [found, found + param.label.length]
}

function unpack(content: SignatureInfo): {dom: Node, destroy?(): void} {
  return "nodeType" in content ? {dom: content} : content
}

function renderDocumentation(doc: Documentation, view: EditorView, destroy: (() => void)[]) {
  let dom = document.createElement("div")
  dom.className = "cm-signature-documentation"
  if (typeof doc == "function") {
    let content = unpack(doc(view))
    if (content.destroy) destroy.push(content.destroy)
    dom.append(content.dom)
  } else {
    dom.append(typeof doc == "string" ? doc : doc.value)
  }
  return dom
}

function defaultRender(help: SignatureResult, view: EditorView) {
  let dom = document.createElement("div"), destroy: (() => void)[] = []
  let index = help.activeSignature ?? 0, signature = help.signatures[index]
  let sig = dom.appendChild(document.createElement("div"))
  sig.className = "cm-signature"
  // In the label's line, so the tooltip's width counts it
  if (help.signatures.length > 1) {
    let num = sig.appendChild(document.createElement("span"))
    num.className = "cm-signature-num"
    num.textContent = `${index + 1}/${help.signatures.length}`
  }
  let active = activeParameters(help, signature), params = signature.parameters ?? [], pos = 0
  for (let [i, param] of params.entries()) {
    let [from, to] = labelRange(signature, param, pos)
    if (from < pos) continue
    sig.append(signature.label.slice(pos, from))
    let elt = sig.appendChild(document.createElement("span"))
    elt.className = "cm-signature-parameter"
    if (active.includes(i)) {
      elt.classList.add("cm-signature-active-parameter")
      elt.setAttribute("aria-current", "true")
    }
    elt.textContent = signature.label.slice(from, to)
    elt.dataset.parameter = String(i)
    pos = to
  }
  sig.append(signature.label.slice(pos))
  for (let doc of [singleParameter(help)?.documentation, signature.documentation])
    if (doc) dom.appendChild(renderDocumentation(doc, view, destroy))
  return {dom, destroy: () => { for (let f of destroy) f() }}
}

// Documentation compares by identity, so that new documentation
// shows.
function sameContent(a: SignatureHelp, b: SignatureHelp) {
  return sameSignatures(a, b) && sameActiveParam(a, b) && a.signatures.every((s, i) => {
    let o = b.signatures[i], params = s.parameters ?? [], other = o.parameters ?? []
    return s.documentation == o.documentation && params.length == other.length && params.every((p, j) =>
      parameterLabel(s, p) == parameterLabel(o, other[j]) && p.documentation == other[j].documentation)
  })
}

// An active parameter may take several arguments, as `...args`, so
// the one at the caret is selected.
function clickedArgument(help: SignatureResult, parameter: number, head: number) {
  let ranges = help.argumentRanges
  if (!ranges || !activeParameters(help).includes(parameter)) return ranges?.[parameter]
  let index = 0
  for (let [i, range] of ranges.entries()) if (range.from <= head) index = i
  return ranges[index]
}

class SignatureTooltip implements TooltipView {
  dom = document.createElement("div")
  destroyContent: (() => void) | undefined = undefined

  constructor(readonly view: EditorView, readonly stateField: StateField<SignatureState>) {
    this.dom.className = "cm-signature-tooltip"
    this.dom.id = view.state.field(stateField).id
    this.dom.setAttribute("role", "tooltip")
    this.dom.addEventListener("mousedown", event => {
      let param = (event.target as HTMLElement).closest<HTMLElement>(".cm-signature-parameter")
      let help = this.help(), head = view.state.selection.main.head
      let span = param && help && clickedArgument(help, Number(param.dataset.parameter), head)
      if (!span) return
      event.preventDefault()
      view.dispatch({selection: EditorSelection.range(span.from, span.to), userEvent: "select", scrollIntoView: true})
      view.focus()
    })
    // A moment later, as on the editor's blur, since an update that
    // redraws or closes the tooltip also moves focus out of it.
    this.dom.addEventListener("focusout", () => setTimeout(() => {
      if (view.state.field(stateField, false)?.tooltip && view.state.facet(signatureConfig).closeOnBlur &&
          !view.hasFocus && !this.dom.contains(document.activeElement))
        view.dispatch({effects: closeEffect.of({forget: true})})
    }, 10))
    this.draw()
  }

  help(state = this.view.state) {
    return state.field(this.stateField).shown
  }

  update(update: ViewUpdate) {
    let help = this.help(), prev = this.help(update.startState)
    if (update.state.facet(signatureConfig).render != update.startState.facet(signatureConfig).render ||
        help && (!prev || !sameContent(help, prev)))
      this.draw()
  }

  draw() {
    this.destroy()
    let help = this.help()
    if (!help) return
    let {dom, destroy} = unpack((this.view.state.facet(signatureConfig).render || defaultRender)(help, this.view))
    this.dom.replaceChildren(dom)
    this.destroyContent = destroy
  }

  destroy() {
    this.destroyContent?.()
    this.destroyContent = undefined
  }
}

export function signatureTooltip(stateField: StateField<SignatureState>) {
  return (view: EditorView): TooltipView => new SignatureTooltip(view, stateField)
}
