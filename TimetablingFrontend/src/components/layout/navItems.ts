import type { ComponentType } from "react";
import {
  BookOpen,
  Calendar,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
} from "lucide-react";

export type TabId =
  | "dashboard"
  | "grade"
  | "profGrade"
  | "allGrades"
  | "audit"
  | "professors"
  | "classes"
  | "subjects"
  | "demands"
  | "timeslots"
  | "restrictions"
  | "preferences";

export interface NavItem {
  id: TabId;
  label: string;
  icon: ComponentType<{ size: number }>;
  group: "Visão & Grades" | "Cadastros" | "Regras";
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Visão Geral", icon: LayoutDashboard, group: "Visão & Grades" },
  { id: "grade", label: "Grade por Turma", icon: Calendar, group: "Visão & Grades" },
  { id: "profGrade", label: "Grade por Professor", icon: UserCheck, group: "Visão & Grades" },
  { id: "allGrades", label: "Todas as Grades", icon: FileSpreadsheet, group: "Visão & Grades" },
  { id: "audit", label: "Auditoria & Analytics", icon: ShieldCheck, group: "Visão & Grades" },
  { id: "professors", label: "Professores", icon: Users, group: "Cadastros" },
  { id: "classes", label: "Turmas", icon: GraduationCap, group: "Cadastros" },
  { id: "subjects", label: "Matérias", icon: BookOpen, group: "Cadastros" },
  { id: "demands", label: "Demandas", icon: Sparkles, group: "Cadastros" },
  { id: "timeslots", label: "Horários (Slots)", icon: Clock, group: "Regras" },
  { id: "restrictions", label: "Restrições", icon: ShieldAlert, group: "Regras" },
  { id: "preferences", label: "Preferências", icon: Star, group: "Regras" },
];

export const VALID_TAB_IDS = new Set<string>(NAV_ITEMS.map((i) => i.id));
