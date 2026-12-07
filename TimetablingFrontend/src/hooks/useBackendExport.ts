"use client";

import { useCallback, useState } from "react";

interface UseBackendExportOptions {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export function useBackendExport({ onSuccess, onError }: UseBackendExportOptions) {
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const downloadExport = useCallback(
    async (exportSubPath: string, fallbackFilename: string, successMessage: string) => {
      if (exportingKey) {
        return;
      }
      setExportingKey(exportSubPath);
      try {
        const response = await fetch(`/api/export/${exportSubPath}`, {
          cache: "no-store",
        });

        if (!response.ok) {
          let errorMessage = "Erro ao gerar arquivo para exportação.";
          try {
            const payload = (await response.json()) as { error?: string; message?: string };
            errorMessage = payload.message || payload.error || errorMessage;
          } catch {
            // ignore non-JSON body
          }
          onError(errorMessage);
          return;
        }

        const disposition = response.headers.get("content-disposition") ?? "";
        const filenameMatch = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
        const filename = filenameMatch?.[1]?.trim() || fallbackFilename;

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        onSuccess(successMessage);
      } catch {
        onError("Falha de conexão ao exportar arquivo.");
      } finally {
        setExportingKey(null);
      }
    },
    [exportingKey, onError, onSuccess]
  );

  return {
    exportingKey,
    downloadExport,
  };
}
