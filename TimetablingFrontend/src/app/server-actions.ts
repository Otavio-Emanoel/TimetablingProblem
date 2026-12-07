"use server";

import { revalidatePath } from "next/cache";
import { getApiBaseUrl } from "@/services/api";
import type {
  BackupPayload,
  ClassGradeData,
  ClassGradeSummaryItem,
  DiagnosticReport,
  GradeAuditResponse,
  GradeEntry,
  HealthResponse,
  ManualGradeEntryInput,
  MoveValidationResponse,
  ProfessorGradeData,
  ProfessorGradeEntry,
  ProfessorPreference,
  ProfessorWorkloadReport,
  SchoolOverviewReport,
  SeedExecutionResult,
  SeedPresetSummary,
  SolverOptions,
  SolverStatusResponse,
  ThemeDistributionItem,
  ValidationResponse,
  WeekdayMatrixItem,
} from "@/types";

export type { SeedExecutionResult };

function parsePositiveId(value: unknown, fieldLabel = "ID"): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`${fieldLabel} inválido.`);
  }
  return num;
}

function validateTimeRange(startTime: string, endTime: string, label = "Horário") {
  if (!startTime || !endTime) {
    throw new Error(`${label}: informe horário inicial e final.`);
  }
  if (startTime >= endTime) {
    throw new Error(`${label}: horário inicial deve ser anterior ao final.`);
  }
}

async function handleApiResponse(response: Response, fallbackMsg: string) {
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let parsedMessage = "";
    try {
      const json = JSON.parse(text) as { message?: string; error?: string };
      parsedMessage = json.message || json.error || "";
    } catch {
      parsedMessage = text;
    }
    if (response.status === 409) {
      throw new Error(parsedMessage || "Registro já cadastrado ou conflito de operação (409).");
    }
    throw new Error(parsedMessage ? `${fallbackMsg}: ${parsedMessage}` : `${fallbackMsg} (${response.status})`);
  }
}

async function fetchJsonOrThrow<T>(url: string, fallbackMsg: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  await handleApiResponse(response, fallbackMsg);
  return response.json() as Promise<T>;
}

// ====================== PROFESSORS ======================

export async function createProfessor(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    throw new Error("Nome é obrigatório");
  }

  const response = await fetch(`${apiBase}/api/professors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });

  await handleApiResponse(response, "Erro ao criar professor");
  revalidatePath("/");
}

export async function updateProfessor(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("professorId"), "Professor");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    throw new Error("Nome é obrigatório");
  }

  const response = await fetch(`${apiBase}/api/professors/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });

  await handleApiResponse(response, "Erro ao atualizar professor");
  revalidatePath("/");
}

export async function deleteProfessor(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("professorId"), "Professor");

  const response = await fetch(`${apiBase}/api/professors/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao remover professor");
  revalidatePath("/");
}

// ====================== CLASS GROUPS ======================

export async function createClassGroup(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const payload = {
    name: String(formData.get("name") ?? "").trim(),
    shiftType: String(formData.get("shiftType") ?? "REGULAR").trim(),
  };

  if (!payload.name) {
    throw new Error("Nome da turma é obrigatório");
  }

  const response = await fetch(`${apiBase}/api/class-groups`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleApiResponse(response, "Erro ao criar turma");
  revalidatePath("/");
}

export async function updateClassGroup(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("classGroupId"), "Turma");
  const payload = {
    name: String(formData.get("name") ?? "").trim(),
    shiftType: String(formData.get("shiftType") ?? "REGULAR").trim(),
  };

  if (!payload.name) {
    throw new Error("Nome da turma é obrigatório");
  }

  const response = await fetch(`${apiBase}/api/class-groups/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleApiResponse(response, "Erro ao atualizar turma");
  revalidatePath("/");
}

export async function deleteClassGroup(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("classGroupId"), "Turma");

  const response = await fetch(`${apiBase}/api/class-groups/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao deletar turma");
  revalidatePath("/");
}

// ====================== SUBJECTS ======================

export async function createSubject(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const name = String(formData.get("name") ?? "").trim();
  const classGroupId = parsePositiveId(formData.get("classGroupId"), "Turma");
  if (!name) {
    throw new Error("Nome da matéria é obrigatório");
  }

  const response = await fetch(`${apiBase}/api/subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, classGroupId }),
  });

  await handleApiResponse(response, "Erro ao criar matéria");
  revalidatePath("/");
}

