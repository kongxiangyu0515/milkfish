import type { EffectModule } from "../../../core";
import metadata from "./spec.json";
import recipes from "./adapters.json";
import { paramsSchema, defaultParams, type Params } from "./schema";
import { Preview } from "./Preview";

export const spec = metadata as EffectModule<Params>["spec"];
export const adapters = recipes as EffectModule<Params>["adapters"];
export { paramsSchema, defaultParams, Preview };
export type { Params };
export const effectModule: EffectModule<Params> = { spec, adapters, paramsSchema, defaultParams, Preview };
export default effectModule;
