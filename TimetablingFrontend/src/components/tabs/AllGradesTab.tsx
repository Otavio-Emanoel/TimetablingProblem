"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
  Download,
  Edit3,
  FileSpreadsheet,
  Loader,
  Printer,
  RefreshCw,
  Search,
} from "lucide-react";
import type { ClassGradeData, Timeslot } from "@/types";
import { getLegendCategories, getSubjectTheme } from "@/utils/gradeColors";
import { EmptyState } from "@/components/ui/EmptyState";

interface AllGradesTabProps {
  allGradesData: Record<string, ClassGradeData>;
  loading: boolean;
  error: string | null;
  timeslots: Timeslot[];
  exportingKey: string | null;
  onRefresh: () => void;
  onExport: (subPath: string, filename: string, successMsg: string) => void;
  onEditClassGrade: (classGroupId: number) => void;
}

const DAY_LABELS: Record<number, string> = {
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
  7: "Domingo",
};

const normalizeTime = (time: string) => (time ? time.split(":").slice(0, 2).join(":") : "");

export function AllGradesTab({
  allGradesData,
  loading,
  error,
  timeslots,
  exportingKey,
  onRefresh,
  onExport,
  onEditClassGrade,
}: AllGradesTabProps) {
  const [search, setSearch] = useState("");
  const [shiftFilter, setShiftFilter] = useState("");

  const classesList = useMemo(() => {
    const q = search.toLowerCase();
    return Object.values(allGradesData).filter((cg) => {
      const matchesShift = !shiftFilter || cg.shiftType === shiftFilter;
      const matchesSearch =
        !search ||
        cg.name.toLowerCase().includes(q) ||
        cg.entries.some(
          (e) =>
            e.subject.toLowerCase().includes(q) ||
            e.professors.some((p) => p.toLowerCase().includes(q))
        );
      return matchesShift && matchesSearch;
    });
  }, [allGradesData, search, shiftFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Todas as Grades da Escola</h2>
          <p className="text-sm text-slate-500">
            Visão consolidada de todas as turmas ({classesList.length} exibidas)
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : undefined} /> Atualizar
          </button>
          <button
            type="button"
            disabled={Boolean(exportingKey)}
            onClick={() =>
              onExport(
                "pdf/todas",
                "grade-etec-todas-turmas.pdf",
                "PDF consolidado de todas as turmas exportado!"
              )
            }
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
          >
            {exportingKey === "pdf/todas" ? (
              <Loader size={16} className="animate-spin" />
            ) : (
              <Download size={16} />
            )}
            Exportar PDF Consolidado
          </button>
          <button
            type="button"
            disabled={Boolean(exportingKey)}
            onClick={() =>
              onExport(
                "csv/todas",
                "grade-etec-consolidada.csv",
                "CSV consolidado exportado com sucesso!"
              )
            }
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
          >
            <FileSpreadsheet size={16} /> Exportar CSV Consolidado
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium"
          >
            <Printer size={15} /> Imprimir
          </button>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            aria-label="Filtrar turmas, matérias ou professores"
            placeholder="Filtrar turma, matéria ou professor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          aria-label="Filtrar por turno"
          value={shiftFilter}
          onChange={(e) => setShiftFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Turnos</option>
          <option value="REGULAR">Regular</option>
          <option value="INTEGRAL">Integral</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 bg-white px-4 py-2 rounded-xl border border-slate-200 text-[11px]">
        <span className="font-bold text-slate-500 uppercase tracking-wider mr-1">Áreas:</span>
        {getLegendCategories().map((cat) => (
          <span
            key={cat.name}
            className={`px-2 py-0.5 rounded-full font-semibold flex items-center gap-1.5 border ${cat.theme.bgClass} ${cat.theme.borderClass} ${cat.theme.textClass}`}
          >
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ backgroundColor: `rgb(${cat.theme.pdfFill.join(",")})` }}
            />
            {cat.name}
          </span>
        ))}
      </div>

      {error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
          >
            Tentar Novamente
          </button>
        </div>
      ) : loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 flex flex-col items-center gap-2">
          <Loader size={24} className="animate-spin text-indigo-600" />
          <span>Carregando todas as grades...</span>
        </div>
      ) : classesList.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={
            Object.keys(allGradesData).length === 0
              ? "Nenhuma turma cadastrada"
              : "Nenhuma turma corresponde aos filtros"
          }
          description="Cadastre turmas ou ajuste os filtros de busca e turno."
        />
      ) : (
        <div className="space-y-6">
          {classesList.map((cg) => {
            const cgShiftSlots = timeslots
              .filter((s) => s.shiftType === cg.shiftType)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));

            const activeDays = Array.from(
              new Set([1, 2, 3, 4, 5, ...cgShiftSlots.map((s) => s.dayOfWeek), ...cg.entries.map((e) => e.dayOfWeek)])
            ).sort((a, b) => a - b);

            const cgTimeRows = Array.from(
              new Map(
                cgShiftSlots.map((slot) => {
                  const key = `${normalizeTime(slot.startTime)}-${normalizeTime(slot.endTime)}`;
                  return [
                    key,
                    {
                      startTime: normalizeTime(slot.startTime),
                      endTime: normalizeTime(slot.endTime),
                    },
                  ];
                })
              ).values()
            );

            const cgMap = new Map(
              cg.entries.map((e) => [
                `${e.dayOfWeek}-${normalizeTime(e.startTime)}-${normalizeTime(e.endTime)}`,
                e,
              ])
            );

            return (
              <div
                key={cg.id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
              >
                <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-lg">{cg.name}</h3>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        cg.shiftType === "INTEGRAL"
                          ? "bg-purple-500/30 text-purple-200"
                          : "bg-emerald-500/30 text-emerald-200"
                      }`}
                    >
                      {cg.shiftType}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-300">{cg.entries.length} aulas alocadas</span>
                    <button
                      type="button"
                      onClick={() => onEditClassGrade(cg.id)}
                      className="no-print flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500 hover:bg-indigo-400 text-white rounded-lg text-xs font-semibold"
                    >
                      <Edit3 size={13} /> Editar na Grade
                    </button>
                  </div>
                </div>

                {cg.entries.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Nenhuma aula alocada para esta turma ainda. Clique em &quot;Editar na Grade&quot; ou rode o solver.
                  </div>
                ) : (
                  <div className="table-wrapper">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 text-xs font-semibold text-slate-500 uppercase w-24 bg-slate-50">
                            Horário
                          </th>
                          {activeDays.map((d) => (
                            <th
                              key={d}
                              className="px-2 py-2 text-xs font-semibold text-slate-500 uppercase bg-slate-50"
                            >
                              {DAY_LABELS[d] ?? `Dia ${d}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {cgTimeRows.map((row) => (
                          <tr key={`${row.startTime}-${row.endTime}`}>
                            <td className="px-3 py-2 text-[11px] font-mono text-slate-500 bg-slate-50/50 border-r border-slate-100">
                              {row.startTime}–{row.endTime}
                            </td>
                            {activeDays.map((day) => {
                              const e = cgMap.get(`${day}-${row.startTime}-${row.endTime}`);
                              const theme = getSubjectTheme(e?.subject);
                              return (
                                <td key={day} className="px-1.5 py-1.5">
                                  {e ? (
                                    <div className={`rounded-md p-1.5 border ${theme.bgClass} ${theme.borderClass}`}>
                                      <div className={`text-[11px] font-bold leading-tight ${theme.textClass}`}>
                                        {e.subject}
                                      </div>
                                      <div className={`text-[10px] mt-0.5 ${theme.subtextClass}`}>
                                        {e.professors.join(", ")}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-center text-[11px] text-slate-300">—</div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
