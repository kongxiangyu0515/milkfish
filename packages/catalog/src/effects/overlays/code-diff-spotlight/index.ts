import type { AdapterRecipe, EffectSpec, TargetToolId } from "@milkfish/schema";
import type { EffectModule } from "../../../core";
import metadata from "./spec.json";
import recipes from "./adapters.json";
import { paramsSchema, defaultParams, type Params } from "./schema";
import { Preview } from "./Preview";

export const spec = metadata as EffectSpec;
export const adapters = recipes as Record<TargetToolId, AdapterRecipe>;
export { paramsSchema, defaultParams, Preview, type Params };
export const effectModule: EffectModule<Params> = {
  spec, adapters, paramsSchema, defaultParams, Preview,
};
export default effectModule;
