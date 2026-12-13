"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  fetchCurrentSession,
  fetchHealth,
  fetchStudents,
  fetchStudentTwin,
  fetchUserTwin,
  loginDemoJudge,
  loginWithPassword,
  logoutSession,
  registerUserAccount,
  updateUserLogicRules,
  updateUserProfile,
} from "@/lib/api";
import { FALLBACK_HEALTH, FALLBACK_SUMMARIES, FALLBACK_TWINS } from "@/lib/data";
import {
  AuthUser,
  HealthResponse,
  StudentDigitalTwin,
  StudentSummary,
  UserLogicRulesData,
  UserProfileData,
} from "@/types/meridian";

interface MeridianContextValue {
  health: HealthResponse;
  apiSource: "live" | "local-sim";
  students: StudentSummary[];
  activeStudentId: string;
  activeTwin: StudentDigitalTwin;
  setActiveStudentId: (id: string) => void;
  refreshTelemetry: () => Promise<void>;
  isCommandOpen: boolean;
  setCommandOpen: React.Dispatch<React.SetStateAction<boolean>>;
  lastDiagnosticNote: string | null;
  triggerDiagnostic: () => void;

  // Auth & Custom Rules
  authUser: AuthUser | null;
  userProfile: UserProfileData | null;
  userRules: UserLogicRulesData | null;
  authLoading: boolean;
  signInDemo: () => Promise<void>;
  signInPassword: (email: string, password: string) => Promise<void>;
  registerAccount: (payload: {
    name: string;
    email: string;
    password: string;
    target_role: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  saveUserProfile: (payload: {
    name: string;
    cohort: string;
    program: string;
    target_role: string;
    current_semester: number;
    attendance_pct: number;
    weekly_study_hours: number;
    internal_marks: number;
    assignment_completion_pct: number;
    prior_gpa: number;
    mock_test_avg: number;
    lab_participation_score: number;
    target_exam_score: number;
  }) => Promise<UserProfileData>;
  saveUserRules: (payload: {
    low_risk_min: number;
    at_risk_max: number;
    min_attendance_pct: number;
    min_study_hours_week: number;
    ats_deterministic_pct: number;
    target_readiness_goal: number;
  }) => Promise<UserLogicRulesData>;
}

const MeridianContext = createContext<MeridianContextValue | null>(null);

export function MeridianProvider({ children }: { children: React.ReactNode }) {
  const [health, setHealth] = useState<HealthResponse>(FALLBACK_HEALTH);
  const [apiSource, setApiSource] = useState<"live" | "local-sim">("local-sim");
  const [cohortStudents, setCohortStudents] = useState<StudentSummary[]>(FALLBACK_SUMMARIES);
  const [activeStudentId, setActiveStudentIdState] = useState<string>("arjun-mehta");
  const [activeTwin, setActiveTwin] = useState<StudentDigitalTwin>(FALLBACK_TWINS["arjun-mehta"]);
  const [isCommandOpen, setCommandOpen] = useState<boolean>(false);
  const [lastDiagnosticNote, setLastDiagnosticNote] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [userRules, setUserRules] = useState<UserLogicRulesData | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const refreshTelemetry = useCallback(async () => {
    const [hRes, sRes] = await Promise.all([fetchHealth(), fetchStudents()]);
    setHealth(hRes.data);
    setApiSource(hRes.source);
    setCohortStudents(sRes.data);
  }, []);

  const setActiveStudentId = useCallback(async (id: string) => {
    setActiveStudentIdState(id);
    if (id === "my-twin") {
      const twin = await fetchUserTwin();
      if (twin) {
        setActiveTwin(twin);
        return;
      }
    }
    const twinRes = await fetchStudentTwin(id);
    setActiveTwin(twinRes.data);
  }, []);

  const applyAuthSession = useCallback(
    async (session: { user: AuthUser; profile: UserProfileData; rules: UserLogicRulesData }) => {
      setAuthUser(session.user);
      setUserProfile(session.profile);
      setUserRules(session.rules);
      setActiveStudentIdState("my-twin");
      const twin = await fetchUserTwin();
      if (twin) {
        setActiveTwin(twin);
      }
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    void (async () => {
      await refreshTelemetry();
      const session = await fetchCurrentSession();
      if (mounted && session) {
        await applyAuthSession(session);
      }
      if (mounted) {
        setAuthLoading(false);
      }
    })();

    const interval = setInterval(() => {
      void refreshTelemetry();
    }, 15000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [applyAuthSession, refreshTelemetry]);

  const signInDemo = useCallback(async () => {
    const session = await loginDemoJudge();
    await applyAuthSession(session);
  }, [applyAuthSession]);

  const signInPassword = useCallback(
    async (email: string, password: string) => {
      const session = await loginWithPassword({ email, password });
      await applyAuthSession(session);
    },
    [applyAuthSession]
  );

  const registerAccount = useCallback(
    async (payload: { name: string; email: string; password: string; target_role: string }) => {
      const session = await registerUserAccount(payload);
      await applyAuthSession(session);
    },
    [applyAuthSession]
  );

  const signOut = useCallback(async () => {
    await logoutSession();
    setAuthUser(null);
    setUserProfile(null);
    setUserRules(null);
    setActiveStudentIdState("arjun-mehta");
    const twinRes = await fetchStudentTwin("arjun-mehta");
    setActiveTwin(twinRes.data);
  }, []);

  const saveUserProfile = useCallback(
    async (payload: {
      name: string;
      cohort: string;
      program: string;
      target_role: string;
      current_semester: number;
      attendance_pct: number;
      weekly_study_hours: number;
      internal_marks: number;
      assignment_completion_pct: number;
      prior_gpa: number;
      mock_test_avg: number;
      lab_participation_score: number;
      target_exam_score: number;
    }) => {
      const updated = await updateUserProfile(payload);
      setUserProfile(updated);
      setAuthUser((prev) => (prev ? { ...prev, name: updated.name } : prev));
      setActiveStudentIdState("my-twin");
      const twin = await fetchUserTwin();
      if (twin) setActiveTwin(twin);
      return updated;
    },
    []
  );

  const saveUserRules = useCallback(
    async (payload: {
      low_risk_min: number;
      at_risk_max: number;
      min_attendance_pct: number;
      min_study_hours_week: number;
      ats_deterministic_pct: number;
      target_readiness_goal: number;
    }) => {
      const updatedRules = await updateUserLogicRules(payload);
      setUserRules(updatedRules);
      const session = await fetchCurrentSession();
      if (session) {
        setUserProfile(session.profile);
      }
      if (activeStudentId === "my-twin") {
        const twin = await fetchUserTwin();
        if (twin) setActiveTwin(twin);
      }
      return updatedRules;
    },
    [activeStudentId]
  );

  const triggerDiagnostic = useCallback(() => {
    void refreshTelemetry();
    void setActiveStudentId(activeStudentId);
    const stamp = new Date().toLocaleTimeString([], {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setLastDiagnosticNote(`Ensemble recalibrated at ${stamp} · R² ${health.ml_engine.r2.toFixed(3)}`);
  }, [activeStudentId, health.ml_engine.r2, refreshTelemetry, setActiveStudentId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const students = useMemo<StudentSummary[]>(() => {
    if (!authUser || !userProfile) return cohortStudents;
    const myEntry: StudentSummary = {
      id: "my-twin",
      name: `${userProfile.name} (My Twin)`,
      cohort: userProfile.cohort,
      program: userProfile.program,
      target_role: userProfile.target_role,
      readiness_index: userProfile.readiness_index,
      readiness_delta: 0.0,
      risk_status:
        userProfile.risk_level === "NOMINAL"
          ? "nominal"
          : userProfile.risk_level === "WATCH"
          ? "watch"
          : "at_risk",
    };
    return [myEntry, ...cohortStudents];
  }, [authUser, cohortStudents, userProfile]);

  return (
    <MeridianContext.Provider
      value={{
        health,
        apiSource,
        students,
        activeStudentId,
        activeTwin,
        setActiveStudentId,
        refreshTelemetry,
        isCommandOpen,
        setCommandOpen,
        lastDiagnosticNote,
        triggerDiagnostic,
        authUser,
        userProfile,
        userRules,
        authLoading,
        signInDemo,
        signInPassword,
        registerAccount,
        signOut,
        saveUserProfile,
        saveUserRules,
      }}
    >
      {children}
    </MeridianContext.Provider>
  );
}

export function useMeridian() {
  const ctx = useContext(MeridianContext);
  if (!ctx) {
    throw new Error("useMeridian must be used inside MeridianProvider");
  }
  return ctx;
}
