import React, { useState } from "react";
import {
  Box,
  Button,
  Heading,
  Inline,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Toggle,
  xcss,
} from "@forge/react";
import AnalysisResultPanel from "./AnalysisResultPanel";
import RunView from "../ui/RunView";
import { useRun } from "../utils/useRun";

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
  // -- State --
  // Toggle state for each module in Custom Analysis tab
  const [modules, setModules] = useState({
    gaps: true,
    inconsistencies: true,
    questions: true,
    assumptions: true,
  });
  // The last analysis of this issue, stored by the backend (shared by all users)
  const { run, error, isLoading, isRunning, isBusy, start } = useRun();

  // -- Handlers --
  // The backend reads the issue description itself and runs the analysis in the background.

  // Quick Analysis — runs all four modules
  const handleQuickAnalyze = () => start(ALL_MODULES);

  // Custom Analysis — runs only the toggled-on modules
  const handleCustomAnalyze = () => start(ALL_MODULES.filter((m) => modules[m]));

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
                Analyze all requirements at once: gaps, inconsistencies,
                questions, and assumptions.
              </Text>
              <Inline>
                <Button
                  appearance="primary"
                  onClick={handleQuickAnalyze}
                  isDisabled={isBusy}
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
                  isDisabled={isBusy || !hasSelectedModules}
                  iconBefore="vid-play"
                >
                  Analyze Requirements
                </Button>
              </Inline>
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>

      {/* ── Last run: loading, running, failed or results ── */}
      <RunView
        run={run}
        error={error}
        isLoading={isLoading}
        isRunning={isRunning}
        failedTitle="Analysis failed"
        runningText="Analyzing requirements. You can close this panel: the result will be saved."
        renderResult={(result) => <AnalysisResultPanel results={result} />}
      />
    </Stack>
  );
};

export default RequirementsAnalyzer;
