"use client";

import React from "react";
import ConfirmDeleteDialog from "@/components/ui/ConfirmDeleteDialog";

export interface ExperienceDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  experienceTitle: string;
  isDeleting?: boolean;
  error?: string | null;
}

/** Experience delete confirmation (Phase 15.5: shared ConfirmDeleteDialog on ModalShell). */
export default function ExperienceDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  experienceTitle,
  isDeleting = false,
  error = null,
}: ExperienceDeleteModalProps) {
  return (
    <ConfirmDeleteDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      isDeleting={isDeleting}
      error={error}
      title="Delete Experience"
      confirmLabel="Delete Experience"
      pendingLabel="Deleting..."
      data-testid="delete-experience-dialog"
      message={
        <>
          Are you sure you want to delete{" "}
          <span className="font-semibold text-[#0f172a] break-words">&quot;{experienceTitle}&quot;</span>
          ? This action cannot be undone and will remove the work experience from your portfolio.
        </>
      }
    />
  );
}
