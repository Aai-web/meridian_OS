import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { StudentsCohortView } from "@/components/StudentsCohortView";

export default function StudentsPage() {
  return (
    <WorkspaceShell pageLabel="STUDENTS">
      <StudentsCohortView />
    </WorkspaceShell>
  );
}
