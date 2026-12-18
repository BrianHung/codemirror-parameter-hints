import {build, watch} from "@marijn/buildtool"
import {fileURLToPath} from "node:url"
import {dirname, join} from "node:path"

// Builds the package like cm-buildhelper, with links to this package's reference instead of codemirror.net.

let root = dirname(fileURLToPath(import.meta.url)), name = "codemirror-parameter-hints"
let main = join(root, "src", "index.ts")
let reference = "https://parameter-hints.brianhung.me/docs/"

function refLink(pkg, anchor) {
  if (/^(autocomplete|commands|language|lint|state|view)$/.test(pkg)) return `https://codemirror.net/docs/ref/#${anchor}`
  if (/^(common|lr|highlight)$/.test(pkg)) return `https://lezer.codemirror.net/docs/ref/#${anchor}`
  return null
}

function expandLink(anchor) {
  let pkg = /^[\w-]+(?=\.)/.exec(anchor)?.[0]
  return pkg == name ? `${reference}#${anchor}` : refLink(pkg, anchor)
}

let options = {pureTopCalls: true, typeCheck: true, expandLink,
               tsOptions: {lib: ["es2020", "dom"], types: ["mocha"]}}

if (process.argv.includes("--watch")) {
  watch([main], [], options)
} else {
  build(main, options).then(result => {
    if (!result) process.exit(1)
  })
}
