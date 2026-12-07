"use client";

import { useId, useMemo, useState } from "react";
import { Loader, Plus } from "lucide-react";
import type { ClassGroup, Demand, ManualGradeEntryInput, Professor, Subject } from "@/types";
import { Modal } from "@/components/ui/Modal";

interface ManualEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  classGroup: ClassGroup | null;
  slot: { dayOfWeek: number; startTime: string; endTime: string } | null;
  subjects: Subject[];
  demands: Demand[];
  professors: Professor[];
  isPending: boolean;
  onSubmit: (input: ManualGradeEntryInput) => Promise<void>;
}

const DAY_NAMES: Record<number, string> = {
  1: "Segunda-feira",
  2: "Terça-feira",
  3: "Quarta-feira",
  4: "Quinta-feira",
  5: "Sexta-feira",
  6: "Sábado",
  7: "Domingo",
};

export function ManualEntryModal({
  isOpen,
  onClose,
  classGroup,
  slot,
  subjects,
  demands,
  professors,
  isPending,
  onSubmit,
}: ManualEntryModalProps) {
  const classSubjects = useMemo(
    () =>
      classGroup
        ? subjects
            .filter((s) => s.classGroup?.id === classGroup.id)
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        : [],
    [classGroup, subjects]
  );

  const firstSubjectId = classSubjects[0]?.id ?? 0;
  const initialDemand = demands.find((d) => d.subject?.id === firstSubjectId);

  const [subjectId, setSubjectId] = useState<number>(firstSubjectId);
  const [selectedProfIds, setSelectedProfIds] = useState<number[]>(
    initialDemand ? initialDemand.professors.map((p) => p.id) : []
  );
  const [locked, setLocked] = useState(true);
  const [force, setForce] = useState(false);

  const subjectFieldId = useId();

  const handleSubjectChange = (newId: number) => {
    setSubjectId(newId);
    const matchDemand = demands.find((d) => d.subject?.id === newId);
    if (matchDemand) {
      setSelectedProfIds(matchDemand.professors.map((p) => p.id));
    }
  };

  const toggleProf = (profId: number) => {
    setSelectedProfIds((prev) =>
      prev.includes(profId) ? prev.filter((id) => id !== profId) : [...prev, profId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classGroup || !slot || !subjectId || selectedProfIds.length === 0) {
      return;
    }
    void onSubmit({
      classGroupId: classGroup.id,
      subjectId,
      professorIds: selectedProfIds,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      force,
      locked,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        classGroup && slot
          ? `Alocar Aula — ${classGroup.name} (${DAY_NAMES[slot.dayOfWeek] ?? `Dia ${slot.dayOfWeek}`} ${slot.startTime})`
          : "Alocar Aula Manualmente"
      }
      preventClose={isPending}
    >
      {classSubjects.length === 0 ? (
        <p className="text-sm text-slate-600">
          Esta turma ainda não possui matérias cadastradas. Cadastre uma matéria primeiro.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor={subjectFieldId} className="block text-sm font-medium text-slate-700 mb-1">
              Disciplina
            </label>
            <select
              id={subjectFieldId}
              value={subjectId}
              onChange={(e) => handleSubjectChange(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {classSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="block text-sm font-medium text-slate-700 mb-1">
              Professores ({selectedProfIds.length} selecionado{selectedProfIds.length === 1 ? "" : "s"})
            </p>
            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1 bg-slate-50">
              {professors.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 p-1.5 rounded hover:bg-white cursor-pointer text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selectedProfIds.includes(p.id)}
                    onChange={() => toggleProf(p.id)}
                    className="accent-indigo-600"
                  />
                  <span className="text-slate-700">{p.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={locked}
                onChange={(e) => setLocked(e.target.checked)}
                className="accent-indigo-600"
              />
              Travar aula (preservar ao rodar o solver novamente)
            </label>
            <label className="flex items-center gap-2 text-xs text-amber-700 cursor-pointer">
              <input
                type="checkbox"
                checked={force}
                onChange={(e) => setForce(e.target.checked)}
                className="accent-amber-600"
              />
              Ignorar conflitos de professor ou indisponibilidade (forçar)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || selectedProfIds.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
            >
              {isPending ? <Loader size={14} className="animate-spin" /> : <Plus size={14} />}
              Alocar Horário
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