export async function updateSubject(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("subjectId"), "Matéria");
  const name = String(formData.get("name") ?? "").trim();
  const classGroupId = parsePositiveId(formData.get("classGroupId"), "Turma");
  if (!name) {
    throw new Error("Nome da matéria é obrigatório");
  }

  const response = await fetch(`${apiBase}/api/subjects/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, classGroupId }),
  });

  await handleApiResponse(response, "Erro ao atualizar matéria");
  revalidatePath("/");
}

export async function deleteSubject(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("subjectId"), "Matéria");

  const response = await fetch(`${apiBase}/api/subjects/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao deletar matéria");
  revalidatePath("/");
}

// ====================== DEMANDS ======================

export async function createDemand(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const professorIds = formData.getAll("professorIds").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const subjectId = parsePositiveId(formData.get("subjectId"), "Matéria");
  const quantityPerWeek = Number(formData.get("quantityPerWeek") ?? 0);

  if (!Number.isInteger(quantityPerWeek) || quantityPerWeek < 1 || quantityPerWeek > 40 || professorIds.length === 0) {
    throw new Error("Selecione a matéria, ao menos um professor e uma quantidade entre 1 e 40.");
  }

  const payload = {
    subjectId,
    professorIds,
    quantityPerWeek,
    allowDoubleLesson: formData.get("allowDoubleLesson") === "on",
  };

  const response = await fetch(`${apiBase}/api/demands`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleApiResponse(response, "Erro ao criar demanda");
  revalidatePath("/");
}

export async function updateDemand(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("demandId"), "Demanda");
  const subjectId = parsePositiveId(formData.get("subjectId"), "Matéria");
  const professorIds = formData.getAll("professorIds").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const quantityPerWeek = Number(formData.get("quantityPerWeek") ?? 0);

  if (!Number.isInteger(quantityPerWeek) || quantityPerWeek < 1 || quantityPerWeek > 40 || professorIds.length === 0) {
    throw new Error("Dados inválidos para atualização da demanda.");
  }

  const payload = {
    subjectId,
    professorIds,
    quantityPerWeek,
    allowDoubleLesson: formData.get("allowDoubleLesson") === "on",
  };

  const response = await fetch(`${apiBase}/api/demands/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleApiResponse(response, "Erro ao atualizar demanda");
  revalidatePath("/");
}

export async function deleteDemand(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("demandId"), "Demanda");

  const response = await fetch(`${apiBase}/api/demands/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao deletar demanda");
  revalidatePath("/");
}

// ====================== SOLVER ======================

export async function startSolver(options?: SolverOptions): Promise<SolverStatusResponse> {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/solver/iniciar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(options ?? {}),
    cache: "no-store",
  });

  await handleApiResponse(response, "Erro ao iniciar solver");
  return response.json() as Promise<SolverStatusResponse>;
}

