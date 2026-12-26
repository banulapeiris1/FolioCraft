"use client";

import React, { useRef } from "react";
import ModalShell from "./ModalShell";
import { buttonClass } from "./formControls";

/**
 * Shared destructive-confirmation dialog (Phase 15.5), built on ModalShell.
 *
 * - role="alertdialog"; initial focus on Cancel (the safe choice).
 * - While `isDeleting`, it cannot be dismissed (Escape, backdrop and close
 *   button are disabled) so an in-flight delete is never orphaned.
 * - Errors are announced (role="alert") and wrap.
 * - Actions stack full-width on phones (confirm on top, cancel below), sit
 *   right-aligned from sm, and are 44px touch targets.
 */
export interface ConfirmDeleteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** Dialog heading, e.g. "Delete Project". */
  title: string;
  /** Explanation paragraph (may include the item name). */
  message: React.ReactNode;
  /** Confirm button label, e.g. "Delete Project". */
  confirmLabel: string;
  /** Confirm button label while deleting, e.g. "Deleting...". */
  pendingLabel?: string;
  isDeleting?: boolean;
  error?: string | null;
  "data-testid"?: string;
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

export default function ConfirmDeleteDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  pendingLabel = "Deleting...",
  isDeleting = false,
  error = null,
  "data-testid": testId,
}: ConfirmDeleteDialogProps): React.JSX.Element | null {
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      role="alertdialog"
      size="sm"
      dismissible={!isDeleting}
      initialFocusRef={cancelRef}
      data-testid={testId}
      icon={
        <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <TrashIcon />
        </div>
      }
      footer={
        <>
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className={buttonClass({ variant: "secondary", size: "md", className: "w-full sm:w-auto" })}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            aria-busy={isDeleting}
            className={buttonClass({
              variant: "primary",
              size: "md",
              className: "w-full sm:w-auto bg-[#dc2626] hover:bg-[#b91c1c] shadow-rose-600/20 disabled:hover:bg-[#dc2626] focus-visible:ring-rose-500",
            })}
          >
            {isDeleting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>{pendingLabel}</span>
              </>
            ) : (
              <span>{confirmLabel}</span>
            )}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#475569] leading-relaxed break-words">{message}</p>
      {error && (
        <div role="alert" className="mt-4 rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-start gap-2.5">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          <p className="min-w-0 text-xs font-semibold text-rose-900 leading-relaxed break-words">{error}</p>
        </div>
      )}
    </ModalShell>
  );
}
