import { javascriptLanguage } from "@codemirror/lang-javascript";
import {
  findReferencesKeymap,
  formatKeymap,
  hoverTooltips,
  jumpToDefinitionKeymap,
  LSPClient,
  renameKeymap,
  serverCompletion,
  serverDiagnostics,
  type Transport,
} from "@codemirror/lsp-client";
import { keymap } from "@codemirror/view";
import { signatureHelp } from "codemirror-parameter-hints";
import { lspSignatures } from "./lsp-hints";

declare const transport: Transport;

// lsp-client's parts, without its own signature help
const client = new LSPClient({
  extensions: [
    serverCompletion(),
    hoverTooltips(),
    serverDiagnostics(),
    keymap.of([...formatKeymap, ...renameKeymap, ...jumpToDefinitionKeymap, ...findReferencesKeymap]),
  ],
}).connect(transport);

export const lspEditor = (uri: string) => [
  client.plugin(uri, "javascript"),
  // The server's trigger characters, to ask again as you type them
  javascriptLanguage.data.of({ signatureTriggers: ["(", ","] }),
  signatureHelp({ override: [lspSignatures] }),
];
