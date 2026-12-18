import React, { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Heading,
  Icon,
  Inline,
  Lozenge,
  Stack,
  Strong,
  Text,
  xcss,
} from "@forge/react";

// ──────────────────────────────────────────────────────────────────────
// Styles
// ──────────────────────────────────────────────────────────────────────

// Border wrapper for each section (title, summary, item groups)
const sectionBoxStyles = xcss({
  borderWidth: "border.width",
  borderStyle: "solid",
  borderColor: "color.border",
  padding: "space.150",
});

// Each item card — bordered box
const itemCardStyles = xcss({
  borderWidth: "border.width",
  borderStyle: "solid",
  borderColor: "color.border",
  padding: "space.150",
});

// Gray background for the secondary text block under each item
const secondaryTextStyles = xcss({
  backgroundColor: "color.background.neutral",
  padding: "space.100",
  marginTop: "space.100",
});

// Slight bottom padding for the summary body
const summaryBodyStyles = xcss({
  paddingBottom: "space.100",
});

// ── Test-case specific styles ──

// Container for each numbered step
const stepBoxStyles = xcss({
  borderWidth: "border.width",
  borderStyle: "solid",
  borderColor: "color.border",
  padding: "space.150",
});

// Gray background block for test-data / expected-result values
const stepFieldStyles = xcss({
  backgroundColor: "color.background.neutral",
  padding: "space.100",
});

// Reference line at the bottom of a test-case card
const referenceStyles = xcss({
  backgroundColor: "color.background.neutral",
  padding: "space.100",
});

// ──────────────────────────────────────────────────────────────────────
// ItemHeader — shared across both item types
// ──────────────────────────────────────────────────────────────────────
//
// Renders: [icon] Title text ………… [BADGE]
// Icon is optional — only rendered when `icon` prop is provided.

const ItemHeader = ({ icon, iconLabel, title, badge, badgeAppearance }) => (
  <Inline alignBlock="center" spread="space-between">
    <Inline alignBlock="center" space="space.050">
      {icon && <Icon glyph={icon} label={iconLabel || ""} size="small" />}
      <Text>{title}</Text>
    </Inline>
    {badge && (
      <Lozenge appearance={badgeAppearance || "default"} isBold>
        {badge}
      </Lozenge>
    )}
  </Inline>
);

// ──────────────────────────────────────────────────────────────────────
// SimpleItemBody — secondary text in a gray box
// ──────────────────────────────────────────────────────────────────────

const SimpleItemBody = ({ secondaryText }) => {
  if (!secondaryText) return null;
  return (
    <Box xcss={secondaryTextStyles}>
      <Text>{secondaryText}</Text>
    </Box>
  );
};

// ──────────────────────────────────────────────────────────────────────
// TestCaseItemBody — hardcoded layout for test-case items
// ──────────────────────────────────────────────────────────────────────
//
// Renders (all fields optional except steps):
//   - description text
//   - PRECONDITIONS label + text
//   - STEPS — numbered list, each step has:
//       description, testData label+value, expectedResult label+value
//   - reference line

