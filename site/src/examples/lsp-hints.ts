import { LSPPlugin } from "@codemirror/lsp-client";
import type { EditorView } from "@codemirror/view";
import type { Documentation, SignatureHelp, SignatureSource } from "codemirror-parameter-hints";

// Markdown, as the server sends it, shown as HTML, with one function
// per text, so that the tooltip isn't redrawn for every answer
const rendered = new Map<string, (view: EditorView) => Node>();
const html = (doc: Documentation | undefined) => {
  if (typeof doc != "object") return doc;
  const key = doc.kind + ":" + doc.value;
  let render = rendered.get(key);
  if (!render) {
    render = (view) => Object.assign(document.createElement("div"), { innerHTML: LSPPlugin.get(view)!.docToHTML(doc) });
    rendered.set(key, render);
  }
  return render;
};

export const lspSignatures: SignatureSource = async (context) => {
  const { view, pos, explicit, triggerCharacter, activeSignatureHelp } = context;
  const plugin = view && LSPPlugin.get(view), capabilities = plugin?.client.serverCapabilities;
  if (!plugin || (capabilities && !capabilities.signatureHelpProvider)) return null;
  plugin.client.sync();
  const help = await plugin.client.request<object, SignatureHelp | null>("textDocument/signatureHelp", {
    textDocument: { uri: plugin.uri },
    position: plugin.toPosition(pos),
    context: {
      triggerKind: explicit ? 1 : triggerCharacter ? 2 : 3,
      triggerCharacter,
      isRetrigger: !!activeSignatureHelp,
      activeSignatureHelp,
    },
  });
  if (!help) return null;
  const signatures = help.signatures.map((s) => ({
    ...s,
    documentation: html(s.documentation),
    parameters: s.parameters?.map((p) => ({ ...p, documentation: html(p.documentation) })),
  }));
  return { ...help, signatures, from: pos };
};
