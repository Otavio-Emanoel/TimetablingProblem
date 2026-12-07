"use client";

import { useId, useMemo, useState } from "react";
import { Loader } from "lucide-react";
import type {
  ClassGroup,
  Demand,
  Professor,
  ProfessorPreference,
  Subject,
  Timeslot,
  Unavailability,
} from "@/types";
import { Modal } from "@/components/ui/Modal";

export type EntityModalState =
  | null
  | { type: "createProfessor" }
  | { type: "editProfessor"; item: Professor }
  | { type: "createClass" }
  | { type: "editClass"; item: ClassGroup }
  | { type: "createSubject" }
  | { type: "editSubject"; item: Subject }
  | { type: "createDemand" }
  | { type: "editDemand"; item: Demand }
  | { type: "createTimeslot" }
  | { type: "editTimeslot"; item: Timeslot }
  | { type: "createRestriction" }
  | { type: "editRestriction"; item: Unavailability }
  | { type: "createPreference" }
  | { type: "editPreference"; item: ProfessorPreference };

interface EntityModalsProps {
  modal: EntityModalState;
  onClose: () => void;
  isPending: boolean;
  professors: Professor[];
  classGroups: ClassGroup[];
  subjects: Subject[];
  demands: Demand[];
  onSubmitForm: (
    modalType: NonNullable<EntityModalState>["type"],
    formData: FormData
  ) => Promise<void>;
}

const MODAL_TITLES: Record<NonNullable<EntityModalState>["type"], string> = {
  createProfessor: "Novo Professor",
  editProfessor: "Editar Professor",
  createClass: "Nova Turma",
  editClass: "Editar Turma",
  createSubject: "Nova Matéria",
  editSubject: "Editar Matéria",
  createDemand: "Nova Demanda de Aulas",
  editDemand: "Editar Demanda de Aulas",
  createTimeslot: "Novo Horário (Slot)",
  editTimeslot: "Editar Horário (Slot)",
  createRestriction: "Nova Restrição (Indisponibilidade)",
  editRestriction: "Editar Restrição (Indisponibilidade)",
  createPreference: "Nova Preferência do Professor",
  editPreference: "Editar Preferência do Professor",
};

const normalizeTime = (t?: string | null) => (t ? t.split(":").slice(0, 2).join(":") : "");

export function EntityModals({
  modal,
  onClose,
  isPending,
  professors,
  classGroups,
  subjects,
  demands,
  onSubmitForm,
}: EntityModalsProps) {
  const title = modal ? MODAL_TITLES[modal.type] : "";

  return (
    <Modal isOpen={modal !== null} onClose={onClose} title={title} preventClose={isPending}>
      {modal && (
        <EntityModalBody
          key={`${modal.type}-${"item" in modal ? modal.item.id : "new"}`}
          modal={modal}
          onClose={onClose}
          isPending={isPending}
          professors={professors}
          classGroups={classGroups}
          subjects={subjects}
          demands={demands}
          onSubmitForm={onSubmitForm}
        />
      )}
    </Modal>
  );
}

