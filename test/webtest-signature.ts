import {autocompletion, completionStatus, snippet, startCompletion} from "@codemirror/autocomplete"
import {javascriptLanguage} from "@codemirror/lang-javascript"
import {Compartment, EditorState, Extension, StateEffect, Transaction, TransactionSpec} from "@codemirror/state"
import {EditorView, ViewUpdate} from "@codemirror/view"
import ist from "ist"
import {activeParameters, Call, closeSignatureHelp, currentSignatureHelp, nextSignature, prevSignature, signatureFromTree,
        signatureHelp, signatureHelpStatus, showSignatureHelp, SignatureInformation, SignatureResult} from "codemirror-parameter-hints"

const workspace = document.querySelector("#workspace") as HTMLElement
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// Waits until `get` gives `value` after an update, as autocomplete's tests sync.
const syncs = new Set<() => boolean>()
function sync<T>(view: EditorView, get: (state: EditorState) => T, value: T) {
  return get(view.state) === value ? Promise.resolve() : new Promise<void>((resolve, reject) => {
    let timeout = setTimeout(() => reject(new Error(`Failed to sync: ${get(view.state)} !== ${value}`)), 1000)
    syncs.add(() => get(view.state) === value && (clearTimeout(timeout), resolve(), true))
  })
}
const active = (view: EditorView) => sync(view, signatureHelpStatus, "active")
const label = (state: EditorState) => currentSignatureHelp(state)?.signatures[0].label
const overload = (state: EditorState) => currentSignatureHelp(state)?.activeSignature

const overloads: SignatureInformation[] = [
  {label: "f(a, b)", parameters: [{label: "a"}, {label: "b", documentation: "The second."}], documentation: "Adds."},
  {label: "f(a)", parameters: [{label: "a"}]}
]

let asked: string[] = [], aborted: string[] = []
// Answers after `wait` milliseconds, as a runtime or server does.
function source(wait: number, activeSignature?: (signatures: readonly SignatureInformation[], call: Call) => number) {
  return signatureFromTree({argumentList: "ArgList", separator: ",", activeSignature, lookup: async ({name}, context) => {
    let {state, pos} = context, text = state.sliceDoc(0, pos)
    asked.push(text)
    context.addEventListener("abort", () => aborted.push(text))
    await sleep(wait)
    return /\bf$/.test(name) ? overloads : null
  }})
}

function deferred() {
  let resolve!: (result: SignatureResult) => void
  return {source: () => new Promise<SignatureResult>(r => resolve = r), finish: (result: SignatureResult) => resolve(result)}
}

const hang = () => new Promise<null>(() => {})

const refresh = StateEffect.define()
const needsRefresh = (u: ViewUpdate) => u.transactions.some(tr => tr.effects.some(e => e.is(refresh)))

let views: EditorView[] = []

function mount(doc: string, extensions: Extension) {
  let view = new EditorView({parent: workspace, state: EditorState.create({
    doc, selection: {anchor: doc.length},
    extensions: [javascriptLanguage, javascriptLanguage.data.of({signatureTriggers: ["(", ","]}), extensions,
                 EditorView.updateListener.of(() => { for (let f of syncs) if (f()) syncs.delete(f) })]
  })})
  views.push(view)
  view.focus()
  return view
}

const tooltip = (view: EditorView) => view.dom.querySelector(".cm-signature-tooltip")
const shownText = (view: EditorView) => tooltip(view)?.textContent ?? null

function type(view: EditorView, text: string) {
  let {head} = view.state.selection.main
  view.dispatch({changes: {from: head, insert: text}, selection: {anchor: head + text.length}, userEvent: "input.type"})
}

function select(view: EditorView, anchor: number) {
  view.dispatch({selection: {anchor}, userEvent: "select"})
}

const selected = (view: EditorView) => view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)

function escape(view: EditorView) {
  let event = new KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true})
  view.contentDOM.dispatchEvent(event)
  return event
}

function mousedown(elt: Element) {
  let event = new MouseEvent("mousedown", {bubbles: true, cancelable: true})
  elt.dispatchEvent(event)
  return event
}

