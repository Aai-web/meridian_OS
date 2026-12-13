import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Terminal } from "lucide-react";
import { TelemetryTopbar } from "@/components/TelemetryTopbar";
import { LandingSimulatorCard } from "@/components/LandingSimulatorCard";
import { BentoGrid } from "@/components/BentoGrid";
import { ArchitectureStrip } from "@/components/ArchitectureStrip";

export default function LandingPage() {
  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Live Telemetry Topbar */}
      <TelemetryTopbar showStudentSelector={false} pageLabel="MERIDIAN OS" />

      <main id="main-content">
      {/* Split Hero Section */}
      <section aria-label="Platform Overview" className="swiss-grid border-b border-hairline">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 lg:grid-cols-12 lg:px-8 lg:py-20">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-pill border border-hairline bg-surface px-3 py-1">
              <span className="h-2 w-2 rounded-full bg-emerald" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink">
                Education & Career Intelligence · v0.1
              </span>
            </div>

            <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl leading-[1.08]">
              Measurable academic forecasting and career readiness telemetry.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted">
              Meridian OS unifies GPA regression, ATS structural auditing, prerequisite skill graphs,
              and interview rubric scoring into a single auditable Student Digital Twin.
            </p>

            {/* Concrete Specification List */}
            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
              {[
                "4-Model Stacking (XGB·LGBM·CB·MLP)",
                "Conformal 95% Bounds & SHAP Drivers",
                "Hybrid ATS + Cosine Career Vectors",
                "OpenAPI Telemetry & Custom Rules",
              ].map((spec) => (
                <div key={spec} className="flex items-center gap-2 text-xs font-medium text-ink">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald" />
                  <span>{spec}</span>
                </div>
              ))}
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-pill bg-emerald px-4 py-2.5 text-sm font-medium text-surface transition-colors hover:bg-emerald-800"
              >
                Enter Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/performance"
                className="inline-flex items-center gap-2 rounded-pill border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink/40"
              >
                <Terminal className="h-4 w-4 text-muted" />
                Inspect ML Engine
              </Link>
            </div>

            {/* Key Benchmark Strip */}
            <div className="grid grid-cols-3 gap-4 border-t border-hairline pt-6">
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-ink">0.993</div>
                <div className="mt-0.5 text-[11px] text-muted">Ensemble Validation R²</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-ink">7</div>
                <div className="mt-0.5 text-[11px] text-muted">Synchronized Modules</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-ink">&lt;8ms</div>
                <div className="mt-0.5 text-[11px] text-muted">Twin Inference Latency</div>
              </div>
            </div>
          </div>

          {/* Right Live Interactive Mini-Simulator Card */}
          <div className="lg:col-span-6">
            <LandingSimulatorCard />
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Grid */}
      <BentoGrid />

      {/* Architectural Overview Strip */}
      <ArchitectureStrip />
      </main>

      {/* Editorial Institutional Footer */}
      <footer
        aria-label="Institutional Footer"
        className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 border-t border-hairline px-4 py-8 text-xs text-muted sm:flex-row sm:items-center lg:px-8"
      >
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold text-ink">MERIDIAN OS</span>
          <span>·</span>
          <span>Precision Education &amp; Career Intelligence</span>
        </div>
        <nav aria-label="Footer Links" className="flex flex-wrap items-center gap-5 font-mono text-[11px]">
          <a
            href={`${apiBase}/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-ink"
          >
            Live API Docs (/docs)
          </a>
          <Link href="/performance#model-benchmarks" className="hover:text-ink">
            Model Card &amp; Metrics
          </Link>
          <a
            href={`${apiBase}/health`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-ink"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
            <span>System Health</span>
          </a>
          <Link href="/dashboard" className="hover:text-ink">
            /dashboard
          </Link>
        </nav>
      </footer>
    </div>
  );
}