export async function cancelSolver(): Promise<SolverStatusResponse> {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/solver/cancelar`, {
    method: "POST",
    cache: "no-store",
  });

  await handleApiResponse(response, "Erro ao cancelar solver");
  return response.json() as Promise<SolverStatusResponse>;
}

export async function validateSolver(): Promise<ValidationResponse> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<ValidationResponse>(`${apiBase}/api/solver/validar`, "Erro ao validar dados do solver");
}

export async function fetchSolverDiagnostics(): Promise<DiagnosticReport> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<DiagnosticReport>(`${apiBase}/api/solver/diagnostico`, "Erro ao carregar diagnóstico pré-solver");
}

export async function getSolverStatus(): Promise<SolverStatusResponse> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<SolverStatusResponse>(`${apiBase}/api/solver/status`, "Erro ao consultar status do solver");
}

// ====================== GRADE ======================

export async function fetchGradeForClass(classGroupId: number): Promise<GradeEntry[]> {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(classGroupId, "Turma");
  return fetchJsonOrThrow<GradeEntry[]>(`${apiBase}/api/grade/${id}`, "Erro ao carregar grade da turma");
}

export async function fetchAllGrades(): Promise<Record<string, ClassGradeData>> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<Record<string, ClassGradeData>>(`${apiBase}/api/grade/todas`, "Erro ao carregar todas as grades");
}

export async function fetchClassGradeSummaries(): Promise<ClassGradeSummaryItem[]> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<ClassGradeSummaryItem[]>(`${apiBase}/api/grade/turmas/resumo`, "Erro ao carregar resumo das turmas");
}

export async function fetchGradeForProfessor(professorId: number): Promise<ProfessorGradeEntry[]> {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(professorId, "Professor");
  return fetchJsonOrThrow<ProfessorGradeEntry[]>(`${apiBase}/api/grade/professor/${id}`, "Erro ao carregar grade do professor");
}

export async function fetchAllProfessorGrades(): Promise<Record<string, ProfessorGradeData>> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<Record<string, ProfessorGradeData>>(`${apiBase}/api/grade/professores`, "Erro ao carregar agendas dos professores");
}

export async function validateMoveGradeEntry(params: {
  classGroupId: number;
  fromDay: number;
  fromStartTime: string;
  toDay: number;
  toStartTime: string;
  force?: boolean;
}): Promise<MoveValidationResponse> {
  const apiBase = getApiBaseUrl();
  const classGroupId = parsePositiveId(params.classGroupId, "Turma");
  const response = await fetch(`${apiBase}/api/grade/validar-movimento`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      classGroupId,
      fromDay: params.fromDay,
      fromStartTime: params.fromStartTime.length === 5 ? `${params.fromStartTime}:00` : params.fromStartTime,
      toDay: params.toDay,
      toStartTime: params.toStartTime.length === 5 ? `${params.toStartTime}:00` : params.toStartTime,
      force: Boolean(params.force),
    }),
    cache: "no-store",
  });
  await handleApiResponse(response, "Erro ao validar movimentação");
  return response.json() as Promise<MoveValidationResponse>;
}

export async function moveOrSwapGradeEntry(params: {
  classGroupId: number;
  fromDay: number;
  fromStartTime: string;
  toDay: number;
  toStartTime: string;
  force?: boolean;
}): Promise<{ swapped: boolean; message: string }> {
  const apiBase = getApiBaseUrl();
  const classGroupId = parsePositiveId(params.classGroupId, "Turma");
  const response = await fetch(`${apiBase}/api/grade/mover`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      classGroupId,
      fromDay: params.fromDay,
      fromStartTime: params.fromStartTime.length === 5 ? `${params.fromStartTime}:00` : params.fromStartTime,
      toDay: params.toDay,
      toStartTime: params.toStartTime.length === 5 ? `${params.toStartTime}:00` : params.toStartTime,
      force: Boolean(params.force),
    }),
  });

  await handleApiResponse(response, "Não foi possível mover/trocar a aula");
  revalidatePath("/");
  return response.json() as Promise<{ swapped: boolean; message: string }>;
}

export async function createManualGradeEntry(input: ManualGradeEntryInput): Promise<GradeEntry> {
  const apiBase = getApiBaseUrl();
  const classGroupId = parsePositiveId(input.classGroupId, "Turma");
  const subjectId = parsePositiveId(input.subjectId, "Matéria");
  if (!input.professorIds || input.professorIds.length === 0) {
    throw new Error("Selecione ao menos um professor.");
  }

  const response = await fetch(`${apiBase}/api/grade/entry`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...input,
      classGroupId,
      subjectId,
      startTime: input.startTime.length === 5 ? `${input.startTime}:00` : input.startTime,
      force: Boolean(input.force),
      locked: Boolean(input.locked),
    }),
  });
  await handleApiResponse(response, "Erro ao alocar aula manualmente");
  revalidatePath("/");
  return response.json() as Promise<GradeEntry>;
}

export async function toggleLockGradeEntry(entryId: number, locked: boolean): Promise<GradeEntry> {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(entryId, "Aula");
  const response = await fetch(`${apiBase}/api/grade/entry/${id}/lock`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locked }),
  });
  await handleApiResponse(response, "Erro ao alterar trava da aula");
  revalidatePath("/");
  return response.json() as Promise<GradeEntry>;
}

export async function deleteGradeEntry(entryId: number) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(entryId, "Aula");
  const response = await fetch(`${apiBase}/api/grade/entry/${id}`, {
    method: "DELETE",
  });
  await handleApiResponse(response, "Erro ao remover aula da grade");
  revalidatePath("/");
}

export async function clearClassGrade(classGroupId: number) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(classGroupId, "Turma");
  const response = await fetch(`${apiBase}/api/grade/turma/${id}`, {
    method: "DELETE",
  });
  await handleApiResponse(response, "Erro ao limpar grade da turma");
  revalidatePath("/");
}

export async function clearGrades() {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/grade`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao limpar grades");
  revalidatePath("/");
}

