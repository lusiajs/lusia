import { compute } from "./compute.ts";
import { createVariable } from "./create.ts";
import { getGlobal, setGlobal } from "./global.ts";
import { autoRun, watchVariables } from "./update.ts";

export type { UpdateOptions, Variable } from "./create.ts";

export const variable = Object.assign(createVariable, {
  compute,
  autoRun,
  watch: watchVariables,
  setGlobal,
  getGlobal,
});
