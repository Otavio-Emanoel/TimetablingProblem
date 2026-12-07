"use client";

import { useState } from "react";
import { CheckCircle2, Loader, Play, RotateCcw, SlidersHorizontal, StopCircle, XCircle } from "lucide-react";
import type { SolverOptions } from "@/types";
import type { SolverUiStatus } from "@/hooks/useSolverPolling";
import { Modal } from "@/components/ui/Modal";

interface SolverProgressModalProps {
  isOpen: boolean;
  status: SolverUiStatus;
  progress: number;
  message: string;
  attempt: number;
  maxAttempts: number;
  elapsedMs: number;
  onClose: () => void;
  onRun: (options?: SolverOptions) => void;
  onCancel: () => void;
}

function formatDuration(ms: number): string {
  if (!ms || ms < 1000) return `${ms} ms`;
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}.${Math.floor((ms % 1000) / 100)}s`;
}

export function SolverProgressModal({
  isOpen,
  status,
  progress,
  message,
  attempt,
  maxAttempts,
  elapsedMs,
  onClose,
  onRun,
  onCancel,
}: SolverProgressModalProps) {
  const [attemptsInput, setAttemptsInput] = useState(25);
  const [seedInput, setSeedInput] = useState("");
  const [preserveLocked, setPreserveLocked] = useState(true);
  const [optimizeWindows, setOptimizeWindows] = useState(true);

  const buildOptions = (): SolverOptions => {
    const parsedAttempts = Math.min(100, Math.max(1, Number(attemptsInput) || 25));
    const trimmedSeed = seedInput.trim();
    const parsedSeed =
      trimmedSeed.length > 0 && Number.isFinite(Number(trimmedSeed))
        ? Math.trunc(Number(trimmedSeed))
        : null;

    return {
      maxAttempts: parsedAttempts,
      seed: parsedSeed,
      preserveLocked,
      optimizeWindows,
    };
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    onRun(buildOptions());
  };

  const titleByStatus: Record<SolverUiStatus, string> = {
    idle: "Configurar e Gerar Grade Horária",
    running: "Otimizando Grade Horária...",
    success: "Grade Gerada com Sucesso",
    cancelled: "Execução Cancelada",
    error: "Falha ao Gerar Grade",
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={titleByStatus[status]}
      preventClose={status === "running"}
      maxWidth="md"
    >
      {status === "idle" && (
        <form onSubmit={handleStart} className="space-y-4">
          <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-100 text-xs text-indigo-800 flex items-start gap-2.5">
            <SlidersHorizontal size={16} className="shrink-0 mt-0.5 text-indigo-600" />
            <p>
              O motor executa múltiplas tentativas construtivas com heurística MRV e busca local para
              minimizar janelas de professores, respeitando indisponibilidades e preferências.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="solver-max-attempts" className="block text-xs font-medium text-slate-700 mb-1">
                Tentativas (1 a 100)
              </label>
              <input
                id="solver-max-attempts"
                type="number"
                min={1}
                max={100}
                value={attemptsInput}
                onChange={(e) => setAttemptsInput(Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div>
              <label htmlFor="solver-seed" className="block text-xs font-medium text-slate-700 mb-1">
                Seed determinística (opcional)
              </label>
              <input
                id="solver-seed"
                type="number"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                placeholder="Aleatória se vazio"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={preserveLocked}
                onChange={(e) => setPreserveLocked(e.target.checked)}
                className="mt-0.5 accent-indigo-600"
              />
              <div>
                <div className="text-sm font-medium text-slate-800">Preservar aulas travadas manualmente</div>
                <div className="text-xs text-slate-500">
                  Mantém fixas as aulas com cadeado ativo na Grade por Turma.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={optimizeWindows}
                onChange={(e) => setOptimizeWindows(e.target.checked)}
                className="mt-0.5 accent-indigo-600"
              />
              <div>
                <div className="text-sm font-medium text-slate-800">Otimizar janelas (busca local)</div>
                <div className="text-xs text-slate-500">
                  Aplica refinamento pós-construção para reduzir lacunas entre aulas e alinhar preferências.
                </div>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm"
            >
              <Play size={15} />
              Iniciar Otimização
            </button>
          </div>
        </form>
      )}

      {status === "running" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="inline-flex items-center gap-2 font-medium text-indigo-700">
              <Loader size={15} className="animate-spin" />
              Em execução
            </span>
            <span className="font-mono font-semibold text-slate-700">{Math.round(progress)}%</span>
          </div>

          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-300 rounded-full"
              style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Tentativa</div>
              <div className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                {attempt} / {maxAttempts}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Tempo decorrido</div>
              <div className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                {formatDuration(elapsedMs)}
              </div>
            </div>
          </div>

          {message && (
            <pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans max-h-40 overflow-y-auto">
              {message}
            </pre>
          )}

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
            >
              <StopCircle size={15} />
              Cancelar Execução
            </button>
          </div>
        </div>
      )}

      {(status === "success" || status === "cancelled" || status === "error") && (
        <div className="space-y-4">
          <div
            className={`p-3.5 rounded-lg border flex items-start gap-3 ${
              status === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : status === "cancelled"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-red-50 border-red-200 text-red-900"
            }`}
          >
            {status === "success" && <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />}
            {status === "cancelled" && <StopCircle size={20} className="text-amber-600 shrink-0 mt-0.5" />}
            {status === "error" && <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />}
            <div className="text-sm whitespace-pre-wrap leading-relaxed flex-1">
              {message || "Processamento finalizado."}
            </div>
          </div>

          {elapsedMs > 0 && (
            <div className="text-xs text-slate-500 flex items-center justify-between px-1">
              <span>Tentativas executadas: {attempt || maxAttempts}</span>
              <span>Duração: {formatDuration(elapsedMs)}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onRun(buildOptions())}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
            >
              <RotateCcw size={14} />
              Executar Novamente
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
