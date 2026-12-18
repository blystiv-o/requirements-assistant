import React from "react";
import ForgeReconciler from "@forge/react";
import RequirementsAnalyzer from "./RequirementsAnalyzer/RequirementsAnalyzer";

// ──────────────────────────────────────────────────────────────────────
// Main App Component
// ──────────────────────────────────────────────────────────────────────
const App = () => {
  return <RequirementsAnalyzer />;
};

// ──────────────────────────────────────────────────────────────────────
// Mount the app
// ──────────────────────────────────────────────────────────────────────
ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
