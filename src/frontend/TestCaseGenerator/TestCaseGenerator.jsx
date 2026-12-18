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
import TestCaseResultPanel from "./TestCaseResultPanel";
import RunView from "../ui/RunView";
import { useRun } from "../utils/useRun";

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
  // -- State --
  // Toggle state for each module in Custom Test Cases tab
  const [modules, setModules] = useState({
    functional: true,
    nonFunctional: false,
    blackBox: false,
    negative: true,
    edgeCase: false,
    ui: false,
  });
  // The last generation for this issue, stored by the backend (shared by all users)
  const { run, error, isLoading, isRunning, isBusy, start } = useRun();

  // -- Handlers --
  // The backend reads the issue description itself and generates in the background.

  // Quick Test Cases — runs default modules only (functional + negative)
  const handleQuickGenerate = () => start(["functional", "negative"]);

  // Custom Test Cases — runs only the toggled-on modules
  const handleCustomGenerate = () => start(ALL_MODULES.filter((m) => modules[m]));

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
                  isDisabled={isBusy}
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
                  isDisabled={isBusy || !hasSelectedModules}
                  iconBefore="vid-play"
                >
                  Generate Test Cases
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
        failedTitle="Generation failed"
        runningText="Generating test cases. You can close this panel: the result will be saved."
        renderResult={(result) => <TestCaseResultPanel results={result} />}
      />
    </Stack>
  );
};

export default TestCaseGenerator;
