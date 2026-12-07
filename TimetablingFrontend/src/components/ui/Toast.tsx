"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

export type ToastMessage = {
  id: number;
  type: "success" | "error";
  text: string;
};

interface ToastRegionProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function ToastRegion({ toast, onDismiss, durationMs = 4500 }: ToastRegionProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!toast || pausedRef.current) {
      return;
    }
    timerRef.current = setTimeout(() => {
      onDismiss();
    }, durationMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [toast, durationMs, onDismiss]);

  const pauseTimer = () => {
    pausedRef.current = true;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const resumeTimer = () => {
    pausedRef.current = false;
    if (!toast) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onDismiss();
    }, durationMs);
  };

  return (
    <div
      role="region"
      aria-label="Notificações"
      className="fixed top-4 right-4 z-50 max-w-md pointer-events-none"
    >
      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          aria-live={toast.type === "error" ? "assertive" : "polite"}
          onMouseEnter={pauseTimer}
          onMouseLeave={resumeTimer}
          onFocus={pauseTimer}
          onBlur={resumeTimer}
          className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} className="shrink-0" />
          ) : (
            <AlertCircle size={18} className="shrink-0" />
          )}
          <span className="flex-1 break-words">{toast.text}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar notificação"
            className="text-xs opacity-70 hover:opacity-100 px-1.5 py-0.5 rounded"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
