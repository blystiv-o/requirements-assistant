import React from "react";
import { Badge, Button, Inline } from "@forge/react";
import CollapsiblePanel from "../ui/CollapsiblePanel";

// ──────────────────────────────────────────────────────────────────────
// Domain constants for the test case generation feature
// ──────────────────────────────────────────────────────────────────────

// Module keys in display order
const ALL_MODULES = [
  "functional",
  "nonFunctional",
  "blackBox",
  "negative",
  "edgeCase",
  "ui",
];

// Metadata per module — labels used in the result panel
const MODULE_META = {
  functional: { resultLabel: "Functional Test Cases" },
  nonFunctional: { resultLabel: "Non-Functional Test Cases" },
  blackBox: { resultLabel: "Black-Box Test Design Techniques" },
  negative: { resultLabel: "Negative Test Cases" },
  edgeCase: { resultLabel: "Edge Case Test Cases" },
  ui: { resultLabel: "UI Test Cases" },
};

// Maps priority level to Lozenge appearance (HIGH = red, MEDIUM = yellow, LOW = gray)
const PRIORITY_APPEARANCE = {
  HIGH: "removed",
  MEDIUM: "moved",
  LOW: "default",
};

// ──────────────────────────────────────────────────────────────────────
// TestCaseResultPanel
// ──────────────────────────────────────────────────────────────────────
//
// Domain-specific wrapper around CollapsiblePanel.
// Transforms the raw test case results (from the generateTestCases resolver)
// into the generic props that CollapsiblePanel expects, using the "testCase"
// item type for detailed step-by-step rendering.
//
// Props:
//   results  {object} — parsed JSON from the generateTestCases resolver
//     .summary      {string}
//     .functional   {Array<{title, priority, description, preconditions, steps, reference}>}
//     .negative     {Array<…>}
// ──────────────────────────────────────────────────────────────────────

const TestCaseResultPanel = ({ results }) => {
  // Count total test cases across all categories
  const totalCount = ALL_MODULES
    .filter((key) => results[key])
    .reduce((sum, key) => sum + results[key].length, 0);

  // Build sections array from the modules present in results
  const sections = ALL_MODULES
    .filter((key) => results[key])
    .map((key) => {
      const meta = MODULE_META[key];
      const items = results[key].map((tc) => ({
        type: "testCase",
        title: tc.title,
        badge: tc.priority || null,
        badgeAppearance: PRIORITY_APPEARANCE[tc.priority] || "default",
        description: tc.description || null,
        preconditions: tc.preconditions || null,
        steps: (tc.steps || []).map((s) => ({
          description: s.description,
          testData: s.testData || "N/A",
          expectedResult: s.expectedResult || "N/A",
        })),
        reference: tc.reference || null,
      }));

      return {
        key,
        label: meta.resultLabel,
        icon: null,
        items,
        defaultExpanded: false,
      };
    });

  // Header right side: total count badge + disabled Export button
  const headerRight = (
    <Inline alignBlock="center" space="space.100">
      <Badge appearance="primary">{totalCount} test cases</Badge>
      <Button appearance="subtle" isDisabled>
        Export
      </Button>
    </Inline>
  );

  return (
    <CollapsiblePanel
      title="GENERATED TEST CASES"
      headerRight={headerRight}
      summary={results.summary}
      sections={sections}
    />
  );
};

export default TestCaseResultPanel;