export async function resetAllData() {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/reset`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao resetar dados");
  revalidatePath("/");
}

export async function fetchGradeAudit(): Promise<GradeAuditResponse> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<GradeAuditResponse>(`${apiBase}/api/grade/auditoria`, "Erro ao auditar grade");
}

// ====================== TIMESLOTS ======================

export async function createTimeslot(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const dayOfWeek = String(formData.get("dayOfWeek") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();
  const shiftType = String(formData.get("shiftType") ?? "REGULAR").trim();

  if (!dayOfWeek) {
    throw new Error("Dia da semana é obrigatório");
  }
  validateTimeRange(startTime, endTime, "Timeslot");

  const response = await fetch(`${apiBase}/api/timeslots`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dayOfWeek, startTime, endTime, shiftType }),
  });

  await handleApiResponse(response, "Erro ao criar horário");
  revalidatePath("/");
}

export async function updateTimeslot(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("timeslotId"), "Horário");
  const dayOfWeek = String(formData.get("dayOfWeek") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();
  const shiftType = String(formData.get("shiftType") ?? "REGULAR").trim();

  if (!dayOfWeek) {
    throw new Error("Dia da semana é obrigatório");
  }
  validateTimeRange(startTime, endTime, "Timeslot");

  const response = await fetch(`${apiBase}/api/timeslots/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dayOfWeek, startTime, endTime, shiftType }),
  });

  await handleApiResponse(response, "Erro ao atualizar horário");
  revalidatePath("/");
}

export async function createDefaultTimeslots(): Promise<{ created: number; total: number }> {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/timeslots/padrao`, {
    method: "POST",
    cache: "no-store",
  });

  await handleApiResponse(response, "Erro ao gerar horários padrão");
  revalidatePath("/");
  return response.json() as Promise<{ created: number; total: number }>;
}

export async function deleteTimeslot(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("timeslotId"), "Horário");

  const response = await fetch(`${apiBase}/api/timeslots/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao deletar horário");
  revalidatePath("/");
}

// ====================== UNAVAILABILITY ======================

export async function createUnavailability(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const professorId = parsePositiveId(formData.get("professorId"), "Professor");
  const dayOfWeek = Number(formData.get("dayOfWeek") ?? -1);
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();

  if (Number.isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 7) {
    throw new Error("Dia da semana inválido");
  }
  validateTimeRange(startTime, endTime, "Restrição");

  const response = await fetch(`${apiBase}/api/unavailability`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ professorId, dayOfWeek, startTime, endTime }),
  });

  await handleApiResponse(response, "Erro ao criar indisponibilidade");
  revalidatePath("/");
}

export async function updateUnavailability(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("unavailabilityId"), "Restrição");
  const professorId = parsePositiveId(formData.get("professorId"), "Professor");
  const dayOfWeek = Number(formData.get("dayOfWeek") ?? -1);
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();

  if (Number.isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 7) {
    throw new Error("Dia da semana inválido");
  }
  validateTimeRange(startTime, endTime, "Restrição");

  const response = await fetch(`${apiBase}/api/unavailability/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ professorId, dayOfWeek, startTime, endTime }),
  });

  await handleApiResponse(response, "Erro ao atualizar indisponibilidade");
  revalidatePath("/");
}

export async function deleteUnavailability(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("unavailabilityId"), "Restrição");

  const response = await fetch(`${apiBase}/api/unavailability/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao deletar indisponibilidade");
  revalidatePath("/");
}

// ====================== PREFERENCES ======================

export async function fetchPreferences(): Promise<ProfessorPreference[]> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<ProfessorPreference[]>(`${apiBase}/api/preferences`, "Erro ao carregar preferências");
}

