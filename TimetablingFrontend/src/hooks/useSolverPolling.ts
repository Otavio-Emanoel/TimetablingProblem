"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Actions from "@/app/server-actions";
import type { SolverOptions } from "@/types";

export type SolverUiStatus = "idle" | "running" | "success" | "cancelled" | "error";

interface UseSolverPollingOptions {
  onCompleted: () => Promise<void> | void;
}

export function useSolverPolling({ onCompleted }: UseSolverPollingOptions) {
  const [modalOpen, setModalOpen] = useState(false);
  const [status, setStatus] = useState<SolverUiStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(25);
  const [elapsedMs, setElapsedMs] = useState(0);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runningRef = useRef(false);
  const unmountedRef = useRef(false);
  const consecutiveErrorsRef = useRef(0);
  const onCompletedRef = useRef(onCompleted);

  useEffect(() => {
    onCompletedRef.current = onCompleted;
  }, [onCompleted]);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stopPolling();
    };
  }, [stopPolling]);

  const openModal = useCallback(() => {
    setModalOpen(true);
    if (!runningRef.current && status !== "running") {
      setStatus("idle");
      setProgress(0);
      setMessage("");
      setAttempt(0);
      setElapsedMs(0);
    }
  }, [status]);

  const closeModal = useCallback(() => {
    if (runningRef.current) {
      return;
    }
    setModalOpen(false);
  }, []);

  const run = useCallback(
    async (options?: SolverOptions) => {
      if (runningRef.current) {
        return;
      }
      runningRef.current = true;
      stopPolling();
      consecutiveErrorsRef.current = 0;

      setModalOpen(true);
      setStatus("running");
      setProgress(5);
      setAttempt(0);
      setMaxAttempts(options?.maxAttempts ?? 25);
      setElapsedMs(0);
      setMessage("Validando dados da escola...");

      try {
        const validation = await Actions.validateSolver();

        if (unmountedRef.current) {
          runningRef.current = false;
          return;
        }

        if (validation.errors && validation.errors.length > 0) {
          runningRef.current = false;
          setStatus("error");
          setProgress(0);
          setMessage(`Problemas encontrados antes de iniciar:\n${validation.errors.join("\n")}`);
          return;
        }

        if (validation.warnings && validation.warnings.length > 0) {
          setMessage(
            `Avisos: ${validation.warnings.join(" | ")}\nIniciando solver com ${validation.totalLessons} aulas...`
          );
        } else {
          setMessage(
            `Validação OK (${validation.totalLessons} aulas, ${validation.totalSlots} slots). Executando otimização...`
          );
        }

        setProgress(15);
        const startRes = await Actions.startSolver(options);
        if (startRes.maxAttempts) {
          setMaxAttempts(startRes.maxAttempts);
        }

        intervalRef.current = setInterval(async () => {
          if (unmountedRef.current) {
            stopPolling();
            return;
          }
          try {
            const statusData = await Actions.getSolverStatus();
            consecutiveErrorsRef.current = 0;

            if (typeof statusData.attempt === "number") {
              setAttempt(statusData.attempt);
            }
            if (typeof statusData.maxAttempts === "number" && statusData.maxAttempts > 0) {
              setMaxAttempts(statusData.maxAttempts);
            }
            if (typeof statusData.elapsedMs === "number") {
              setElapsedMs(statusData.elapsedMs);
            }

            if (statusData.status === "COMPLETED") {
              stopPolling();
              runningRef.current = false;
              setStatus("success");
              setProgress(100);
              setMessage(
                statusData.details || `Sucesso! ${statusData.scheduled ?? 0} aulas agendadas.`
              );
              await onCompletedRef.current();
            } else if (statusData.status === "CANCELLED") {
              stopPolling();
              runningRef.current = false;
              setStatus("cancelled");
              setMessage(statusData.details || "Execução cancelada pelo usuário.");
            } else if (statusData.status === "ERROR") {
              stopPolling();
              runningRef.current = false;
              setStatus("error");
              setMessage(statusData.details || "Ocorreu um erro interno no algoritmo.");
            } else if (statusData.attempt && statusData.maxAttempts) {
              const pct = Math.min(95, 15 + Math.round((statusData.attempt / statusData.maxAttempts) * 80));
              setProgress(pct);
            } else {
              setProgress((prev) => Math.min(prev + 4, 90));
            }
          } catch {
            consecutiveErrorsRef.current += 1;
            if (consecutiveErrorsRef.current >= 5) {
              stopPolling();
              runningRef.current = false;
              setStatus("error");
              setMessage("Conexão perdida com o backend durante a execução do solver.");
            }
          }
        }, 800);
      } catch (error: unknown) {
        runningRef.current = false;
        stopPolling();
        setStatus("error");
        setMessage(
          error instanceof Error ? `Erro de conexão: ${error.message}` : "Erro desconhecido ao iniciar solver."
        );
      }
    },
    [stopPolling]
  );

  const cancel = useCallback(async () => {
    if (!runningRef.current) {
      return;
    }
    try {
      setMessage("Solicitando cancelamento ao solver...");
      await Actions.cancelSolver();
    } catch {
      // polling verificará o status final
    }
  }, []);

  return {
    modalOpen,
    status,
    progress,
    message,
    attempt,
    maxAttempts,
    elapsedMs,
    openModal,
    closeModal,
    run,
    cancel,
  };
}
