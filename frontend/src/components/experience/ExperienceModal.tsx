"use client";

import React from "react";
import ModalShell from "@/components/ui/ModalShell";

export interface ExperienceModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}

/**
 * Experience add/edit dialog (Phase 15.5: built on the shared ModalShell).
 *
 * Bottom sheet on phones, centred dialog from sm; focus trap, initial focus,
 * scroll lock and focus restoration come from ModalShell/useModalFocus, and
 * Escape closes only this (topmost) dialog. The form passed as children keeps
 * its own submit/cancel buttons and validation.
 */
export default function ExperienceModal({
  isOpen,
  onClose,
  title,
  description,
  children,
}: ExperienceModalProps) {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size="lg"
      closeLabel="Close modal"
      data-testid="experience-modal"
    >
      {children}
    </ModalShell>
  );
}
