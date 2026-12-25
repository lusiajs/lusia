import { pairedImages } from "#compiler/template/scan/image.ts";
import type { LintFinding, LintRule } from "../types.ts";

const FLOW_TAG = /<(\/?)(IF|ELSEIF|ELSE|EACH|FOR|TRY|CATCH|img)(?=[\s/>])/g;
const BLOCK_TAGS = ["IF", "EACH", "FOR", "TRY"];

interface OpenBlock {
  name: string;
  /** ELSE or CATCH was read: no other branch can follow. */
  sawLast: boolean;
}

/** Mirrors the compiler: ELSEIF and ELSE sit inside an open <IF>, CATCH inside an open <TRY> or <img>, and ELSE and CATCH come last. */
export const flowChain: LintRule = ({ markup }) => {
  const findings: LintFinding[] = [];
  const open: OpenBlock[] = [];
  const images = pairedImages(markup);
  for (const match of markup.matchAll(FLOW_TAG)) {
    if (match[2] === "img") {
      trackImage(match, open, images);
      continue;
    }
    const message = flowMessage(match, open);
    if (message) findings.push(flowFinding(match.index, message));
  }
  return findings;
};

function flowFinding(offset: number, message: string): LintFinding {
  return { offset, code: "flow-chain", message, severity: "error" };
}

function flowMessage(match: RegExpMatchArray, open: OpenBlock[]): string | undefined {
  const [, slash = "", name = ""] = match;
  if (slash === "/") return closeMessage(name, open);
  if (BLOCK_TAGS.includes(name)) {
    open.push({ name, sawLast: false });
    return undefined;
  }
  return branchMessage(name, open);
}

function closeMessage(name: string, open: OpenBlock[]): string | undefined {
  if (name === "ELSEIF" || name === "ELSE" || name === "CATCH") {
    return `</${name}> is not used. <${name}> has no closing tag`;
  }
  open.pop();
  return undefined;
}

function branchMessage(name: string, open: OpenBlock[]): string | undefined {
  const top = open.at(-1);
  if (name === "CATCH") return catchMessage(top);
  if (top?.name !== "IF") return `<${name}> must be inside an <IF> block`;
  if (top.sawLast) return "<ELSE> must be the last branch";
  if (name === "ELSE") top.sawLast = true;
  return undefined;
}

function trackImage(match: RegExpMatchArray, open: OpenBlock[], images: ReadonlySet<number>): void {
  if (images.has(match.index!)) open.push({ name: "img", sawLast: false });
  else if (match[1] === "/" && open.at(-1)?.name === "img") open.pop();
}

function catchMessage(top: OpenBlock | undefined): string | undefined {
  if ((top?.name !== "TRY" && top?.name !== "img") || top.sawLast) {
    return "<CATCH> must be inside a <TRY> block or an <img>";
  }
  top.sawLast = true;
  return undefined;
}
