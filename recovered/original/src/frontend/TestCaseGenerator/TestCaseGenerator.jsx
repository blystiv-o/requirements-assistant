import React, { useState } from "react";
import {
  Box,
  Button,
  Heading,
  Inline,
  SectionMessage,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Toggle,
  xcss,
  useProductContext,
} from "@forge/react";
// requestJira calls the Jira REST API; invoke calls backend resolvers
import { requestJira, invoke } from "@forge/bridge";
import TestCaseResultPanel from "./TestCaseResultPanel";
import { extractTextFromADF } from "../utils/adf";

// ──────────────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────────────

// All available test case module keys (order matters for display)
const ALL_MODULES = [
  "functional",
  "nonFunctional",
  "blackBox",
  "negative",
  "edgeCase",
  "ui",
];

// Toggle labels for the Custom Test Cases tab
const MODULE_TOGGLE_LABELS = {
  functional: "Functional Test Cases",
  nonFunctional: "Non-Functional Test Cases",
  blackBox: "Black-Box Test Design Techniques",
  negative: "Negative Test Cases",
  edgeCase: "Edge Case Test Cases",
  ui: "UI Test Cases",
};

// ──────────────────────────────────────────────────────────────────────
// Styles (xcss must be called at module level, not inside components)
// ──────────────────────────────────────────────────────────────────────

// Top padding for tab panel content — adds spacing between tab bar and content
const tabContentStyles = xcss({
  paddingTop: "space.150",
});

// ──────────────────────────────────────────────────────────────────────
// TestCaseGenerator Component
// ──────────────────────────────────────────────────────────────────────
const TestCaseGenerator = () => {
  const context = useProductContext();

  // -- State --
  // UI status: "idle" | "loading" | "result" | "error"
  const [status, setStatus] = useState("idle");
  // Toggle state for each module in Custom Test Cases tab
  const [modules, setModules] = useState({
    functional: true,
    nonFunctional: false,
    blackBox: false,
    negative: true,
    edgeCase: false,
    ui: false,
  });
  // Parsed JSON results from the backend resolver
  const [results, setResults] = useState(null);
  // Error message string
  const [errorMsg, setErrorMsg] = useState("");

  // -- Handlers --

  /**
   * handleGenerate
   * Core test case generation flow shared by both Quick and Custom tabs.
   * 1. Fetch the Jira issue description via requestJira (frontend, user context)
   * 2. Send description + selected modules to the backend resolver for OpenAI generation
   *
   * @param {string[]} selectedModules - which modules to include in the generation
   */
  const handleGenerate = async (selectedModules) => {
    setStatus("loading");
    setResults(null);
    setErrorMsg("");

    try {
      // Step 1 — Fetch the issue description from Jira REST API
      const issueId = context?.extension.issue.id;
      const res = await requestJira(
        `/rest/api/3/issue/${issueId}?fields=description`
      );
      const data = await res.json();

      const descriptionAdf = data.fields?.description;
      if (!descriptionAdf) {
        setErrorMsg("This issue has no description.");
        setStatus("error");
        return;
      }

      const descriptionText = extractTextFromADF(descriptionAdf);
      if (!descriptionText.trim()) {
        setErrorMsg("Issue description is empty.");
        setStatus("error");
        return;
      }

      // Step 2 — Call the backend resolver with description + modules
      const result = await invoke("generateTestCases", {
        description: descriptionText,
        modules: selectedModules,
      });

      if (result.error) {
        setErrorMsg(result.error);
        setStatus("error");
      } else {
        setResults(result.result);
        setStatus("result");
      }
    } catch (err) {
      console.error("Generate test cases error:", err);
      setErrorMsg(`Unexpected error: ${err.message}`);
      setStatus("error");
    }
  };

  // Quick Test Cases — runs default modules only (functional + negative)
  const handleQuickGenerate = () =>
    handleGenerate(["functional", "negative"]);

  // Custom Test Cases — runs only the toggled-on modules
  const handleCustomGenerate = () => {
    const selected = ALL_MODULES.filter((m) => modules[m]);
    handleGenerate(selected);
  };

  // Toggle a module on/off in Custom Test Cases.
  // The Forge Toggle onChange event has target.checked (boolean).
  const toggleModule = (key, event) => {
    const checked = event.target.checked;
    setModules((prev) => ({ ...prev, [key]: checked }));
  };

  // Check if at least one module is enabled (for Custom Test Cases button)
  const hasSelectedModules = ALL_MODULES.some((m) => modules[m]);

  // ──────────────────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────────────────
  return (
    <Stack space="space.200">
      {/* ── Tabs: Quick vs Custom ── */}
      <Tabs id="testcase-tabs">
        <TabList>
          <Tab>Quick Test Cases</Tab>
          <Tab>Custom Test Cases</Tab>
        </TabList>

        {/* Tab 1: Quick Test Cases — one button, generates functional + negative */}
        <TabPanel>
          <Box xcss={tabContentStyles}>
            <Stack space="space.150">
              <Inline>
                <Button
                  appearance="primary"
                  onClick={handleQuickGenerate}
                  isDisabled={status === "loading"}
                  iconBefore="vid-play"
                >
                  Generate Test Cases
                </Button>
              </Inline>
            </Stack>
          </Box>
        </TabPanel>

        {/* Tab 2: Custom Test Cases — toggle switches + button */}
        <TabPanel>
          <Box xcss={tabContentStyles}>
            <Stack space="space.150">
              <Heading as="h5">Test Case Modules</Heading>
              {ALL_MODULES.map((key) => (
                <Inline key={key} alignBlock="center" spread="space-between">
                  <Text>{MODULE_TOGGLE_LABELS[key]}</Text>
                  <Toggle
                    id={`toggle-${key}`}
                    isChecked={modules[key]}
                    onChange={(e) => toggleModule(key, e)}
                    label={MODULE_TOGGLE_LABELS[key]}
                  />
                </Inline>
              ))}
              <Inline>
                <Button
                  appearance="default"
                  onClick={handleCustomGenerate}
                  isDisabled={status === "loading" || !hasSelectedModules}
                  iconBefore="vid-play"
                >
                  Generate Test Cases
                </Button>
              </Inline>
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>

      {/* ── Loading state ── */}
      {status === "loading" && <Spinner size="medium" />}

      {/* ── Error state ── */}
      {status === "error" && (
        <SectionMessage appearance="warning" title="Generation failed">
          <Text>{errorMsg}</Text>
        </SectionMessage>
      )}

      {/* ── Results ── */}
      {status === "result" && results && (
        <TestCaseResultPanel results={results} />
      )}
    </Stack>
  );
};

export default TestCaseGenerator;
