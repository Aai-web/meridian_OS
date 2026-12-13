import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { AdmissionsCopilotView } from "@/components/AdmissionsCopilotView";

export default function AdmissionsPage() {
  return (
    <WorkspaceShell pageLabel="ADMISSIONS">
      <AdmissionsCopilotView />
    </WorkspaceShell>
  );
}
