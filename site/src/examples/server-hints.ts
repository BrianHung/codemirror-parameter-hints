import { callAt, type SignatureInformation, type SignatureSource } from "codemirror-parameter-hints";

declare function askServer(name: string, signal: AbortSignal): Promise<SignatureInformation[] | null>;

export const serverSignatures: SignatureSource = async (context) => {
  const call = callAt(context.state, context.pos, { argumentList: "ArgList", separator: "," });
  if (!call) return null;
  // Aborted when the cursor moves, a newer request starts, the sources change, or the hint closes
  const controller = new AbortController();
  context.addEventListener("abort", () => controller.abort());
  const signatures = await askServer(call.name, controller.signal);
  return signatures && { from: call.callee.from, signatures, activeParameter: call.argument };
};
