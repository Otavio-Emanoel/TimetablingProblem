"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Actions from "@/app/server-actions";
import type {
  BackupPayload,
  ClassGroup,
  Demand,
  GradeEntry,
  ManualGradeEntryInput,
  Professor,
  ProfessorPreference,
  Subject,
  SummaryResponse,
  Timeslot,
  Unavailability,
} from "@/types";
import { VALID_TAB_IDS, type TabId } from "@/components/layout/navItems";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { ToastRegion, type ToastMessage } from "@/components/ui/Toast";
import { EntityModals, type EntityModalState } from "@/components/modals/EntityModals";
import { SolverProgressModal } from "@/components/modals/SolverProgressModal";
import { OverviewTab } from "@/components/tabs/OverviewTab";
import { ProfessorsTab } from "@/components/tabs/ProfessorsTab";
import { ClassesTab } from "@/components/tabs/ClassesTab";
import { SubjectsTab } from "@/components/tabs/SubjectsTab";
import { DemandsTab } from "@/components/tabs/DemandsTab";
import { TimeslotsTab } from "@/components/tabs/TimeslotsTab";
import { RestrictionsTab } from "@/components/tabs/RestrictionsTab";
import { PreferencesTab } from "@/components/tabs/PreferencesTab";
import { ClassGradeTab } from "@/components/tabs/ClassGradeTab";
import { ProfessorGradeTab } from "@/components/tabs/ProfessorGradeTab";
import { AllGradesTab } from "@/components/tabs/AllGradesTab";
import { AuditAndAnalyticsTab } from "@/components/tabs/AuditAndAnalyticsTab";
import { useSolverPolling } from "@/hooks/useSolverPolling";
import { useGradeData } from "@/hooks/useGradeData";
import { useBackendExport } from "@/hooks/useBackendExport";

export interface DashboardProps {
  data: {
    summary: SummaryResponse;
    professors: Professor[];
    classGroups: ClassGroup[];
    subjects: Subject[];
    demands: Demand[];
    timeslots: Timeslot[];
    unavailability: Unavailability[];
    preferences: ProfessorPreference[];
    initialGrade: GradeEntry[];
    backendOnline?: boolean;
    initialTab?: string;
    initialSelectedClassId?: number | null;
  };
}

function resolveInitialTab(candidate?: string): TabId {
  if (candidate && VALID_TAB_IDS.has(candidate)) {
    return candidate as TabId;
  }
  return "dashboard";
}

function resolveInitialClassId(
  classGroups: ClassGroup[],
  preferred?: number | null
): number | null {
  if (preferred != null && classGroups.some((cg) => cg.id === preferred)) {
    return preferred;
  }
  return classGroups[0]?.id ?? null;
}

function makeIdFormData(id: number): FormData {
  const fd = new FormData();
  fd.set("id", String(id));
  return fd;
}

