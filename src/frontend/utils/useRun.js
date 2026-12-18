import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@forge/bridge";

const POLL_INTERVAL_MS = 3000;

/**
 * useRun
 * The last run of this panel on this issue, as the backend stored it.
 * Reads it on mount, starts new runs and polls while one is running,
 * so the panel can be closed and reopened without losing the result.
 */
export const useRun = () => {
  const [run, setRun] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const mounted = useRef(false);
  const timer = useRef(null);
  const lastStatus = useRef(null);

  // Calls a resolver and stores the run it returns. While the run is going,
  // polls again, also after a failed read, so a passing error does not freeze the panel.
  const request = useCallback(async (name, payload) => {
    clearTimeout(timer.current);
    let response;
    try {
      response = await invoke(name, payload);
    } catch (err) {
      response = { error: `Unexpected error: ${err.message}` };
    }
    if (!mounted.current) return;

    if (response.error) {
      setError(response.error);
    } else {
      setError("");
      setRun(response.result);
      lastStatus.current = response.result?.status ?? null;
    }
    if (lastStatus.current === "running") {
      timer.current = setTimeout(() => request("getRun"), POLL_INTERVAL_MS);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    request("getRun").finally(() => {
      if (mounted.current) setIsLoading(false);
    });
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, [request]);

  const start = useCallback(
    async (modules) => {
      setIsStarting(true);
      await request("startRun", { modules });
      if (mounted.current) setIsStarting(false);
    },
    [request]
  );

  const isRunning = run?.status === "running";
  return { run, error, isLoading, isRunning, isBusy: isLoading || isStarting || isRunning, start };
};
