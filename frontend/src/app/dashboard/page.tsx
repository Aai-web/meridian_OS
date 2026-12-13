import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { DashboardTwinView } from "@/components/DashboardTwinView";

export default function DashboardPage() {
  return (
    <WorkspaceShell pageLabel="OVERVIEW">
      <DashboardTwinView />
    </WorkspaceShell>
  );
}
