// Build the reference that the website shows from src/README.md and the doc comments of the
// exports, like codemirror.net's bin/build-docs.

const {gather} = require("getdocs-ts")
const {build} = require("builddocs")
const {join} = require("path"), fs = require("fs")

let root = join(__dirname, ".."), src = join(root, "src"), name = "codemirror-parameter-hints"
let out = join(root, "site", "src", "docs", "reference.html")

// getdocs drops `null` from an optional property's type, as it does `undefined`.
function keepNull(item, sources) {
  if (item.optional && item.loc && !(item.type == "union" && item.typeArgs.some(t => t.type == "null"))) {
    let source = sources[item.loc.file] ??= fs.readFileSync(join(src, item.loc.file), "utf8")
    let decl = source.split("\n").slice(item.loc.line - 1).find(line => !/^\s*\/\/\//.test(line))
    if (/\?: [^()]*\| null$/.test(decl)) {
      let {kind, id, description, loc, optional, ...type} = item
      for (let key in type) delete item[key]
      Object.assign(item, {type: "union", typeArgs: [type, {type: "null"}]})
    }
  }
  for (let value of Object.values(item)) if (value && typeof value == "object") keepNull(value, sources)
  return item
}

let html = build({
  name,
  mainText: fs.readFileSync(join(src, "README.md"), "utf8"),
  anchorPrefix: `${name}.`,
  allowUnresolvedTypes: false,
  // Autocomplete leaves the type of `autocompletion`'s config out of its docs.
  imports: [{CompletionConfig: false, SignatureConfig: false}, type => {
    let cm = /@codemirror\/(\w+)/.exec(type.typeSource)
    if (cm) return `https://codemirror.net/docs/ref/#${cm[1]}.${type.type}`
    let lezer = /@lezer\/(\w+)/.exec(type.typeSource)
    if (lezer) return `https://lezer.codemirror.net/docs/ref/#${lezer[1]}.${type.type}`
    if (/\blib\.dom\.d\.ts$/.test(type.typeSource))
      return `https://developer.mozilla.org/en-US/docs/Web/API/${type.type}`
  }]
}, keepNull(gather({filename: join(src, "index.ts"), basedir: src}), {}))
  .replace(/href="#(autocomplete|commands|language|lint|state|view)\./g, 'href="https://codemirror.net/docs/ref/#$1.')
  .replace(/href="#(common|lr|highlight)\./g, 'href="https://lezer.codemirror.net/docs/ref/#$1.')
  .replace(/<h3>(.*?)<\/h3>/g, (_, title) => `<h3 id="${title.toLowerCase().replace(/\W+/g, "-")}">${title}</h3>`)

let ids = new Set([...html.matchAll(/ id="([^"]*)"/g)].map(m => m[1]))
for (let [, id] of html.matchAll(/href="#([^"]*)"/g))
  if (!ids.has(id)) throw new Error(`Link to missing #${id}`)
fs.writeFileSync(out, html)