export default function Dashboard({ data }: DashboardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<TabId>(() => resolveInitialTab(data.initialTab));
  const [selectedClassGroupId, setSelectedClassGroupId] = useState<number | null>(() =>
    resolveInitialClassId(data.classGroups, data.initialSelectedClassId)
  );
  const [selectedProfessorId, setSelectedProfessorId] = useState<number | null>(
    () => data.professors[0]?.id ?? null
  );
  const [backendOnline, setBackendOnline] = useState<boolean>(data.backendOnline ?? true);
  const [modal, setModal] = useState<EntityModalState>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const showSuccess = useCallback((msg: string) => showToast("success", msg), [showToast]);
  const showError = useCallback((msg: string) => showToast("error", msg), [showToast]);

  const gradeData = useGradeData(data.initialGrade);
  const {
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
  } = gradeData;

  const { exportingKey, downloadExport } = useBackendExport({
    onSuccess: showSuccess,
    onError: showError,
  });

  const solver = useSolverPolling({
    onCompleted: async () => {
      clearAllCaches();
      await refreshActiveViews(activeTab, selectedClassGroupId, selectedProfessorId);
      router.refresh();
    },
  });

  useEffect(() => {
    setBackendOnline(data.backendOnline ?? true);
  }, [data.backendOnline]);

  useEffect(() => {
    if (data.classGroups.length === 0) {
      setSelectedClassGroupId(null);
    } else if (
      selectedClassGroupId === null ||
      !data.classGroups.some((cg) => cg.id === selectedClassGroupId)
    ) {
      setSelectedClassGroupId(data.classGroups[0].id);
    }
  }, [data.classGroups, selectedClassGroupId]);

  useEffect(() => {
    if (data.professors.length === 0) {
      setSelectedProfessorId(null);
    } else if (
      selectedProfessorId === null ||
      !data.professors.some((p) => p.id === selectedProfessorId)
    ) {
      setSelectedProfessorId(data.professors[0].id);
    }
  }, [data.professors, selectedProfessorId]);

  // Sync URL query params without triggering a Next.js navigation cycle
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (activeTab === "dashboard") {
      params.delete("tab");
    } else {
      params.set("tab", activeTab);
    }
    if (selectedClassGroupId != null && activeTab === "grade") {
      params.set("classId", String(selectedClassGroupId));
    } else {
      params.delete("classId");
    }
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [activeTab, selectedClassGroupId]);

  const initialClassSyncedRef = useRef(
    resolveInitialClassId(data.classGroups, data.initialSelectedClassId)
  );
  const lastProfLoadedRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeTab === "grade" && selectedClassGroupId != null) {
      if (selectedClassGroupId !== initialClassSyncedRef.current) {
        initialClassSyncedRef.current = selectedClassGroupId;
        void loadGrade(selectedClassGroupId);
      }
    }
  }, [activeTab, selectedClassGroupId, loadGrade]);

  useEffect(() => {
    if (activeTab === "profGrade" && selectedProfessorId != null) {
      if (selectedProfessorId !== lastProfLoadedRef.current) {
        lastProfLoadedRef.current = selectedProfessorId;
        void loadProfGrade(selectedProfessorId);
      }
    }
  }, [activeTab, selectedProfessorId, loadProfGrade]);

  useEffect(() => {
    if (activeTab === "allGrades" && Object.keys(allGradesData).length === 0 && !allGradesLoading) {
      void loadAllGrades();
    }
  }, [activeTab, allGradesData, allGradesLoading, loadAllGrades]);

  useEffect(() => {
    if (activeTab === "audit") {
      if (!auditData && !auditLoading) void loadAudit();
      if (!diagnosticsData && !diagnosticsLoading) void loadDiagnostics();
      if (!analyticsData && !analyticsLoading) void loadAnalytics();
    }
  }, [
    activeTab,
    auditData,
    auditLoading,
    diagnosticsData,
    diagnosticsLoading,
    analyticsData,
    analyticsLoading,
    loadAudit,
    loadDiagnostics,
    loadAnalytics,
  ]);

  const invalidateAndRefresh = useCallback(async () => {
    clearAllCaches();
    initialClassSyncedRef.current = null;
    lastProfLoadedRef.current = null;
    await refreshActiveViews(activeTab, selectedClassGroupId, selectedProfessorId);
    router.refresh();
  }, [activeTab, clearAllCaches, refreshActiveViews, router, selectedClassGroupId, selectedProfessorId]);

  const runAction = useCallback(
    async (fn: () => Promise<unknown>, successMessage: string, options?: { invalidateGrades?: boolean }) => {
      try {
        await fn();
        showSuccess(successMessage);
        if (options?.invalidateGrades !== false) {
          await invalidateAndRefresh();
        } else {
          router.refresh();
        }
      } catch (err: unknown) {
        showError(err instanceof Error ? err.message : "Erro ao processar operação.");
        throw err;
      }
    },
    [invalidateAndRefresh, router, showError, showSuccess]
  );

  const handleRetryConnection = useCallback(() => {
    startTransition(async () => {
      const result = await Actions.checkBackendHealth();
      setBackendOnline(result.online);
      if (result.online) {
        showSuccess("Conexão com o backend restabelecida!");
        router.refresh();
      } else {
        showError("Backend ainda indisponível.");
      }
    });
  }, [router, showError, showSuccess]);

  const handleSubmitModalForm = useCallback(
    async (modalType: NonNullable<EntityModalState>["type"], formData: FormData) => {
      const actionByType: Record<
        NonNullable<EntityModalState>["type"],
        { run: () => Promise<unknown>; msg: string }
      > = {
        createProfessor: { run: () => Actions.createProfessor(formData), msg: "Professor cadastrado!" },
        editProfessor: { run: () => Actions.updateProfessor(formData), msg: "Professor atualizado!" },
        createClass: { run: () => Actions.createClassGroup(formData), msg: "Turma cadastrada!" },
        editClass: { run: () => Actions.updateClassGroup(formData), msg: "Turma atualizada!" },
        createSubject: { run: () => Actions.createSubject(formData), msg: "Matéria cadastrada!" },
        editSubject: { run: () => Actions.updateSubject(formData), msg: "Matéria atualizada!" },
        createDemand: { run: () => Actions.createDemand(formData), msg: "Demanda cadastrada!" },
        editDemand: { run: () => Actions.updateDemand(formData), msg: "Demanda atualizada!" },
        createTimeslot: { run: () => Actions.createTimeslot(formData), msg: "Horário criado!" },
        editTimeslot: { run: () => Actions.updateTimeslot(formData), msg: "Horário atualizado!" },
        createRestriction: { run: () => Actions.createUnavailability(formData), msg: "Restrição adicionada!" },
        editRestriction: { run: () => Actions.updateUnavailability(formData), msg: "Restrição atualizada!" },
        createPreference: { run: () => Actions.createPreference(formData), msg: "Preferência salva!" },
        editPreference: { run: () => Actions.updatePreference(formData), msg: "Preferência atualizada!" },
      };

      const entry = actionByType[modalType];
      await new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            await entry.run();
            setModal(null);
            showSuccess(entry.msg);
            await invalidateAndRefresh();
          } catch (err: unknown) {
            showError(err instanceof Error ? err.message : "Erro ao salvar registro.");
          } finally {
            resolve();
          }
        });
      });
    },
    [invalidateAndRefresh, showError, showSuccess]
  );

  const handleExportBackup = useCallback(async () => {
    try {
      const payload = await Actions.exportBackupJson();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `etecflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showSuccess("Backup JSON exportado!");
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : "Erro ao exportar backup.");
    }
  }, [showError, showSuccess]);

  const handleImportBackup = useCallback(
    async (payload: BackupPayload) => {
      await runAction(() => Actions.importBackupJson(payload), "Backup restaurado com sucesso!");
    },
    [runAction]
  );

  const handleApplySeed = useCallback(
    async (presetId: string, reset: boolean) => {
      await runAction(
        () => Actions.applySeedPreset(presetId, reset),
        `Base curricular "${presetId}" carregada!`
      );
    },
    [runAction]
  );

  const handleOpenClassGrade = useCallback((classGroupId: number) => {
    setSelectedClassGroupId(classGroupId);
    setActiveTab("grade");
  }, []);

  const handleOpenProfessorSchedule = useCallback((professorId: number) => {
    setSelectedProfessorId(professorId);
    setActiveTab("profGrade");
  }, []);

  const handleJumpToClassByName = useCallback(
    (className: string) => {
      const found = data.classGroups.find(
        (cg) => cg.name.toLowerCase() === className.toLowerCase()
      );
      if (found) {
        setSelectedClassGroupId(found.id);
        setActiveTab("grade");
      } else {
        showError(`Turma "${className}" não encontrada.`);
      }
    },
    [data.classGroups, showError]
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSolver={solver.openModal}
        solverRunning={solver.status === "running"}
        backendOnline={backendOnline}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <MobileNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenSolver={solver.openModal}
          solverRunning={solver.status === "running"}
          backendOnline={backendOnline}
        />

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {activeTab === "dashboard" && (
            <OverviewTab
              summary={data.summary}
              classGroups={data.classGroups}
              demands={data.demands}
              backendOnline={backendOnline}
              isPending={isPending}
              solverRunning={solver.status === "running"}
              onRetryConnection={handleRetryConnection}
              onOpenSolver={solver.openModal}
              onClearGrades={() => runAction(() => Actions.clearGrades(), "Grades limpas com sucesso!")}
              onResetAll={() =>
                runAction(() => Actions.resetAllData(), "Todos os dados da escola foram zerados.")
              }
              onApplySeed={handleApplySeed}
              onExportBackup={() => void handleExportBackup()}
              onImportBackup={handleImportBackup}
              onOpenClassGrade={handleOpenClassGrade}
              onShowError={showError}
            />
          )}

          {activeTab === "grade" && (
            <ClassGradeTab
              classGroups={data.classGroups}
              selectedClassGroupId={selectedClassGroupId}
              onSelectClassGroup={setSelectedClassGroupId}
              timeslots={data.timeslots}
              subjects={data.subjects}
              demands={data.demands}
              professors={data.professors}
              gradeEntries={gradeEntries}
              gradeLoading={gradeLoading}
              isPending={isPending}
              exportingKey={exportingKey}
              onExport={(subPath, filename, msg) => void downloadExport(subPath, filename, msg)}
              onMoveOrSwap={(params) =>
                runAction(() => Actions.moveOrSwapGradeEntry(params), "Horário atualizado!")
              }
              onCreateManual={(input: ManualGradeEntryInput) =>
                runAction(() => Actions.createManualGradeEntry(input), "Aula adicionada à grade!")
              }
              onToggleLock={(entryId, locked) =>
                runAction(
                  () => Actions.toggleLockGradeEntry(entryId, locked),
                  locked ? "Aula travada manualmente." : "Cadeado removido da aula."
                )
              }
              onDeleteEntry={(entryId) =>
                runAction(() => Actions.deleteGradeEntry(entryId), "Aula removida da grade.")
              }
              onClearClass={(classGroupId) =>
                runAction(() => Actions.clearClassGrade(classGroupId), "Grade da turma limpa!")
              }
            />
          )}

          {activeTab === "profGrade" && (
            <ProfessorGradeTab
              professors={data.professors}
              selectedProfessorId={selectedProfessorId}
              onSelectProfessor={setSelectedProfessorId}
              timeslots={data.timeslots}
              profGradeEntries={profGradeEntries}
              profGradeLoading={profGradeLoading}
              allProfGradesData={allProfGradesData}
              allProfGradesLoading={allProfGradesLoading}
              onLoadAllProfGrades={() => void loadAllProfGrades()}
              unavailability={data.unavailability}
              preferences={data.preferences}
              exportingKey={exportingKey}
              onExport={(subPath, filename, msg) => void downloadExport(subPath, filename, msg)}
            />
          )}

          {activeTab === "allGrades" && (
            <AllGradesTab
              allGradesData={allGradesData}
              loading={allGradesLoading}
              error={allGradesError}
              timeslots={data.timeslots}
              exportingKey={exportingKey}
              onRefresh={() => void loadAllGrades()}
              onExport={(subPath, filename, msg) => void downloadExport(subPath, filename, msg)}
              onEditClassGrade={handleOpenClassGrade}
            />
          )}

          {activeTab === "audit" && (
            <AuditAndAnalyticsTab
              auditData={auditData}
              auditLoading={auditLoading}
              auditError={auditError}
              diagnosticsData={diagnosticsData}
              diagnosticsLoading={diagnosticsLoading}
              diagnosticsError={diagnosticsError}
              analyticsData={analyticsData}
              analyticsLoading={analyticsLoading}
              analyticsError={analyticsError}
              onRefreshAudit={() => void loadAudit()}
              onRefreshDiagnostics={() => void loadDiagnostics()}
              onRefreshAnalytics={() => void loadAnalytics()}
              onJumpToClassByName={handleJumpToClassByName}
            />
          )}

          {activeTab === "professors" && (
            <ProfessorsTab
              professors={data.professors}
              demands={data.demands}
              isPending={isPending}
              onAdd={() => setModal({ type: "createProfessor" })}
              onEdit={(item) => setModal({ type: "editProfessor", item })}
              onDelete={(id) =>
                runAction(() => Actions.deleteProfessor(makeIdFormData(id)), "Professor removido.")
              }
              onViewSchedule={handleOpenProfessorSchedule}
            />
          )}

          {activeTab === "classes" && (
            <ClassesTab
              classGroups={data.classGroups}
              demands={data.demands}
              isPending={isPending}
              onAdd={() => setModal({ type: "createClass" })}
              onEdit={(item) => setModal({ type: "editClass", item })}
              onDelete={(id) =>
                runAction(() => Actions.deleteClassGroup(makeIdFormData(id)), "Turma removida.")
              }
              onViewGrade={handleOpenClassGrade}
            />
          )}

          {activeTab === "subjects" && (
            <SubjectsTab
              subjects={data.subjects}
              classGroups={data.classGroups}
              isPending={isPending}
              onAdd={() => setModal({ type: "createSubject" })}
              onEdit={(item) => setModal({ type: "editSubject", item })}
              onDelete={(id) =>
                runAction(() => Actions.deleteSubject(makeIdFormData(id)), "Matéria removida.")
              }
            />
          )}

          {activeTab === "demands" && (
            <DemandsTab
              demands={data.demands}
              classGroups={data.classGroups}
              professors={data.professors}
              isPending={isPending}
              onAdd={() => setModal({ type: "createDemand" })}
              onEdit={(item) => setModal({ type: "editDemand", item })}
              onDelete={(id) =>
                runAction(() => Actions.deleteDemand(makeIdFormData(id)), "Demanda removida.")
              }
            />
          )}

          {activeTab === "timeslots" && (
            <TimeslotsTab
              timeslots={data.timeslots}
              isPending={isPending}
              onAdd={() => setModal({ type: "createTimeslot" })}
              onEdit={(item) => setModal({ type: "editTimeslot", item })}
              onDelete={(id) =>
                runAction(() => Actions.deleteTimeslot(makeIdFormData(id)), "Horário removido.")
              }
              onGenerateDefault={() =>
                runAction(
                  () => Actions.createDefaultTimeslots(),
                  "Horários padrão ETEC gerados com sucesso!"
                )
              }
            />
          )}

          {activeTab === "restrictions" && (
            <RestrictionsTab
              unavailability={data.unavailability}
              professors={data.professors}
              isPending={isPending}
              onAdd={() => setModal({ type: "createRestriction" })}
              onEdit={(item) => setModal({ type: "editRestriction", item })}
              onDelete={(id) =>
                runAction(
                  () => Actions.deleteUnavailability(makeIdFormData(id)),
                  "Restrição removida."
                )
              }
            />
          )}

          {activeTab === "preferences" && (
            <PreferencesTab
              preferences={data.preferences}
              professors={data.professors}
              subjects={data.subjects}
              isPending={isPending}
              onAdd={() => setModal({ type: "createPreference" })}
              onEdit={(item) => setModal({ type: "editPreference", item })}
              onDelete={(id) =>
                runAction(() => Actions.deletePreference(makeIdFormData(id)), "Preferência removida.")
              }
            />
          )}
        </main>
      </div>

      <EntityModals
        modal={modal}
        onClose={() => setModal(null)}
        isPending={isPending}
        professors={data.professors}
        classGroups={data.classGroups}
        subjects={data.subjects}
        demands={data.demands}
        onSubmitForm={handleSubmitModalForm}
      />

      <SolverProgressModal
        isOpen={solver.modalOpen}
        status={solver.status}
        progress={solver.progress}
        message={solver.message}
        attempt={solver.attempt}
        maxAttempts={solver.maxAttempts}
        elapsedMs={solver.elapsedMs}
        onClose={solver.closeModal}
        onRun={(options) => void solver.run(options)}
        onCancel={() => void solver.cancel()}
      />

      <ToastRegion toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
