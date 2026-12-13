import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { SettingsEngineView } from "@/components/SettingsEngineView";

export default function SettingsPage() {
  return (
    <WorkspaceShell pageLabel="SETTINGS">
      <SettingsEngineView />
    </WorkspaceShell>
  );
}
