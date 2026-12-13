import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { ResumeAnalyzerView } from "@/components/ResumeAnalyzerView";

export default function ResumePage() {
  return (
    <WorkspaceShell pageLabel="RESUME ATS">
      <ResumeAnalyzerView />
    </WorkspaceShell>
  );
}
