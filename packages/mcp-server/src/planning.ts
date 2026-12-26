import { PlanInputSchema, planStoryboardFromScript } from "@milkfish/planner";

// Shared by Streamable HTTP and stdio.
export const planningExtension = {
  name: "plan_storyboard_from_script",
  inputSchema: PlanInputSchema.shape,
  run: planStoryboardFromScript,
} as const;
