import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { RoadmapTimelineView } from "@/components/RoadmapTimelineView";

export default function RoadmapPage() {
  return (
    <WorkspaceShell pageLabel="ROADMAP">
      <RoadmapTimelineView />
    </WorkspaceShell>
  );
}
