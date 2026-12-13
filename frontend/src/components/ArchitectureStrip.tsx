import React from "react";
import { Cpu, Database, GitBranch, Layers } from "lucide-react";

const PIPELINE_STAGES = [
  {
    step: "01",
    title: "Telemetry Ingestion",
    spec: "LMS + Git + Resume PDF",
    detail: "Normalizes semester coursework, attendance streaks, commit velocity, and parsed resume sections.",
    icon: <Database className="h-4 w-4 text-emerald" />,
  },
  {
    step: "02",
    title: "Stacking Ensemble",
    spec: "R² 0.986 · MAE 0.042",
    detail: "XGBoost, LightGBM, and CatBoost base models blended via Ridge meta-learner with TreeSHAP attribution.",
    icon: <Cpu className="h-4 w-4 text-emerald" />,
  },
  {
    step: "03",
    title: "Skill Graph & ATS NLP",
    spec: "DAG + Rubric Scoring",
    detail: "Maps role descriptions against verified prerequisite nodes and flags missing production keywords.",
    icon: <GitBranch className="h-4 w-4 text-emerald" />,
  },
  {
    step: "04",
    title: "Digital Twin Workspace",
    spec: "FastAPI + Next.js App",
    detail: "Sub-10ms unified Readiness Index exposed across 7 modules and keyboard-first Cmd+K navigation.",
    icon: <Layers className="h-4 w-4 text-emerald" />,
  },
];

export function ArchitectureStrip() {
  return (
    <section className="border-t border-b border-hairline bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
              System Architecture
            </div>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-ink">
              Deterministic telemetry pipeline from raw signal to readiness decision
            </h2>
          </div>
          <span className="font-mono text-xs text-muted">
            MONOREPO · /frontend (Next.js) + /backend (FastAPI)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-panel border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STAGES.map((stage) => (
            <div key={stage.step} className="bg-surface p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-muted">
                    LAYER {stage.step}
                  </span>
                  {stage.icon}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-ink">{stage.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{stage.detail}</p>
              </div>
              <div className="mt-4 border-t border-hairline pt-2.5 font-mono text-[11px] font-medium text-emerald">
                {stage.spec}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
