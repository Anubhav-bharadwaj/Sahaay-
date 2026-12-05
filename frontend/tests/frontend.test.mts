import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { formatIncidentBriefMarkdown } from "../lib/api.ts";
import { SAMPLE_SCENARIOS, findSampleScenario } from "../lib/samples.ts";
import type { IncidentDetailResponse } from "../lib/types.ts";

const __filename = fileURLToPath(import.meta.url);
const FRONTEND_ROOT = path.resolve(path.dirname(__filename), "..");

test("sample scenarios provide flood and branch demo presets", () => {
  assert.equal(SAMPLE_SCENARIOS.length, 2);
  const flood = findSampleScenario("flood");
  const branch = findSampleScenario("branch");
  assert.ok(flood && flood.text.includes("elderly neighbour"));
  assert.ok(branch && branch.text.includes("community centre"));
  assert.equal(findSampleScenario("unknown-key"), undefined);
  assert.equal(findSampleScenario(undefined), undefined);
});

test("formatIncidentBriefMarkdown separates reported facts, inferences, and safety notice", () => {
  const sampleIncident: IncidentDetailResponse = {
    id: "12345678-abcd-ef00-1111-222233334444",
    created_at: "2026-12-05T10:00:00Z",
    updated_at: "2026-12-05T10:00:00Z",
    raw_text: "Water has entered some houses near the main market.",
    location_text: "Near the main market",
    status: "new",
    analysis: {
      incident_type: "flood",
      summary: "Flooding reported near main market.",
      reported_facts: [
        { fact: "Water entered some houses.", source: "user_report" },
      ],
      inferred_observations: [
        { observation: "Road lanes may be slow.", confidence: "low" },
      ],
      location: {
        reported_text: "Near the main market",
        confirmed: false,
        latitude: null,
        longitude: null,
      },
      people_affected: {
        count: null,
        vulnerable_groups_reported: ["elderly neighbour"],
      },
      urgency: {
        suggestion: "high",
        rationale: "Water inside homes.",
        is_official_classification: false,
      },
      missing_information: ["Exact street address?"],
      recommended_next_steps: [
        { step: "Confirm street address safely.", requires_human_action: true },
      ],
      verification_status: "not_checked",
      safety_notice:
        "SAHAAY AI is an informational prototype; dial 112 in India for emergencies.",
    },
    evidence: [],
    verification_sources: [],
    action_items: [],
    revisions: [],
  };

  const md = formatIncidentBriefMarkdown(sampleIncident);
  assert.ok(
    md.includes("# SAHAAY AI Incident Handoff Brief (INC-12345678)")
  );
  assert.ok(md.includes("AI Priority Suggestion (not official)"));
  assert.ok(md.includes("## Reported Facts (User Input)"));
  assert.ok(md.includes("## AI Interpretations (Inferred, Not Verified)"));
  assert.ok(md.includes("- [low] Road lanes may be slow."));
  assert.ok(md.includes("(Unconfirmed)"));
  assert.ok(md.includes(`> ${sampleIncident.analysis.safety_notice}`));
});

test("frontend source files contain zero backend secret keys or unsafe DOM sinks", () => {
  const dirs = ["app", "components", "lib"];
  const forbidden = [
    "GEMINI_API_KEY",
    "WEATHER_API_KEY",
    "AIza",
    "dangerouslySetInnerHTML",
  ];

  function collectFiles(dirPath: string): string[] {
    const entries = readdirSync(dirPath, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        files.push(...collectFiles(fullPath));
      } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
        files.push(fullPath);
      }
    }
    return files;
  }

  for (const rel of dirs) {
    const files = collectFiles(path.join(FRONTEND_ROOT, rel));
    for (const filePath of files) {
      const contents = readFileSync(filePath, "utf8");
      for (const token of forbidden) {
        assert.equal(
          contents.includes(token),
          false,
          `Forbidden token "${token}" detected in ${filePath}`
        );
      }
    }
  }
});
