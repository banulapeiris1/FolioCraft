"use client";

import React from "react";
import ConfirmDeleteDialog from "@/components/ui/ConfirmDeleteDialog";

export interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  projectTitle: string;
  isDeleting?: boolean;
  error?: string | null;
}

/** Project delete confirmation (Phase 15.5: shared ConfirmDeleteDialog on ModalShell). */
export default function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  projectTitle,
  isDeleting = false,
  error = null,
}: DeleteConfirmModalProps) {
  return (
    <ConfirmDeleteDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      isDeleting={isDeleting}
      error={error}
      title="Delete Project"
      confirmLabel="Delete Project"
      pendingLabel="Deleting..."
      data-testid="delete-project-dialog"
      message={
        <>
          Are you sure you want to delete{" "}
          <span className="font-semibold text-[#0f172a] break-words">&quot;{projectTitle}&quot;</span>
          ? This action cannot be undone and will remove the project from your portfolio.
        </>
      }
    />
  );
}
