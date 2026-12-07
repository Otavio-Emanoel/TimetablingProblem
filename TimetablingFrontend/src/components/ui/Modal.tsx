"use client";

import { useEffect, useId, useRef } from "react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  preventClose?: boolean;
  unmountOnClose?: boolean;
  maxWidth?: "sm" | "md" | "lg" | "xl";
}

const MAX_WIDTH_CLASS: Record<NonNullable<ModalProps["maxWidth"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-2xl",
};

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  preventClose = false,
  unmountOnClose = true,
  maxWidth = "md",
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: preventClose ? "none" : "any" } as Record<string, unknown>)}
      onCancel={(e) => {
        if (preventClose) {
          e.preventDefault();
        }
      }}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      onPointerDown={(e) => {
        if (preventClose) {
          pressedOutsideRef.current = false;
          return;
        }
        if (dialogRef.current && !("closedBy" in HTMLDialogElement.prototype)) {
          pressedOutsideRef.current = isOutside(e, dialogRef.current);
        }
      }}
      onPointerUp={(e) => {
        if (
          !preventClose &&
          dialogRef.current &&
          !("closedBy" in HTMLDialogElement.prototype) &&
          pressedOutsideRef.current &&
          isOutside(e, dialogRef.current)
        ) {
          dialogRef.current.close();
        }
      }}
      className={`m-auto bg-white rounded-2xl shadow-2xl w-[calc(100%-2rem)] ${MAX_WIDTH_CLASS[maxWidth]} p-0 border border-slate-200 overflow-hidden`}
    >
      <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <h1 id={titleId} className="font-semibold text-lg text-slate-800">
          {title}
        </h1>
        {!preventClose && (
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar modal"
            className="text-slate-400 hover:text-red-500 transition-colors px-2 py-1 rounded"
          >
            ✕
          </button>
        )}
      </div>
      <div className="p-6 max-h-[82vh] overflow-y-auto">
        {!unmountOnClose || isOpen ? children : null}
      </div>
    </dialog>
  );
}
