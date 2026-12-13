import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { InterviewCockpitView } from "@/components/InterviewCockpitView";

export default function InterviewPage() {
  return (
    <WorkspaceShell pageLabel="INTERVIEW">
      <InterviewCockpitView />
    </WorkspaceShell>
  );
}
