import type { ApiEntry } from "./api/types.ts";
import { animateControlEntries } from "./api/animate-controls.ts";
import { animateEnumEntries } from "./api/animate-enums.ts";
import { animateOptionEntries } from "./api/animate-options.ts";
import { animateTriggerOptionEntries } from "./api/animate-trigger-options.ts";
import { animateTypeEntries } from "./api/animate-types.ts";
import { componentFunctionEntries } from "./api/component-functions.ts";
import { componentPlaceEntries } from "./api/component-places.ts";
import { componentTagEntries } from "./api/component-tags.ts";
import { componentTypeEntries } from "./api/component-types.ts";
import { routerEntries } from "./api/router.ts";
import { testingEntries } from "./api/testing.ts";
import { screenEntries } from "./api/screen.ts";
import { configEntries } from "./api/config.ts";
import { eventEntries } from "./api/events.ts";
import { flowEntries } from "./api/flow.ts";
import { listenEntries } from "./api/listen.ts";
import { markupEntries } from "./api/markup.ts";
import { stylingEntries } from "./api/styling.ts";
import { variableEntries } from "./api/variables.ts";
import { variableTypeEntries } from "./api/variable-types.ts";

export type {
  ApiEntry,
  ApiExample,
  ApiGroup,
  ApiKind,
  ApiMember,
  ApiOption,
  ApiParameter,
} from "./api/types.ts";

export const api: ApiEntry[] = [
  ...variableEntries,
  ...componentFunctionEntries,
  ...variableTypeEntries,
  ...flowEntries,
  ...componentTypeEntries,
  ...markupEntries,
  ...eventEntries,
  ...listenEntries,
  ...stylingEntries,
  ...componentTagEntries,
  ...componentPlaceEntries,
  ...animateOptionEntries,
  ...animateControlEntries,
  ...animateEnumEntries,
  ...animateTriggerOptionEntries,
  ...animateTypeEntries,
  ...configEntries,
  ...screenEntries,
  ...routerEntries,
  ...testingEntries,
];