function EntityModalBody({
  modal,
  onClose,
  isPending,
  professors,
  classGroups,
  subjects,
  demands,
  onSubmitForm,
}: {
  modal: NonNullable<EntityModalState>;
  onClose: () => void;
  isPending: boolean;
  professors: Professor[];
  classGroups: ClassGroup[];
  subjects: Subject[];
  demands: Demand[];
  onSubmitForm: (
    modalType: NonNullable<EntityModalState>["type"],
    formData: FormData
  ) => Promise<void>;
}) {
  const [inlineError, setInlineError] = useState<string | null>(null);
  const f1 = useId();
  const f2 = useId();
  const f3 = useId();
  const f4 = useId();
  const f5 = useId();
  const f6 = useId();

  // Controlled preference state (cleanly initialized on mount!)
  const initialPrefProf =
    modal.type === "editPreference"
      ? String(modal.item.professorId)
      : "";
  const [prefProfId, setPrefProfId] = useState(initialPrefProf);
  const [prefWeight, setPrefWeight] = useState(
    modal.type === "editPreference" ? modal.item.weight : 5
  );

  const profSubjectsForPreference = useMemo(() => {
    if (!prefProfId) return [];
    const pid = Number(prefProfId);
    const subjIds = new Set(
      demands
        .filter((d) => d.professors.some((p) => p.id === pid))
        .map((d) => d.subject?.id)
        .filter((id): id is number => Boolean(id))
    );
    return subjects.filter((s) => subjIds.has(s.id));
  }, [prefProfId, demands, subjects]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setInlineError(null);
    const formData = new FormData(e.currentTarget);

    if (
      modal.type === "createTimeslot" ||
      modal.type === "editTimeslot" ||
      modal.type === "createRestriction" ||
      modal.type === "editRestriction"
    ) {
      const start = String(formData.get("startTime") ?? "");
      const end = String(formData.get("endTime") ?? "");
      if (start && end && start >= end) {
        setInlineError("O horário de início deve ser anterior ao horário de término.");
        return;
      }
    }

    if (modal.type === "createPreference" || modal.type === "editPreference") {
      const start = String(formData.get("startTime") ?? "").trim();
      const end = String(formData.get("endTime") ?? "").trim();
      if ((start && !end) || (!start && end)) {
        setInlineError("Informe ambos os horários (início e fim) ou deixe ambos vazios.");
        return;
      }
      if (start && end && start >= end) {
        setInlineError("O horário de início deve ser anterior ao horário de término.");
        return;
      }
    }

    void onSubmitForm(modal.type, formData);
  };

  const footer = (submitLabel: string) => (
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
        disabled={isPending}
        className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
      >
        {isPending && <Loader size={14} className="animate-spin" />}
        {submitLabel}
      </button>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {inlineError && (
        <div
          role="alert"
          className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
        >
          {inlineError}
        </div>
      )}

      {(modal.type === "createProfessor" || modal.type === "editProfessor") && (
        <>
          {modal.type === "editProfessor" && (
            <input type="hidden" name="professorId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Nome do Professor
            </label>
            <input
              id={f1}
              name="name"
              required
              autoFocus
              defaultValue={modal.type === "editProfessor" ? modal.item.name : ""}
              placeholder="Ex.: Prof. João Silva"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          {footer(modal.type === "editProfessor" ? "Salvar Alterações" : "Salvar Professor")}
        </>
      )}

      {(modal.type === "createClass" || modal.type === "editClass") && (
        <>
          {modal.type === "editClass" && (
            <input type="hidden" name="classGroupId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Nome da Turma
            </label>
            <input
              id={f1}
              name="name"
              required
              autoFocus
              defaultValue={modal.type === "editClass" ? modal.item.name : ""}
              placeholder="Ex.: 1º Info"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor={f2} className="block text-sm font-medium text-slate-700 mb-1">
              Turno
            </label>
            <select
              id={f2}
              name="shiftType"
              defaultValue={modal.type === "editClass" ? modal.item.shiftType : "REGULAR"}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="REGULAR">Regular (6 aulas/dia)</option>
              <option value="INTEGRAL">Integral / Novotec (8 aulas/dia)</option>
            </select>
          </div>
          {footer(modal.type === "editClass" ? "Salvar Alterações" : "Criar Turma")}
        </>
      )}

      {(modal.type === "createSubject" || modal.type === "editSubject") && (
        <>
          {modal.type === "editSubject" && (
            <input type="hidden" name="subjectId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Nome da Matéria
            </label>
            <input
              id={f1}
              name="name"
              required
              autoFocus
              defaultValue={modal.type === "editSubject" ? modal.item.name : ""}
              placeholder="Ex.: Matemática"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor={f2} className="block text-sm font-medium text-slate-700 mb-1">
              Turma Destino
            </label>
            <select
              id={f2}
              name="classGroupId"
              required
              defaultValue={modal.type === "editSubject" ? String(modal.item.classGroup.id) : ""}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Selecione uma turma...</option>
              {classGroups.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.shiftType})
                </option>
              ))}
            </select>
          </div>
          {footer(modal.type === "editSubject" ? "Salvar Alterações" : "Criar Matéria")}
        </>
      )}

      {(modal.type === "createDemand" || modal.type === "editDemand") && (
        <>
          {modal.type === "editDemand" && (
            <input type="hidden" name="demandId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Matéria / Turma
            </label>
            <select
              id={f1}
              name="subjectId"
              required
              defaultValue={modal.type === "editDemand" ? String(modal.item.subject.id) : ""}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Selecione...</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.classGroup?.name})
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="block text-sm font-medium text-slate-700 mb-1">
              Professores (Co-teaching permitido)
            </p>
            <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1 bg-slate-50">
              {professors.map((p) => {
                const checked =
                  modal.type === "editDemand"
                    ? modal.item.professors.some((ep) => ep.id === p.id)
                    : false;
                return (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 p-1.5 hover:bg-white rounded cursor-pointer text-sm"
                  >
                    <input
                      type="checkbox"
                      name="professorIds"
                      value={p.id}
                      defaultChecked={checked}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span className="text-slate-700">{p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={f2} className="block text-sm font-medium text-slate-700 mb-1">
                Aulas/Semana
              </label>
              <input
                id={f2}
                name="quantityPerWeek"
                type="number"
                min={1}
                max={40}
                defaultValue={modal.type === "editDemand" ? modal.item.quantityPerWeek : 2}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="flex items-center pt-5">
              <label htmlFor={f3} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  id={f3}
                  type="checkbox"
                  name="allowDoubleLesson"
                  defaultChecked={
                    modal.type === "editDemand" ? modal.item.allowDoubleLesson : true
                  }
                  className="rounded border-slate-300 text-indigo-600"
                />
                Permitir Aula Dupla
              </label>
            </div>
          </div>
          {footer(modal.type === "editDemand" ? "Salvar Alterações" : "Criar Demanda")}
        </>
      )}

      {(modal.type === "createTimeslot" || modal.type === "editTimeslot") && (
        <>
          {modal.type === "editTimeslot" && (
            <input type="hidden" name="timeslotId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Dia da Semana
            </label>
            <select
              id={f1}
              name="dayOfWeek"
              defaultValue={modal.type === "editTimeslot" ? String(modal.item.dayOfWeek) : "1"}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="1">Segunda-feira</option>
              <option value="2">Terça-feira</option>
              <option value="3">Quarta-feira</option>
              <option value="4">Quinta-feira</option>
              <option value="5">Sexta-feira</option>
              <option value="6">Sábado</option>
              <option value="7">Domingo</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={f2} className="block text-sm font-medium text-slate-700 mb-1">
                Início
              </label>
              <input
                id={f2}
                name="startTime"
                type="time"
                required
                defaultValue={
                  modal.type === "editTimeslot" ? normalizeTime(modal.item.startTime) : "08:00"
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor={f3} className="block text-sm font-medium text-slate-700 mb-1">
                Término
              </label>
              <input
                id={f3}
                name="endTime"
                type="time"
                required
                defaultValue={
                  modal.type === "editTimeslot" ? normalizeTime(modal.item.endTime) : "08:50"
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor={f4} className="block text-sm font-medium text-slate-700 mb-1">
              Turno
            </label>
            <select
              id={f4}
              name="shiftType"
              defaultValue={modal.type === "editTimeslot" ? modal.item.shiftType : "REGULAR"}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="REGULAR">Regular</option>
              <option value="INTEGRAL">Integral</option>
            </select>
          </div>
          {footer(modal.type === "editTimeslot" ? "Salvar Alterações" : "Criar Horário")}
        </>
      )}

      {(modal.type === "createRestriction" || modal.type === "editRestriction") && (
        <>
          {modal.type === "editRestriction" && (
            <input type="hidden" name="unavailabilityId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Professor
            </label>
            <select
              id={f1}
              name="professorId"
              required
              defaultValue={
                modal.type === "editRestriction" ? String(modal.item.professorId) : ""
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Selecione...</option>
              {professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={f2} className="block text-sm font-medium text-slate-700 mb-1">
              Dia
            </label>
            <select
              id={f2}
              name="dayOfWeek"
              defaultValue={
                modal.type === "editRestriction" ? String(modal.item.dayOfWeek) : "1"
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="0">Todos os dias</option>
              <option value="1">Segunda-feira</option>
              <option value="2">Terça-feira</option>
              <option value="3">Quarta-feira</option>
              <option value="4">Quinta-feira</option>
              <option value="5">Sexta-feira</option>
              <option value="6">Sábado</option>
              <option value="7">Domingo</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={f3} className="block text-sm font-medium text-slate-700 mb-1">
                Início Bloqueio
              </label>
              <input
                id={f3}
                name="startTime"
                type="time"
                required
                defaultValue={
                  modal.type === "editRestriction" ? normalizeTime(modal.item.startTime) : "08:00"
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor={f4} className="block text-sm font-medium text-slate-700 mb-1">
                Fim Bloqueio
              </label>
              <input
                id={f4}
                name="endTime"
                type="time"
                required
                defaultValue={
                  modal.type === "editRestriction" ? normalizeTime(modal.item.endTime) : "09:40"
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          {footer(modal.type === "editRestriction" ? "Salvar Alterações" : "Criar Restrição")}
        </>
      )}

      {(modal.type === "createPreference" || modal.type === "editPreference") && (
        <>
          {modal.type === "editPreference" && (
            <input type="hidden" name="preferenceId" value={modal.item.id} />
          )}
          <div>
            <label htmlFor={f1} className="block text-sm font-medium text-slate-700 mb-1">
              Professor
            </label>
            <select
              id={f1}
              name="professorId"
              required
              value={prefProfId}
              onChange={(e) => setPrefProfId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Selecione...</option>
              {professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={f2} className="block text-sm font-medium text-slate-700 mb-1">
              Matéria (Opcional — apenas matérias deste professor)
            </label>
            <select
              id={f2}
              name="subjectId"
              disabled={!prefProfId}
              defaultValue={
                modal.type === "editPreference" && modal.item.subjectId
                  ? String(modal.item.subjectId)
                  : ""
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">
                {!prefProfId
                  ? "Selecione um professor primeiro..."
                  : profSubjectsForPreference.length === 0
                  ? "Nenhuma matéria vinculada (todas)"
                  : "Todas as matérias deste professor"}
              </option>
              {profSubjectsForPreference.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.classGroup?.name})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={f3} className="block text-sm font-medium text-slate-700 mb-1">
                Dia
              </label>
              <select
                id={f3}
                name="dayOfWeek"
                defaultValue={
                  modal.type === "editPreference" ? String(modal.item.dayOfWeek) : "0"
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="0">Qualquer dia</option>
                <option value="1">Segunda-feira</option>
                <option value="2">Terça-feira</option>
                <option value="3">Quarta-feira</option>
                <option value="4">Quinta-feira</option>
                <option value="5">Sexta-feira</option>
                <option value="6">Sábado</option>
                <option value="7">Domingo</option>
              </select>
            </div>
            <div>
              <label htmlFor={f4} className="block text-sm font-medium text-slate-700 mb-1">
                Tipo
              </label>
              <select
                id={f4}
                name="type"
                defaultValue={modal.type === "editPreference" ? modal.item.type : "PREFERRED"}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="PREFERRED">Preferido (Bônus)</option>
                <option value="AVOID">Evitar (Penalidade)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={f5} className="block text-sm font-medium text-slate-700 mb-1">
                Início (Opcional)
              </label>
              <input
                id={f5}
                name="startTime"
                type="time"
                defaultValue={
                  modal.type === "editPreference" ? normalizeTime(modal.item.startTime) : ""
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor={f6} className="block text-sm font-medium text-slate-700 mb-1">
                Fim (Opcional)
              </label>
              <input
                id={f6}
                name="endTime"
                type="time"
                defaultValue={
                  modal.type === "editPreference" ? normalizeTime(modal.item.endTime) : ""
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${f6}-weight`} className="block text-sm font-medium text-slate-700 mb-1">
              Peso (1 = leve, 10 = forte): <span className="font-bold text-indigo-600">{prefWeight}</span>
            </label>
            <input
              id={`${f6}-weight`}
              name="weight"
              type="range"
              min={1}
              max={10}
              value={prefWeight}
              onChange={(e) => setPrefWeight(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          {footer(modal.type === "editPreference" ? "Salvar Alterações" : "Criar Preferência")}
        </>
      )}
    </form>
  );
}
