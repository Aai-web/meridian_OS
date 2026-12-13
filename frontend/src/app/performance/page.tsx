import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { PerformanceEngineView } from "@/components/PerformanceEngineView";

export default function PerformancePage() {
  return (
    <WorkspaceShell pageLabel="PERFORMANCE">
      <PerformanceEngineView />
    </WorkspaceShell>
  );
}
