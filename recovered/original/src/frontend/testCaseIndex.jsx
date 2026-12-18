import React from "react";
import ForgeReconciler from "@forge/react";
import TestCaseGenerator from "./TestCaseGenerator/TestCaseGenerator";

// ──────────────────────────────────────────────────────────────────────
// Main App Component — entry point for the Test Case Generator panel
// ──────────────────────────────────────────────────────────────────────
const App = () => {
  return <TestCaseGenerator />;
};

// ──────────────────────────────────────────────────────────────────────
// Mount the app
// ──────────────────────────────────────────────────────────────────────
ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
