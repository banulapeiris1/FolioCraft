"use client";

import React from "react";
import ConfirmDeleteDialog from "@/components/ui/ConfirmDeleteDialog";

export interface SkillDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  skillName: string;
  isDeleting?: boolean;
  error?: string | null;
}

/** Skill removal confirmation (Phase 15.5: shared ConfirmDeleteDialog on ModalShell). */
export default function SkillDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  skillName,
  isDeleting = false,
  error = null,
}: SkillDeleteModalProps) {
  return (
    <ConfirmDeleteDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      isDeleting={isDeleting}
      error={error}
      title="Remove Skill"
      confirmLabel="Remove Skill"
      pendingLabel="Removing..."
      data-testid="delete-skill-dialog"
      message={
        <>
          Are you sure you want to remove{" "}
          <span className="font-semibold text-[#0f172a] break-words">&quot;{skillName}&quot;</span>
          {" "}from your portfolio? This action cannot be undone.
        </>
      }
    />
  );
}