function buildPreferencePayload(formData: FormData) {
  const professorId = parsePositiveId(formData.get("professorId"), "Professor");
  const rawSubject = formData.get("subjectId");
  const subjectId = rawSubject && Number(rawSubject) > 0 ? Number(rawSubject) : null;
  const dayOfWeek = Number(formData.get("dayOfWeek") ?? 0);
  const startTime = String(formData.get("startTime") ?? "").trim() || null;
  const endTime = String(formData.get("endTime") ?? "").trim() || null;
  const weight = Number(formData.get("weight") ?? 5);
  const type = String(formData.get("type") ?? "PREFERRED").trim();

  if (Number.isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 7) {
    throw new Error("Dia da semana inválido");
  }
  if (Number.isNaN(weight) || weight < 1 || weight > 10) {
    throw new Error("Peso deve estar entre 1 e 10");
  }
  if ((startTime && !endTime) || (!startTime && endTime)) {
    throw new Error("Informe ambos os horários (início e fim) ou deixe ambos vazios.");
  }
  if (startTime && endTime) {
    validateTimeRange(startTime, endTime, "Preferência");
  }

  return { professorId, subjectId, dayOfWeek, startTime, endTime, weight, type };
}

export async function createPreference(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const payload = buildPreferencePayload(formData);

  const response = await fetch(`${apiBase}/api/preferences`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleApiResponse(response, "Erro ao criar preferência");
  revalidatePath("/");
}

export async function updatePreference(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("preferenceId"), "Preferência");
  const payload = buildPreferencePayload(formData);

  const response = await fetch(`${apiBase}/api/preferences/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleApiResponse(response, "Erro ao atualizar preferência");
  revalidatePath("/");
}

export async function deletePreference(formData: FormData) {
  const apiBase = getApiBaseUrl();
  const id = parsePositiveId(formData.get("preferenceId"), "Preferência");

  const response = await fetch(`${apiBase}/api/preferences/${id}`, {
    method: "DELETE",
  });

  await handleApiResponse(response, "Erro ao deletar preferência");
  revalidatePath("/");
}

// ====================== BACKUP, SEED & ANALYTICS ======================

export async function exportBackupJson(): Promise<BackupPayload> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<BackupPayload>(`${apiBase}/api/backup`, "Erro ao exportar backup");
}

export async function importBackupJson(backup: BackupPayload) {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/backup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(backup),
  });
  await handleApiResponse(response, "Erro ao restaurar backup");
  revalidatePath("/");
}

export async function fetchSeedPresets(): Promise<SeedPresetSummary[]> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<SeedPresetSummary[]>(`${apiBase}/api/seed/presets`, "Erro ao listar presets");
}

export async function applySeedPreset(
  presetId: string = "etec-oficial",
  reset: boolean = true
): Promise<SeedExecutionResult> {
  const apiBase = getApiBaseUrl();
  const response = await fetch(
    `${apiBase}/api/seed/${encodeURIComponent(presetId)}?reset=${reset}`,
    {
      method: "POST",
    }
  );
  await handleApiResponse(response, "Erro ao carregar base oficial ETEC");
  revalidatePath("/");
  return response.json() as Promise<SeedExecutionResult>;
}

export async function fetchAnalyticsOverview(): Promise<SchoolOverviewReport> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<SchoolOverviewReport>(`${apiBase}/api/analytics/overview`, "Erro ao carregar visão geral analítica");
}

export async function fetchProfessorWorkloads(): Promise<ProfessorWorkloadReport[]> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<ProfessorWorkloadReport[]>(`${apiBase}/api/analytics/professors/workload`, "Erro ao carregar carga horária docente");
}

export async function fetchThemeDistribution(): Promise<ThemeDistributionItem[]> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<ThemeDistributionItem[]>(`${apiBase}/api/analytics/subjects/themes`, "Erro ao carregar distribuição por área");
}

export async function fetchAvailabilityMatrix(): Promise<WeekdayMatrixItem[]> {
  const apiBase = getApiBaseUrl();
  return fetchJsonOrThrow<WeekdayMatrixItem[]>(`${apiBase}/api/analytics/availability-matrix`, "Erro ao carregar matriz semanal");
}

export async function checkBackendHealth(): Promise<{ online: boolean; health?: HealthResponse }> {
  const apiBase = getApiBaseUrl();
  try {
    const response = await fetch(`${apiBase}/api/health`, { cache: "no-store" });
    if (!response.ok) {
      return { online: false };
    }
    const health = (await response.json()) as HealthResponse;
    return { online: health.status === "ok", health };
  } catch {
    return { online: false };
  }
}