const TestCaseItemBody = ({ description, preconditions, steps, reference }) => (
  <Stack space="space.100">
    {/* Description */}
    {description && <Text>{description}</Text>}

    {/* Preconditions */}
    {preconditions && (
      <Stack space="space.050">
        <Strong>PRECONDITIONS</Strong>
        <Text>{preconditions}</Text>
      </Stack>
    )}

    {/* Steps */}
    {steps && steps.length > 0 && (
      <Stack space="space.050">
        <Strong>STEPS</Strong>
        <Stack space="space.100">
          {steps.map((step, i) => (
            <Box key={i} xcss={stepBoxStyles}>
              <Stack space="space.100">
                {/* Step number + description */}
                <Text>
                  {i + 1}. {step.description}
                </Text>

                {/* Test data — full width */}
                <Stack space="space.050">
                  <Text>
                    <Strong>TEST DATA</Strong>
                  </Text>
                  <Box xcss={stepFieldStyles}>
                    <Text>{step.testData || "N/A"}</Text>
                  </Box>
                </Stack>

                {/* Expected result — full width */}
                <Stack space="space.050">
                  <Text>
                    <Strong>EXPECTED RESULT</Strong>
                  </Text>
                  <Box xcss={stepFieldStyles}>
                    <Text>{step.expectedResult || "N/A"}</Text>
                  </Box>
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>
      </Stack>
    )}

    {/* Reference */}
    {reference && (
      <Box xcss={referenceStyles}>
        <Text>ref: "{reference}"</Text>
      </Box>
    )}
  </Stack>
);

// ──────────────────────────────────────────────────────────────────────
// CollapsiblePanel
// ──────────────────────────────────────────────────────────────────────
//
// Generic, reusable panel that renders:
//   1. A title bar (with optional right-side content via headerRight)
//   2. An optional collapsible summary section
//   3. N collapsible sections, each containing a list of item cards
//
// Props:
//   title       {string}           — panel heading text
//   headerRight {React node|null}  — optional content on the right side of title bar
//   summary     {string|null}      — optional summary text (collapsible)
//   sections    {Section[]}        — array of section descriptors
//
// Section shape:
//   {
//     key:            string,       — unique key for this section
//     label:          string,       — display label ("Gaps", "Questions", …)
//     icon:           string|null,  — optional glyph name for items in this section
//     items:          Item[],       — list of items to render
//     defaultExpanded: boolean,     — whether section starts expanded (default false)
//   }
//
// Item shape (simple — default):
//   {
//     type:           "simple",     — (or omitted, defaults to "simple")
//     title:          string,
//     badge:          string|null,
//     badgeAppearance:string|null,
//     secondaryText:  string|null,
//   }
//
// Item shape (testCase):
//   {
//     type:           "testCase",
//     title:          string,
//     badge:          string|null,
//     badgeAppearance:string|null,
//     description:    string|null,  — text below the title
//     preconditions:  string|null,
//     steps:          { description, testData, expectedResult }[],
//     reference:      string|null,
//   }
// ──────────────────────────────────────────────────────────────────────

const CollapsiblePanel = ({ title, headerRight, summary, sections }) => {
  // Build initial expanded state from section defaults
  const buildInitial = () => {
    const state = { summary: true };
    (sections || []).forEach((s) => {
      state[s.key] = s.defaultExpanded || false;
    });
    return state;
  };

  const [expanded, setExpanded] = useState(buildInitial);

  const toggle = (key) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <Stack space="space.000">
      {/* ── Title bar ── */}
      <Box xcss={sectionBoxStyles}>
        <Inline alignBlock="center" spread="space-between">
          <Heading as="h5">{title}</Heading>
          {headerRight}
        </Inline>
      </Box>

      {/* ── Summary section (optional) ── */}
      {summary != null && (
        <Box xcss={sectionBoxStyles}>
          <Stack space="space.100">
            <Button appearance="subtle" onClick={() => toggle("summary")}>
              <Inline alignBlock="center" spread="space-between">
                <Inline alignBlock="center" space="space.100">
                  <Icon glyph="information" label="Summary" size="small" />
                  <Strong>Summary</Strong>
                </Inline>
                <Icon
                  glyph={
                    expanded.summary ? "chevron-up" : "chevron-down"
                  }
                  label="toggle"
                  size="small"
                />
              </Inline>
            </Button>

            {expanded.summary && (
              <Box xcss={summaryBodyStyles}>
                <Text>{summary}</Text>
              </Box>
            )}
          </Stack>
        </Box>
      )}

      {/* ── Collapsible sections ── */}
      {(sections || []).map((section) => {
        const isExpanded = expanded[section.key];
        const count = section.items.length;

        return (
          <Box key={section.key} xcss={sectionBoxStyles}>
            <Stack space="space.100">
              {/* Section header */}
              <Button
                appearance="subtle"
                onClick={() => toggle(section.key)}
              >
                <Inline alignBlock="center" spread="space-between">
                  <Inline alignBlock="center" space="space.050">
                    <Icon
                      glyph={isExpanded ? "chevron-down" : "chevron-right"}
                      label="toggle"
                      size="small"
                    />
                    <Strong>
                      {section.label} ({count})
                    </Strong>
                  </Inline>
                  <Inline alignBlock="center" space="space.050">
                    <Badge appearance={count > 0 ? "primary" : "default"}>
                      {count}
                    </Badge>
                    <Icon
                      glyph={isExpanded ? "chevron-up" : "chevron-down"}
                      label="toggle"
                      size="small"
                    />
                  </Inline>
                </Inline>
              </Button>

              {/* Section body — item cards */}
              {isExpanded && count === 0 && (
                <Text>No {section.label.toLowerCase()} found.</Text>
              )}
              {isExpanded &&
                section.items.map((item, idx) => (
                  <Box key={`${section.key}-${idx}`} xcss={itemCardStyles}>
                    <Stack space="space.100">
                      {/* Shared header: optional icon + title + badge */}
                      <ItemHeader
                        icon={section.icon}
                        iconLabel={section.label}
                        title={item.title}
                        badge={item.badge}
                        badgeAppearance={item.badgeAppearance}
                      />

                      {/* Body — pick renderer based on item type */}
                      {item.type === "testCase" ? (
                        <TestCaseItemBody
                          description={item.description}
                          preconditions={item.preconditions}
                          steps={item.steps}
                          reference={item.reference}
                        />
                      ) : (
                        <SimpleItemBody secondaryText={item.secondaryText} />
                      )}
                    </Stack>
                  </Box>
                ))}
            </Stack>
          </Box>
        );
      })}
    </Stack>
  );
};

export default CollapsiblePanel;
