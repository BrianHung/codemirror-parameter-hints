import {javascriptLanguage, typescriptLanguage} from "@codemirror/lang-javascript"
import {EditorState} from "@codemirror/state"
import ist from "ist"
import {activeParameters, callAt, SignatureContext, signatureFromTree, SignatureResult} from "codemirror-parameter-hints"

const syntax = {argumentList: "ArgList", separator: ","}

const parameters: Record<string, string[]> = {"Math.max": ["...values"], setTimeout: ["handler", "timeout", "...args"],
                                               print: ["*values", "sep"]}

// Signatures for JavaScript calls, from what their callee names, as DevTools finds them.
const javascriptSignature = signatureFromTree({
  ...syntax,
  lookup: ({name}) => parameters[name] ? [{label: `${name}(${parameters[name].join(", ")})`,
                                       parameters: parameters[name].map(label => ({label}))}] : null
})

function hintAt(doc: string, source = javascriptSignature) {
  let pos = doc.indexOf("|")
  let state = EditorState.create({doc: doc.replace("|", ""), selection: {anchor: pos}, extensions: javascriptLanguage})
  return source(new SignatureContext(state, pos, false)) as SignatureResult | null
}

function described(result: SignatureResult | null, doc: string) {
  if (!result) return null
  let text = doc.replace("|", "")
  return [result.signatures[0].label, result.signatures[0].activeParameter, text.slice(result.from, result.to),
          result.argumentRanges!.map(({from, to}) => text.slice(from, to))]
}

describe("signatureFromTree", () => {
  it("finds the innermost call and its argument", () => {
    let docs = ["setTimeout(f, Math.max(1, |2), x)", "setTimeout( f , 10, a,|)", "setTimeout(f)|", "Math.max(|/* empty */)",
                "Math.max /* c */ ?.(1, |)", "print(1, 2|)", "Math.max(1,\n  |"]
    ist(JSON.stringify(docs.map(doc => described(hintAt(doc), doc))), JSON.stringify([
      ["Math.max(...values)", 0, "Math.max(1, 2", ["1", "2"]],
      ["setTimeout(handler, timeout, ...args)", 2, "setTimeout( f , 10, a,", ["f", "10", "a", ""]],
      null,
      ["Math.max(...values)", 0, "Math.max(/* empty */", [""]],
      ["Math.max(...values)", 0, "Math.max /* c */ ?.(1, ", ["1", ""]],
      ["print(*values, sep)", 0, "print(1, 2", ["1", "2"]],
      ["Math.max(...values)", 0, "Math.max(1,\n  ", ["1", ""]]
    ]))
    let at = (doc: string, pos: number) => callAt(EditorState.create({doc, extensions: javascriptLanguage}), pos, syntax)!
    let {name, callee, argumentList, argument, closed, argumentRanges} = at("f(a, b)", 5)
    ist(`${name} ${callee.name} ${argumentList.name} ${argument} ${closed} ${argumentRanges.length}`,
        "f VariableName ArgList 1 true 2")
    ist(!at("f(a", 2).closed)
    ist(callAt(EditorState.create({doc: "f(a"}), 2, syntax, javascriptLanguage.parser.parse("f(a"))?.name, "f")
  })

  it("looks past type arguments", () => {
    let state = EditorState.create({doc: "f<number>(1, )", extensions: typescriptLanguage})
    ist(callAt(state, 13, {...syntax, callees: ["VariableName"]})?.name, "f")
  })

  it("waits for an asynchronous lookup", async () => {
    let later = signatureFromTree({...syntax, callees: ["VariableName"],
                                   lookup: async ({name, callee}) => [{label: `${name}:${callee.name}(a, b)`, parameters: [{label: [15, 16]}, {label: [18, 19]}]},
                                                                      {label: "g(x)", activeParameter: 0}],
                                   activeParameter: (_, {argument}) => [argument, argument + 1],
                                   activeSignature: (_, {argumentRanges: [first]}, {state}) => +state.sliceDoc(first.from, first.to) + 1})
    let result = await hintAt("f(1, |", later)
    ist(JSON.stringify(result?.signatures.map(s => s.activeParameter)), "[[1,2],0]")
    ist(result?.signatures[0].label, "f:VariableName(a, b)")
    ist(result?.activeSignature, 2)
    ist(hintAt("a.f(|", later), null)
  })

  it("lets a signature's null active parameter override the help's", () => {
    ist(activeParameters({activeParameter: 1, signatures: [{label: "f(a, b)", activeParameter: null}]}).length, 0)
  })
})
