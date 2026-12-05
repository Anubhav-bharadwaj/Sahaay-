export type TraceFocus = "all" | "facts" | "inference" | "gaps";

export interface HighlightedSegment {
  text: string;
  category: "plain" | "facts" | "inference" | "gaps";
}

export interface ComparisonScenario {
  key: "flood" | "branch";
  label: string;
  segments: HighlightedSegment[];
  rawLocation: string;
  rawProblems: string[];
  urgencyLabel: string;
  reportedFacts: string[];
  inferredObservations: { text: string; confidence: string }[];
  missingInfo: string[];
  nextSteps: string[];
  verificationNote: string;
}

export const COMPARISON_SCENARIOS: ComparisonScenario[] = [
  {
    key: "flood",
    label: "Flood Near Main Market",
    segments: [
      {
        text: "There is severe flooding near our residential area. ",
        category: "facts",
      },
      { text: "Water has entered some houses. ", category: "facts" },
      {
        text: "A road towards the main market is blocked. ",
        category: "inference",
      },
      {
        text: "A resident says an elderly neighbour may need help. ",
        category: "facts",
      },
      {
        text: "We are near the main market, but the exact street is not known.",
        category: "gaps",
      },
    ],
    rawLocation: "Near the main market",
    rawProblems: [
      "Firsthand facts & uncertain hearsay mixed in one block",
      "Vague locality prevents accurate GPS pin placement",
      "Vulnerable elderly resident detail buried in prose",
    ],
    urgencyLabel: "AI Priority: High (suggested, non-official)",
    reportedFacts: [
      "Severe flooding near residential area; water entered some houses",
      "Road towards the main market reported blocked",
      "Resident reports an elderly neighbour may need help",
    ],
    inferredObservations: [
      {
        text: "Adjacent access routes near the market may also be obstructed",
        confidence: "Low confidence",
      },
    ],
    missingInfo: [
      "Exact street name, ward, or house landmark",
      "Confirmation of whether the elderly neighbour is safe or stranded",
    ],
    nextSteps: [
      "Confirm exact street/landmark before routing volunteers",
      "Check on elderly neighbour only if safe; dial 112 if trapped",
    ],
    verificationNote:
      "Not checked — vague locality stays unmapped until refined",
  },
  {
    key: "branch",
    label: "Fallen Branch on Road",
    segments: [
      {
        text: "A large branch has fallen across the road after heavy rain. ",
        category: "facts",
      },
      {
        text: "Vehicles are slowing down and one lane appears blocked. ",
        category: "inference",
      },
      { text: "This is near the community centre.", category: "gaps" },
    ],
    rawLocation: "Near the community centre",
    rawProblems: [
      "No mention of overhead power cables or injuries",
      "Casual landmark cannot be safely geocoded",
      "Unclear road clearance priority for responders",
    ],
    urgencyLabel: "AI Priority: Medium (suggested, non-official)",
    reportedFacts: [
      "Large tree branch fallen across the road after heavy rain",
      "Vehicles are slowing down near the blocked lane",
    ],
    inferredObservations: [
      {
        text: "Traffic bottleneck likely around the community centre approach",
        confidence: "Medium confidence",
      },
    ],
    missingInfo: [
      "Whether any power lines are entangled in the branch",
      "Whether anyone was injured or any vehicle damaged",
    ],
    nextSteps: [
      "Keep clear if downed electrical wires are suspected",
      "Confirm nearest cross-street and notify municipal road crew",
    ],
    verificationNote:
      "Not checked — prompts follow-up for cross-street coordinates",
  },
];
