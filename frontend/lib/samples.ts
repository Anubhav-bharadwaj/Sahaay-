import type { SampleScenario } from "@/lib/types";

export const SAMPLE_SCENARIOS: readonly SampleScenario[] = [
  {
    key: "flood",
    label: "Sample 1: Flooding near main market",
    text: "There is severe flooding near our residential area. Water has entered some houses. A road towards the main market is blocked. A resident says an elderly neighbour may need help. We are near the main market, but the exact street is not known.",
    locationText: "Near the main market",
  },
  {
    key: "branch",
    label: "Sample 2: Fallen branch on road",
    text: "A large branch has fallen across the road after heavy rain. Vehicles are slowing down and one lane appears blocked. This is near the community centre.",
    locationText: "Near the community centre",
  },
];

export function findSampleScenario(key?: string): SampleScenario | undefined {
  if (!key) {
    return undefined;
  }
  return SAMPLE_SCENARIOS.find((scenario) => scenario.key === key);
}
