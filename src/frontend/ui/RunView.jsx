import React from "react";
import { Inline, SectionMessage, Spinner, Stack, Text } from "@forge/react";

const formatTime = (iso) => (iso ? new Date(iso).toLocaleString() : "");

/**
 * RunView
 * Shows the panel's last run from useRun: loading, running, failed or done.
 * The panel renders the result itself through renderResult.
 */
const RunView = ({ run, error, isLoading, isRunning, failedTitle, runningText, renderResult }) => (
  <Stack space="space.150">
    {(isLoading || isRunning) && (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="medium" />
        {isRunning && <Text>{runningText}</Text>}
      </Inline>
    )}

    {error && (
      <SectionMessage appearance="warning" title={failedTitle}>
        <Text>{error}</Text>
      </SectionMessage>
    )}

    {run?.status === "failed" && (
      <SectionMessage appearance="warning" title={failedTitle}>
        <Text>{run.error}</Text>
      </SectionMessage>
    )}

    {run?.status === "done" && (
      <Stack space="space.100">
        <Inline space="space.050" alignBlock="center">
          <Text>Last run on {formatTime(run.finishedAt)}</Text>
        </Inline>
        {run.issueChanged && (
          <SectionMessage appearance="information" title="The title or description has changed since this run">
            <Text>Run it again to get results for the current description.</Text>
          </SectionMessage>
        )}
        {renderResult(run.result)}
      </Stack>
    )}
  </Stack>
);

export default RunView;
