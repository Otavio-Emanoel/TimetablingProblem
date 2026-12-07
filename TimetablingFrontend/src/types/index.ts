export type SummaryResponse = {
  timeslots: number;
  professors: number;
  classGroups: number;
  subjects: number;
  lessons: number;
  demands?: number;
  scheduleEntries?: number;
  unavailabilities?: number;
  preferences?: number;
};

export type Professor = {
  id: number;
  name: string;
};

export type ClassGroup = {
  id: number;
  name: string;
  shiftType: "REGULAR" | "INTEGRAL";
};

export type Subject = {
  id: number;
  name: string;
  classGroup: ClassGroup;
};

export type Timeslot = {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  shiftType: "REGULAR" | "INTEGRAL";
};

export type Unavailability = {
  id: number;
  professorId: number;
  professorName?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export type Demand = {
  id: number;
  subject: Subject;
  quantityPerWeek: number;
  allowDoubleLesson: boolean;
  professors: Professor[];
};

export type GradeEntry = {
  id?: number;
  subjectId?: number;
  timeslotId?: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subject: string;
  professors: string[];
  locked?: boolean;
};

export type ClassGradeData = {
  id: number;
  name: string;
  shiftType: string;
  entries: GradeEntry[];
};

export type ProfessorGradeEntry = {
  id?: number;
  subjectId?: number;
  timeslotId?: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subject: string;
  classGroup: string;
  shiftType: string;
  professors: string[];
  locked?: boolean;
};

export type ProfessorGradeData = {
  id: number;
  name: string;
  entries: ProfessorGradeEntry[];
};

export type ProfessorPreference = {
  id: number;
  professorId: number;
  professorName: string;
  subjectId: number | null;
  subjectName: string | null;
  dayOfWeek: number;
  startTime: string | null;
  endTime: string | null;
  weight: number;
  type: "PREFERRED" | "AVOID";
};

export type MissingDemandItem = {
  subject: string;
  classGroup: string;
  demanded: number;
  scheduled: number;
  missing: number;
};

export type ProfessorStatItem = {
  professorId: number;
  professorName: string;
  totalLessons: number;
  classGroupsCount: number;
  activeDays: number;
  windowCount: number;
  preferencesMatched: number;
  preferencesTotal: number;
};

export type GradeAuditResponse = {
  totalDemandedLessons: number;
  totalScheduledLessons: number;
  qualityScore: number;
  totalWindows: number;
  missingDemands: MissingDemandItem[];
  professorConflicts: string[];
  unavailabilityViolations: string[];
  professorStats: ProfessorStatItem[];
};

export type BackupPayload = {
  exportedAt: string;
  professors: string[];
  classGroups: Array<{ name: string; shiftType: string }>;
  timeslots: Array<{ dayOfWeek: number; startTime: string; endTime: string; shiftType: string }>;
  subjects: Array<{ name: string; classGroupName: string }>;
  demands: Array<{ subjectName: string; classGroupName: string; professors: string[]; quantityPerWeek: number; allowDoubleLesson: boolean }>;
  unavailabilities: Array<{ professorName: string; dayOfWeek: number; startTime: string; endTime: string }>;
  preferences: Array<{ professorName: string; subjectName: string | null; classGroupName: string | null; dayOfWeek: number; startTime: string | null; endTime: string | null; weight: number; type: string }>;
  scheduleEntries: Array<{ classGroupName: string; subjectName: string; dayOfWeek: number; startTime: string; endTime: string; shiftType: string; professors: string[]; locked?: boolean }>;
};

export type HealthResponse = {
  status: string;
  database?: string;
  timestamp: string;
};

export type SolverOptions = {
  maxAttempts?: number;
  seed?: number | null;
  preserveLocked?: boolean;
  optimizeWindows?: boolean;
};

export type SolverStatusResponse = {
  status: string;
  timestamp: string;
  scheduled: number | null;
  unscheduled: number | null;
  details: string | null;
  attempt?: number;
  maxAttempts?: number;
  elapsedMs?: number;
};

export type ValidationResponse = {
  feasible: boolean;
  totalLessons: number;
  totalSlots: number;
  errors: string[];
  warnings: string[];
};

export type DiagnosticIssue = {
  severity: "ERROR" | "WARNING" | "INFO";
  category: string;
  entityName: string;
  message: string;
};

export type DiagnosticReport = {
  feasible: boolean;
  totalLessons: number;
  totalSlots: number;
  criticalErrorsCount: number;
  warningsCount: number;
  issues: DiagnosticIssue[];
};

export type MoveValidationResponse = {
  allowed: boolean;
  willSwap: boolean;
  conflicts: string[];
  message: string;
};

export type ClassGradeSummaryItem = {
  classGroupId: number;
  classGroupName: string;
  shiftType: string;
  allocatedLessons: number;
  demandedLessons: number;
  totalSlots: number;
  freeSlots: number;
  subjectsCount: number;
};

export type SeedPresetSummary = {
  id: string;
  name: string;
  description: string;
  classGroupsCount: number;
  professorsCount: number;
  weeklyLessonsCount: number;
  timeslotsCount: number;
};

export type SeedExecutionResult = {
  presetId: string;
  presetName: string;
  resetPerformed: boolean;
  professorsCreated: number;
  professorsTotal: number;
  classGroupsCreated: number;
  classGroupsTotal: number;
  timeslotsCreated: number;
  timeslotsTotal: number;
  subjectsCreated: number;
  demandsCreated: number;
  demandsTotal: number;
  totalWeeklyLessons: number;
};

export type SchoolOverviewReport = {
  totalProfessors: number;
  totalClassGroups: number;
  totalSubjects: number;
  totalDemands: number;
  totalTimeslots: number;
  totalDemandedLessons: number;
  totalAllocatedLessons: number;
  coveragePercent: number;
  totalWeeklySlotCapacity: number;
  capacityUtilizationPercent: number;
  coTeachingDemandsCount: number;
  doubleLessonDemandsCount: number;
  highWorkloadProfessorsCount: number;
};

export type ProfessorWorkloadReport = {
  professorId: number;
  professorName: string;
  demandedLessons: number;
  soleLessons: number;
  sharedLessons: number;
  allocatedLessons: number;
  distinctClassesCount: number;
  distinctSubjectsCount: number;
  unavailabilityCount: number;
  preferenceCount: number;
  loadStatus: string;
};

export type ThemeDistributionItem = {
  themeKey: string;
  category: string;
  legendLabel: string;
  subjectsCount: number;
  weeklyLessons: number;
  sharePercent: number;
};

export type WeekdayMatrixItem = {
  dayOfWeek: number;
  dayName: string;
  regularSlotsCount: number;
  integralSlotsCount: number;
  scheduledEntriesCount: number;
  professorBlocksCount: number;
};

export type ManualGradeEntryInput = {
  classGroupId: number;
  subjectId: number;
  professorIds: number[];
  dayOfWeek: number;
  startTime: string;
  force?: boolean;
  locked?: boolean;
};

