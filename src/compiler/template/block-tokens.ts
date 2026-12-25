import type { Template } from "./types/template.ts";

export type BlockName = "IF" | "EACH" | "FOR" | "TRY" | "PORTAL";
export type BodyReader = () => Template;

export const OPEN_TAG = /<(IF|EACH|FOR|TRY|PORTAL)(?=[\s/>])/y;
export const CLOSE_TAG = /<\/(IF|ELSEIF|ELSE|EACH|FOR|TRY|CATCH|PORTAL)\s*>/y;
export const CHAIN_TAG = /<(ELSEIF|ELSE|CATCH)(?=[\s/>])/y;
