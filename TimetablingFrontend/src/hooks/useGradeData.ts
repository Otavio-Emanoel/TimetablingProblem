"use client";

import { useCallback, useRef, useState } from "react";
import * as Actions from "@/app/server-actions";
import type {
  ClassGradeData,
  DiagnosticReport,
  GradeAuditResponse,
  GradeEntry,
  ProfessorGradeData,
  ProfessorGradeEntry,
  ProfessorWorkloadReport,
  SchoolOverviewReport,
  ThemeDistributionItem,
  WeekdayMatrixItem,
} from "@/types";

export interface AnalyticsBundle {
  overview: SchoolOverviewReport;
  workloads: ProfessorWorkloadReport[];
  themes: ThemeDistributionItem[];
  matrix: WeekdayMatrixItem[];
}

export function useGradeData(initialGrade: GradeEntry[]) {
  const [gradeEntries, setGradeEntries] = useState<GradeEntry[]>(initialGrade);
  const [gradeLoading, setGradeLoading] = useState(false);

  const [profGradeEntries, setProfGradeEntries] = useState<ProfessorGradeEntry[]>([]);
  const [profGradeLoading, setProfGradeLoading] = useState(false);

  const [allGradesData, setAllGradesData] = useState<Record<string, ClassGradeData>>({});
  const [allGradesLoading, setAllGradesLoading] = useState(false);
  const [allGradesError, setAllGradesError] = useState<string | null>(null);

  const [allProfGradesData, setAllProfGradesData] = useState<Record<string, ProfessorGradeData>>({});
  const [allProfGradesLoading, setAllProfGradesLoading] = useState(false);

  const [auditData, setAuditData] = useState<GradeAuditResponse | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [diagnosticsData, setDiagnosticsData] = useState<DiagnosticReport | null>(null);
  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);

  const [analyticsData, setAnalyticsData] = useState<AnalyticsBundle | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const gradeReqRef = useRef(0);
  const profReqRef = useRef(0);
  const allReqRef = useRef(0);
  const allProfReqRef = useRef(0);
  const auditReqRef = useRef(0);
  const diagReqRef = useRef(0);
  const analyticsReqRef = useRef(0);

  const loadGrade = useCallback(async (classGroupId: number | null) => {
    const reqId = ++gradeReqRef.current;
    if (!classGroupId) {
      setGradeEntries([]);
      setGradeLoading(false);
      return;
    }
    setGradeLoading(true);
    try {
      const entries = await Actions.fetchGradeForClass(classGroupId);
      if (reqId === gradeReqRef.current) {
        setGradeEntries(entries);
      }
    } catch {
      if (reqId === gradeReqRef.current) {
        setGradeEntries([]);
      }
    } finally {
      if (reqId === gradeReqRef.current) {
        setGradeLoading(false);
      }
    }
  }, []);

  const loadProfGrade = useCallback(async (professorId: number | null) => {
    const reqId = ++profReqRef.current;
    if (!professorId) {
      setProfGradeEntries([]);
      setProfGradeLoading(false);
      return;
    }
    setProfGradeLoading(true);
    try {
      const entries = await Actions.fetchGradeForProfessor(professorId);
      if (reqId === profReqRef.current) {
        setProfGradeEntries(entries);
      }
    } catch {
      if (reqId === profReqRef.current) {
        setProfGradeEntries([]);
      }
    } finally {
      if (reqId === profReqRef.current) {
        setProfGradeLoading(false);
      }
    }
  }, []);

  const loadAllGrades = useCallback(async () => {
    const reqId = ++allReqRef.current;
    setAllGradesLoading(true);
    setAllGradesError(null);
    try {
      const result = await Actions.fetchAllGrades();
      if (reqId === allReqRef.current) {
        setAllGradesData(result);
      }
    } catch (err: unknown) {
      if (reqId === allReqRef.current) {
        setAllGradesError(err instanceof Error ? err.message : "Erro ao carregar todas as grades");
      }
    } finally {
      if (reqId === allReqRef.current) {
        setAllGradesLoading(false);
      }
    }
  }, []);

  const loadAllProfGrades = useCallback(async () => {
    const reqId = ++allProfReqRef.current;
    setAllProfGradesLoading(true);
    try {
      const result = await Actions.fetchAllProfessorGrades();
      if (reqId === allProfReqRef.current) {
        setAllProfGradesData(result);
      }
    } catch {
      if (reqId === allProfReqRef.current) {
        setAllProfGradesData({});
      }
    } finally {
      if (reqId === allProfReqRef.current) {
        setAllProfGradesLoading(false);
      }
    }
  }, []);

  const loadAudit = useCallback(async () => {
    const reqId = ++auditReqRef.current;
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await Actions.fetchGradeAudit();
      if (reqId === auditReqRef.current) {
        setAuditData(res);
      }
    } catch (err: unknown) {
      if (reqId === auditReqRef.current) {
        setAuditData(null);
        setAuditError(err instanceof Error ? err.message : "Erro ao auditar grade");
      }
    } finally {
      if (reqId === auditReqRef.current) {
        setAuditLoading(false);
      }
    }
  }, []);

  const loadDiagnostics = useCallback(async () => {
    const reqId = ++diagReqRef.current;
    setDiagnosticsLoading(true);
    setDiagnosticsError(null);
    try {
      const res = await Actions.fetchSolverDiagnostics();
      if (reqId === diagReqRef.current) {
        setDiagnosticsData(res);
      }
    } catch (err: unknown) {
      if (reqId === diagReqRef.current) {
        setDiagnosticsData(null);
        setDiagnosticsError(err instanceof Error ? err.message : "Erro ao executar diagnóstico");
      }
    } finally {
      if (reqId === diagReqRef.current) {
        setDiagnosticsLoading(false);
      }
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    const reqId = ++analyticsReqRef.current;
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const [overview, workloads, themes, matrix] = await Promise.all([
        Actions.fetchAnalyticsOverview(),
        Actions.fetchProfessorWorkloads(),
        Actions.fetchThemeDistribution(),
        Actions.fetchAvailabilityMatrix(),
      ]);
      if (reqId === analyticsReqRef.current) {
        setAnalyticsData({ overview, workloads, themes, matrix });
      }
    } catch (err: unknown) {
      if (reqId === analyticsReqRef.current) {
        setAnalyticsData(null);
        setAnalyticsError(err instanceof Error ? err.message : "Erro ao carregar analytics");
      }
    } finally {
      if (reqId === analyticsReqRef.current) {
        setAnalyticsLoading(false);
      }
    }
  }, []);

  const clearAllCaches = useCallback(() => {
    setGradeEntries([]);
    setProfGradeEntries([]);
    setAllGradesData({});
    setAllProfGradesData({});
    setAuditData(null);
    setDiagnosticsData(null);
    setAnalyticsData(null);
    setAllGradesError(null);
    setAuditError(null);
    setDiagnosticsError(null);
    setAnalyticsError(null);
  }, []);

  const refreshActiveViews = useCallback(
    async (activeTab: string, classGroupId: number | null, professorId: number | null) => {
      await Promise.all([
        loadGrade(classGroupId),
        loadProfGrade(professorId),
        activeTab === "allGrades" ? loadAllGrades() : Promise.resolve(),
        activeTab === "audit" ? Promise.all([loadAudit(), loadDiagnostics(), loadAnalytics()]) : Promise.resolve(),
      ]);
    },
    [loadAllGrades, loadAnalytics, loadAudit, loadDiagnostics, loadGrade, loadProfGrade]
  );

  return {
    gradeEntries,
    gradeLoading,
    profGradeEntries,
    profGradeLoading,
    allGradesData,
    allGradesLoading,
    allGradesError,
    allProfGradesData,
    allProfGradesLoading,
    auditData,
    auditLoading,
    auditError,
    diagnosticsData,
    diagnosticsLoading,
    diagnosticsError,
    analyticsData,
    analyticsLoading,
    analyticsError,
    loadGrade,
    loadProfGrade,
    loadAllGrades,
    loadAllProfGrades,
    loadAudit,
    loadDiagnostics,
    loadAnalytics,
    clearAllCaches,
    refreshActiveViews,
  };
}
