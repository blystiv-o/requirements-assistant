import React from "react";
import CollapsiblePanel from "../ui/CollapsiblePanel";

// ──────────────────────────────────────────────────────────────────────
// Domain constants for the requirements analysis feature
// ──────────────────────────────────────────────────────────────────────

// Module keys in display order
const ALL_MODULES = ["gaps", "inconsistencies", "questions", "assumptions"];

// Metadata per module — labels and icons used in the result panel
const MODULE_META = {
  gaps: {
    resultLabel: "Gaps",
    icon: "warning",
  },
  inconsistencies: {
    resultLabel: "Inconsistencies",
    icon: "warning",
  },
  questions: {
    resultLabel: "Questions",
    icon: "question-circle",
  },
  assumptions: {
    resultLabel: "Assumptions",
    icon: "information",
  },
};

// Maps impact level to Lozenge appearance (HIGH = red, MEDIUM = yellow, LOW = gray)
const IMPACT_APPEARANCE = {
  HIGH: "removed",
  MEDIUM: "moved",
  LOW: "default",
};

// ──────────────────────────────────────────────────────────────────────
// AnalysisResultPanel
// ──────────────────────────────────────────────────────────────────────
//
// Domain-specific wrapper around CollapsiblePanel.
// Transforms the raw analysis results (from the backend resolver) into
// the generic props that CollapsiblePanel expects.
//
// Props:
//   results  {object} — parsed JSON from the analyzeRequirements resolver
//     .summary       {string}
//     .gaps           {Array<{title, impact, reference}>}
//     .inconsistencies {Array<…>}
//     .questions      {Array<…>}
//     .assumptions    {Array<…>}
// ──────────────────────────────────────────────────────────────────────

const AnalysisResultPanel = ({ results }) => {
  // Build sections array from the modules present in results
  const sections = ALL_MODULES
    .filter((key) => results[key]) // skip modules not in the response
    .map((key) => {
      const meta = MODULE_META[key];
      const items = results[key].map((item) => ({
        title: item.title,
        badge: item.impact || null,
        badgeAppearance: IMPACT_APPEARANCE[item.impact] || "default",
        secondaryText: item.reference
          ? `ref: "${item.reference}"`
          : null,
      }));

      return {
        key,
        label: meta.resultLabel,
        icon: meta.icon,
        items,
        defaultExpanded: false,
      };
    });

  return (
    <CollapsiblePanel
      title="REQUIREMENTS ANALYSIS RESULT"
      summary={results.summary}
      sections={sections}
    />
  );
};

export default AnalysisResultPanel;