describe("signatureHelp", () => {
  afterEach(() => {
    for (let view of views) if (view.dom.parentNode) view.destroy()
    views = []
    workspace.textContent = ""
    syncs.clear()
    asked = []
    aborted = []
  })

  it("asks after a delay, sooner on a trigger character, and once at the end of fast typing", async () => {
    let view = mount("f", signatureHelp({override: [source(20)], delay: 100}))
    type(view, "(")
    await sleep(60)
    for (let ch of "12") {
      type(view, ch)
      await sleep(70)
    }
    ist(shownText(view), null)
    await sleep(100)
    ist(JSON.stringify(asked), JSON.stringify(["f(", "f(12"]))
    ist(JSON.stringify(aborted), JSON.stringify(["f("]))
    ist(shownText(view), "1/2f(a, b)Adds.")
    type(view, ",")
    let shown = tooltip(view)
    await sleep(100)
    ist(shownText(view), "1/2f(a, b)The second.Adds.")
    ist(tooltip(view), shown)
  })

  it("shows a ready source without waiting for a slower fallback", async () => {
    let view = mount("f(", signatureHelp({delay: 0, override: [
      () => ({from: 0, signatures: overloads}),
      context => new Promise<null>(() => context.addEventListener("abort", () => aborted.push("fallback")))
    ]}))
    await sync(view, label, "f(a, b)")
    ist(aborted[0], "fallback")
  })

  it("shows a fallback while waiting for the preferred source", async () => {
    let preferred = deferred()
    let view = mount("f(", signatureHelp({delay: 0, override: [
      preferred.source,
      () => ({from: 0, signatures: [{label: "local"}]})
    ]}))
    await sleep(50)
    ist(currentSignatureHelp(view.state), null)
    await sync(view, label, "local")
    preferred.finish({from: 0, signatures: overloads})
    await sync(view, label, "f(a, b)")
  })

  it("refreshes a visible fallback on request or remote change even if the preferred source hangs", async () => {
    let view = mount("x; f(1", signatureHelp({delay: 0, needsRefresh, override: [hang, source(0)]}))
    await active(view)
    view.dispatch({effects: refresh.of(null)})
    view.dispatch({changes: {from: 0, insert: " "}})
    await sleep(150)
    view.dispatch({changes: {from: 6, insert: "0, "}})
    await sleep(150)
    ist(`${asked.length} ${activeParameters(currentSignatureHelp(view.state)!)}`, "3 1")
    let version = 1, explicit = mount("f(1", signatureHelp({delay: 0, needsRefresh, override: [async () => {
      let seen = version
      await sleep(40)
      return {from: 0, to: 3, signatures: [{label: `f(v${seen})`}]}
    }]}))
    await active(explicit)
    closeSignatureHelp(explicit)
    showSignatureHelp(explicit)
    await sleep(70)
    version = 2
    explicit.dispatch({effects: refresh.of(null)})
    await sync(explicit, label, "f(v2)")
  })

  it("keeps one running query per source, and aborts those it drops", async () => {
    let hung = 0, hungAborted = 0
    let view = mount("f(1", signatureHelp({delay: 0, override: [context => {
      hung++
      context.addEventListener("abort", () => hungAborted++)
      return hang()
    }, source(0)]}))
    await active(view)
    view.dispatch({changes: {from: 2, insert: "0, "}})
    await sleep(150)
    ist(`${hung} ${hungAborted}`, "1 0")
    select(view, view.state.doc.length)
    await sleep(150)
    ist(`${hung} ${hungAborted}`, "2 1")
    let late = mount("f(1, 2", signatureHelp({delay: 100, override: [async () => {
      await sleep(20)
      return {from: 0, to: 6, signatures: [{label: "f(a)"}]}
    }]}))
    await active(late)
    select(late, 3)
    await sleep(110)
    select(late, 4)
    await sleep(140)
    ist(signatureHelpStatus(late.state), "active")
  })

  it("distinguishes parameter text from a pair of offsets, and finds text past the name", async () => {
    let view = mount("s(", signatureHelp({delay: 0, override: [context => ({
      from: 0, activeParameter: 0, signatures: [
        {label: "s(s,t)", parameters: [{label: context.pos == 2 ? "s" : [2, 5]}]}
      ]
    })]}))
    await sleep(0)
    let active = () => {
      let param = tooltip(view)?.querySelector(".cm-signature-active-parameter")
      return param && param.previousSibling!.textContent + `[${param.textContent}]`
    }
    ist(active(), "s([s]")
    type(view, "s")
    await sleep(0)
    ist(active(), "s([s,t]")
  })

  it("cycles, closes until the caret leaves the call, and selects a clicked argument", async () => {
    let view = mount("f(x, y); f(", signatureHelp({override: [source(0)], delay: 0}))
    await active(view)
    let announced = view.dom.querySelector(".cm-announced")!
    announced.textContent = ""
    nextSignature(view)
    ist(view.dom.querySelector(".cm-signature")?.textContent, "2/2f(a)")
    ist(announced.textContent, "Parameter: a")
    nextSignature(view)
    ist(overload(view.state), 0)
    ist(closeSignatureHelp(view))
    ist(signatureHelpStatus(view.state), null)
    announced.textContent = ""
    asked = []
    for (let ch of "1,2") {
      type(view, ch)
      await sleep(60)
    }
    ist(tooltip(view) || currentSignatureHelp(view.state) || announced.textContent, "")
    ist(asked.length, 1)
    view.contentDOM.blur()
    await sleep(20)
    view.focus()
    type(view, "3")
    await active(view)
    select(view, 3)
    await active(view)
    ist(!mousedown(view.dom.querySelector(".cm-signature-documentation")!).defaultPrevented)
    view.contentDOM.blur()
    ist(mousedown(view.dom.querySelectorAll(".cm-signature-parameter")[1]).defaultPrevented)
    ist(selected(view), "y")
    ist(view.hasFocus)
  })

  it("opens closed hints only for transactions with a user event", async () => {
    let view = mount("f(1); f(2); x", signatureHelp({override: [source(0)], delay: 0, needsRefresh}))
    let status = async (spec: TransactionSpec) => {
      view.dispatch(spec)
      await sleep(10)
      return signatureHelpStatus(view.state)
    }
    ist(await status({selection: {anchor: 3}}), null)
    ist(await status({effects: refresh.of(null)}), null)
    view.dispatch({effects: refresh.of(null), userEvent: "select"})
    await active(view)
    ist(await status({selection: {anchor: 9}, userEvent: "select"}), "active")
    closeSignatureHelp(view)
    ist(await status({selection: {anchor: 8}}), null)
    view.dispatch({changes: {from: 0, insert: " "}, selection: {anchor: 14}, userEvent: "undo"})
    ist(await status({selection: {anchor: 9}}), "active")
    ist(await status({selection: {anchor: 3}, userEvent: "select"}), "active")
    closeSignatureHelp(view)
    ist(await status({selection: {anchor: 4}, userEvent: "select"}), "active")
  })

  it("drops a pending request on Escape without taking the key", async () => {
    let view = mount("f(", signatureHelp({override: [source(20)]}))
    ist(!escape(view).defaultPrevented)
    await sleep(150)
    ist(signatureHelpStatus(view.state), null)
  })

  it("leaves Escape to active or pending completion, then closes the hints", async () => {
    let hanging = false
    let view = mount("f(", [signatureHelp({override: [source(0)], delay: 0, above: false}), autocompletion({override: [
      () => hanging ? hang() : {from: 2, options: [{label: "x"}]}
    ]})])
    await active(view)
    startCompletion(view)
    await sync(view, completionStatus, "active")
    ist(signatureHelpStatus(view.state), null)
    escape(view)
    ist(`${completionStatus(view.state)} ${signatureHelpStatus(view.state)}`, "null active")
    hanging = true
    startCompletion(view)
    escape(view)
    ist(`${completionStatus(view.state)} ${signatureHelpStatus(view.state)}`, "null active")
    escape(view)
    ist(signatureHelpStatus(view.state), null)
    view.destroy()
    // Shown above with completion, the hints leave Escape to it even when bound below it.
    let above = mount("f(", [signatureHelp({override: [source(0)], delay: 0}),
                             autocompletion({override: [() => ({from: 2, options: [{label: "x"}]})]})])
    await active(above)
    startCompletion(above)
    await sync(above, completionStatus, "active")
    ist(!closeSignatureHelp(above) && signatureHelpStatus(above.state) == "active")
  })

  it("asks again when closed and reopened in one update or edited remotely while pending, and leaves Escape to a snippet", async () => {
    let view = mount("f(", signatureHelp({override: [source(0)], delay: 0}))
    view.dispatch({changes: {from: 2, insert: "1"}})
    await active(view)
    let trs: Transaction[] = [], collect = (tr: Transaction) => void trs.push(tr)
    closeSignatureHelp({state: view.state, dispatch: collect})
    showSignatureHelp({state: trs[0].state, dispatch: collect})
    view.dispatch(...trs)
    await active(view)
    snippet("${a}, ${b}")(view, null, 2, 2)
    ist(!closeSignatureHelp(view))
  })

  it("aborts a request that asked to on any change, and selects the argument at the caret for a rest parameter", async () => {
    let rest = {label: "g(...xs)", parameters: [{label: "...xs"}], activeParameter: 0}
    let view = mount("g(a, b, c", signatureHelp({delay: 0, override: [context => context.explicit
      ? new Promise<null>(() => context.addEventListener("abort", () => aborted.push("doc"), {onDocChange: true}))
      : {from: 0, signatures: [rest], argumentRanges: [{from: 2, to: 3}, {from: 5, to: 6}, {from: 8, to: 9}]}]}))
    select(view, 6)
    await active(view)
    mousedown(view.dom.querySelector(".cm-signature-parameter")!)
    ist(selected(view), "b")
    showSignatureHelp(view)
    await sleep(60)
    view.dispatch({changes: {from: 9, insert: " "}})
    ist(aborted.join(), "doc")
  })

  it("logs a throwing source once and clears the status", async () => {
    let logged: unknown[] = []
    let view = mount("f(", [EditorView.exceptionSink.of(e => logged.push(e)), signatureHelp({delay: 0, override: [
      () => { throw new Error("sync") }, async () => { throw new Error("async") }
    ]})])
    await sleep(20)
    ist(`${logged.length} ${signatureHelpStatus(view.state)}`, "2 null")
  })

  it("asks again for a call rewritten while a request runs", async () => {
    let view = mount("f(1, 2", signatureHelp({override: [source(100)]}))
    await sleep(150)
    view.dispatch({changes: {from: 0, to: 1, insert: "g"}})
    await sleep(300)
    ist(JSON.stringify(asked), JSON.stringify(["f(1, 2", "g(1, 2"]))
    ist(currentSignatureHelp(view.state), null)
  })

  it("asks outside the view's update, so that sources can read the layout", async () => {
    let view = mount("f(", signatureHelp({delay: 0, override: [context => {
      context.view!.coordsAtPos(context.pos)
      return {from: 0, signatures: overloads}
    }]}))
    await active(view)
    closeSignatureHelp(view)
    showSignatureHelp(view)
    ist(signatureHelpStatus(view.state), "pending")
    await active(view)
    type(view, ",")
    await sleep(60)
    ist(label(view.state), "f(a, b)")
  })

  it("reopens on request even if you type before the answer", async () => {
    let view = mount("f(", signatureHelp({override: [source(20)]}))
    await active(view)
    closeSignatureHelp(view)
    showSignatureHelp(view)
    type(view, "1")
    await active(view)
    let explicit: boolean[] = [], slow = source(100)
    let rewritten = mount("f(1, 2", signatureHelp({activateOnTyping: false, override: [context => {
      explicit.push(context.explicit)
      return slow(context)
    }]}))
    showSignatureHelp(rewritten)
    await sleep(100)
    rewritten.dispatch({changes: {from: 5, insert: "3"}})
    await sleep(200)
    ist(explicit.join(), "true,true")
  })

  it("doesn't redraw the tooltip for changes that leave what it shows", async () => {
    let drawn = 0, destroyed = 0
    let view = mount("f(", signatureHelp({delay: 1000, override: [() => ({from: 0, signatures: [{
      label: "f(a)", documentation: () => ({dom: document.createTextNode(String(++drawn)), destroy: () => destroyed++})
    }]})]}))
    showSignatureHelp(view)
    await sleep(60)
    type(view, "1")
    type(view, "2")
    showSignatureHelp(view)
    await sleep(60)
    ist(`${drawn} ${destroyed}`, "2 1")
    closeSignatureHelp(view)
    ist(`${drawn} ${destroyed}`, "2 2")
  })

  it("keeps the overload chosen in its call when only the documentation functions are new", async () => {
    let view = mount("f(x); f(", signatureHelp({delay: 0, override: [signatureFromTree({
      argumentList: "ArgList", separator: ",",
      lookup: () => overloads.map(sig => ({...sig, documentation: () => document.createTextNode("doc")}))
    })]}))
    await active(view)
    nextSignature(view)
    type(view, "1")
    await sleep(10)
    ist(overload(view.state), 1)
    view.dispatch({selection: {anchor: 2}})
    await sync(view, overload, 0)
  })

  it("hides the hint while the caret is outside its call", async () => {
    let view = mount("f(1); f(2", signatureHelp({override: [source(50)]}))
    select(view, 3)
    await active(view)
    type(view, " ")
    await sleep(200)
    ist(signatureHelpStatus(view.state), "active")
    view.dispatch({selection: {anchor: view.state.doc.length}})
    ist(signatureHelpStatus(view.state), "pending")
    await sync(view, state => currentSignatureHelp(state)?.from, 7)
    view.dispatch({selection: {anchor: 0}})
    closeSignatureHelp(view)
    view.dispatch({changes: {from: 0, insert: " "}, selection: {anchor: view.state.doc.length + 1}, userEvent: "undo"})
    ist(signatureHelpStatus(view.state), "active")
  })

  it("follows the source's overload, and drops a chosen one in a chained call", async () => {
    let view = mount("f(1,2).f(", signatureHelp({override: [source(0, (_, {argument}) => argument)], delay: 0}))
    await active(view)
    type(view, "1,")
    await sync(view, overload, 1)
    prevSignature(view)
    select(view, 5)
    await sync(view, overload, 1)
    select(view, 2)
    await sync(view, overload, 0)
    let from = (state: EditorState) => currentSignatureHelp(state)?.from
    let nested = mount("f(1, f(", signatureHelp({override: [source(0)], delay: 0}))
    select(nested, 3)
    await sync(nested, from, 0)
    select(nested, 7)
    await sync(nested, from, 5)
  })

  it("shows at the caret's line, and keeps the call's start and overload from a source answering at the caret, also on request, but not for the next call", async () => {
    let view = mount("f(\nx = f(\n", signatureHelp({delay: 0, override: [({pos}) => ({from: pos, signatures: overloads})]}))
    select(view, 9)
    await active(view)
    type(view, "1")
    select(view, view.state.doc.length)
    await sleep(50)
    ist(currentSignatureHelp(view.state)?.from, 9)
    ist(Math.abs(tooltip(view)!.getBoundingClientRect().left - view.coordsAtPos(11)!.left) < 3)
    nextSignature(view)
    showSignatureHelp(view)
    await sleep(60)
    let call = (state: EditorState) => `${currentSignatureHelp(state)?.from} ${overload(state)}`
    ist(call(view.state), "9 1")
    select(view, 2)
    await sync(view, call, "2 0")
    let calls = mount("f(1); f(2)", signatureHelp({delay: 0, override: [({pos}) => {
      let from = pos < 5 ? 0 : 6
      return {from, to: from + 4, signatures: overloads}
    }]}))
    select(calls, 2)
    await active(calls)
    nextSignature(calls)
    select(calls, 8)
    await sync(calls, call, "6 0")
  })

  it("re-asks for a reconfiguration of the hints only, without dropping a running request", async () => {
    let other = new Compartment, hints = new Compartment, override = [source(40)]
    let view = mount("f(", [hints.of(signatureHelp({override, activateOnTyping: false})), other.of([])])
    view.dom.style.marginTop = "100px"
    for (let effect of [other.reconfigure(EditorView.theme({})), other.reconfigure([]),
                        hints.reconfigure(signatureHelp({override, activateOnTyping: false, above: false}))]) {
      showSignatureHelp(view)
      await sleep(60)
      view.dispatch({effects: effect})
      await sleep(100)
    }
    ist(`${asked.length} ${aborted.length} ${signatureHelpStatus(view.state)}`, "4 0 active")
    ist(tooltip(view)!.classList.contains("cm-tooltip-below"))
    let data = new Compartment, answer = (label: string) => javascriptLanguage.data.of({signatureHelp: () => ({
      from: 0, signatures: [{label}]
    })})
    let swapped = mount("f(", [data.of(answer("f(a)")), signatureHelp({delay: 0})])
    await sync(swapped, label, "f(a)")
    swapped.dispatch({effects: data.reconfigure(answer("f(b)"))})
    await sync(swapped, label, "f(b)")
  })

  it("replays other changes over a running request, and asks again for those that touch the call", async () => {
    let view = mount("x; f(1)", [javascriptLanguage.data.of({signatureHelp: source(100)}), signatureHelp()])
    let end = () => view.state.doc.length
    select(view, end() - 1)
    for (let i = 0; i < 6; i++) {
      await sleep(40)
      view.dispatch({changes: {from: 0, insert: " "}})
    }
    ist(signatureHelpStatus(view.state), "active")
    await sleep(150)
    view.dispatch({selection: {anchor: end() - 1}})
    await sleep(150)
    view.dispatch({changes: {from: end() - 2, insert: "0, "}})
    await sleep(250)
    ist(JSON.stringify(asked.map(text => text.trim())), JSON.stringify(["x; f(1", "x; f(1", "x; f(0, 1"]))
    ist(activeParameters(currentSignatureHelp(view.state)!).join(), "1")
  })

  it("aborts a running request when the view is destroyed", async () => {
    let logged: unknown[] = []
    let view = mount("f(", [EditorView.exceptionSink.of(e => logged.push(e)), signatureHelp({override: [source(50)]})])
    await sleep(120)
    view.destroy()
    await sleep(60)
    ist(`${aborted.length} ${logged.length}`, "1 0")
  })

  it("gives each editor its own tooltip id", async () => {
    let views = ["f(", "f(x, "].map(doc => mount(doc, signatureHelp({override: [source(0)], delay: 0, closeOnBlur: false})))
    for (let view of views) await active(view)
    let ids = views.map(view => tooltip(view)!.id)
    ist(ids[0] != ids[1])
    for (let [i, view] of views.entries()) ist(view.contentDOM.getAttribute("aria-describedby"), ids[i])
  })

  it("stays idle without sources", async () => {
    let transactions = 0
    let view = mount("f(", [signatureHelp({delay: 0}), EditorView.updateListener.of(u => transactions += u.transactions.length)])
    type(view, "1")
    ist(signatureHelpStatus(view.state), null)
    await sleep(20)
    ist(transactions, 1)
  })

  it("cancels a scheduled request when automatic hints are turned off", async () => {
    let config = new Compartment, override = [source(0)]
    let view = mount("f(", config.of(signatureHelp({override, delay: 20})))
    view.dispatch({effects: config.reconfigure(signatureHelp({override, activateOnTyping: false}))})
    await sleep(50)
    ist(asked.length, 0)
  })

  it("stops asking without automatic hints until the caret moves from the closed call", async () => {
    // Answers at the caret, without the call's extent, as a language server does
    let atCaret = ({pos}: {pos: number}) => (asked.push(""), {from: pos, signatures: overloads})
    let view = mount("f(1); f(", [signatureHelp({override: [atCaret], activateOnTyping: false}), signatureHelp({delay: 0})])
    showSignatureHelp(view)
    await active(view)
    closeSignatureHelp(view)
    type(view, "1")
    await sleep(150)
    ist(asked.length, 1)
    select(view, 3)
    type(view, ",")
    await active(view)
  })

  it("keeps the state and keys without a tooltip, and closes on blur unless any config keeps it", async () => {
    let view = mount("f(x, ", signatureHelp({override: [source(0)], delay: 0, tooltip: false}))
    await active(view)
    view.contentDOM.blur()
    ist(signatureHelpStatus(view.state) == "active" && !tooltip(view))
    await sync(view, signatureHelpStatus, null)
    view.focus()
    type(view, "y")
    await active(view)
    view.destroy()
    let kept = mount("f(", [signatureHelp({override: [source(0)], delay: 0, closeOnBlur: true, defaultKeymap: true}),
                            signatureHelp({delay: 150, closeOnBlur: false, defaultKeymap: false})])
    await sleep(60)
    ist(signatureHelpStatus(kept.state) != "active")
    await active(kept)
    escape(kept)
    kept.contentDOM.blur()
    await sleep(50)
    ist(signatureHelpStatus(kept.state), "active")
  })

  it("drops a pending request on blur, and stays open for focus in the tooltip until it leaves", async () => {
    let docs = document.createElement("div"), button = docs.appendChild(document.createElement("button"))
    let second = docs.appendChild(document.createElement("button"))
    let view = mount("f(", signatureHelp({delay: 0, override: [async () => {
      await sleep(20)
      return {from: 0, signatures: [{label: "f(a)", documentation: () => docs}]}
    }]}))
    view.contentDOM.blur()
    await sleep(50)
    ist(signatureHelpStatus(view.state), null)
    view.focus()
    showSignatureHelp(view)
    await active(view)
    button.focus()
    second.focus()
    await sleep(20)
    ist(signatureHelpStatus(view.state), "active")
    view.focus()
    await sleep(20)
    ist(signatureHelpStatus(view.state), "active")
    button.focus()
    let outside = document.body.appendChild(document.createElement("button"))
    outside.focus()
    await sleep(20)
    ist(signatureHelpStatus(view.state), null)
    outside.remove()
    view.focus()
    showSignatureHelp(view)
    await active(view)
    button.focus()
    closeSignatureHelp(view)
    await sleep(20)
    view.focus()
    type(view, "1")
    await sleep(50)
    ist(signatureHelpStatus(view.state), null)
  })
})
