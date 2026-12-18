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
import AnalysisResultPanel from "./AnalysisResultPanel";
import { extractTextFromADF } from "../utils/adf";

// ──────────────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────────────

// All available analysis module keys (order matters for display)
const ALL_MODULES = ["gaps", "inconsistencies", "questions", "assumptions"];

// Toggle labels for the Custom Analysis tab
const MODULE_TOGGLE_LABELS = {
  gaps: "Gaps",
  inconsistencies: "Logical Inconsistencies",
  questions: "Include Questions",
  assumptions: "Include Assumptions",
};

// ──────────────────────────────────────────────────────────────────────
// Styles (xcss must be called at module level, not inside components)
// ──────────────────────────────────────────────────────────────────────

// Top padding for tab panel content — adds spacing between tab bar and content
const tabContentStyles = xcss({
  paddingTop: "space.150",
});

// ──────────────────────────────────────────────────────────────────────
// RequirementsAnalyzer Component
// ──────────────────────────────────────────────────────────────────────
const RequirementsAnalyzer = () => {
  const context = useProductContext();

  // -- State --
  // UI status: "idle" | "loading" | "result" | "error"
  const [status, setStatus] = useState("idle");
  // Toggle state for each module in Custom Analysis tab
  const [modules, setModules] = useState({
    gaps: true,
    inconsistencies: true,
    questions: true,
    assumptions: true,
  });
  // Parsed JSON results from the backend resolver
  const [results, setResults] = useState(null);
  // Error message string
  const [errorMsg, setErrorMsg] = useState("");

  // -- Handlers --

  /**
   * handleAnalyze
   * Core analysis flow shared by both Quick and Custom tabs.
   * 1. Fetch the Jira issue description via requestJira (frontend, user context)
   * 2. Send description + selected modules to the backend resolver for OpenAI analysis
   *
   * @param {string[]} selectedModules - which modules to include in the analysis
   */
  const handleAnalyze = async (selectedModules) => {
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
      const result = await invoke("analyzeRequirements", {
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
      console.error("Analyze requirements error:", err);
      setErrorMsg(`Unexpected error: ${err.message}`);
      setStatus("error");
    }
  };

  // Quick Analysis — runs all four modules
  const handleQuickAnalyze = () => handleAnalyze(ALL_MODULES);

  // Custom Analysis — runs only the toggled-on modules
  const handleCustomAnalyze = () => {
    const selected = ALL_MODULES.filter((m) => modules[m]);
    handleAnalyze(selected);
  };

  // Toggle a module on/off in Custom Analysis.
  // The Forge Toggle onChange event has target.checked (boolean).
  const toggleModule = (key, event) => {
    const checked = event.target.checked;
    setModules((prev) => ({ ...prev, [key]: checked }));
  };

  // Check if at least one module is enabled (for Custom Analysis button)
  const hasSelectedModules = ALL_MODULES.some((m) => modules[m]);

  // ──────────────────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────────────────
  return (
    <Stack space="space.200">
      {/* ── Tabs: Quick vs Custom ── */}
      <Tabs id="analysis-tabs">
        <TabList>
          <Tab>Quick Analysis</Tab>
          <Tab>Custom Analysis</Tab>
        </TabList>

        {/* Tab 1: Quick Analysis — one button, runs all modules */}
        <TabPanel>
          <Box xcss={tabContentStyles}>
            <Stack space="space.150">
              <Text>
                AnalyzeRequirementsAnalyzer all requirements at once: gaps, inconsistencies,
                questions, and assumptions.
              </Text>
              <Inline>
                <Button
                  appearance="primary"
                  onClick={handleQuickAnalyze}
                  isDisabled={status === "loading"}
                  iconBefore="vid-play"
                >
                  Analyze Requirements
                </Button>
              </Inline>
            </Stack>
          </Box>
        </TabPanel>

        {/* Tab 2: Custom Analysis — toggle switches + button */}
        <TabPanel>
          <Box xcss={tabContentStyles}>
            <Stack space="space.150">
              <Heading as="h5">Analysis Modules</Heading>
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
                  onClick={handleCustomAnalyze}
                  isDisabled={status === "loading" || !hasSelectedModules}
                  iconBefore="vid-play"
                >
                  Analyze Requirements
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
        <SectionMessage appearance="warning" title="Analysis failed">
          <Text>{errorMsg}</Text>
        </SectionMessage>
      )}

      {/* ── Results ── */}
      {status === "result" && results && (
        <AnalysisResultPanel results={results} />
      )}
    </Stack>
  );
};

export default RequirementsAnalyzer;
