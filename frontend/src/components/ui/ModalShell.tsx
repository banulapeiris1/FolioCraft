"use client";

import React, { useCallback, useId, useRef, type RefObject } from "react";
import { useModalFocus } from "@/lib/useModalFocus";
import { isDismissKey } from "@/lib/useDisclosure";
import { cx, FOCUS_RING, TOUCH_TARGET_SQUARE } from "./formControls";

/**
 * Responsive modal foundation (Phase 15).
 *
 * Presentation
 * - Phones (< sm): a bottom sheet pinned to the bottom edge, full width,
 *   rounded top corners, respecting the home-indicator safe area.
 * - From sm: a centred dialog with a max width.
 * - Height is capped with dynamic viewport units (dvh), so the browser's
 *   collapsing toolbar can never push the top or bottom off-screen. The header
 *   and footer stay put; only the body scrolls (overscroll is contained so the
 *   page behind does not scroll).
 * - Entrance motion is skipped for prefers-reduced-motion.
 *
 * Accessibility
 * - role="dialog" + aria-modal, labelled by the title and (optionally)
 *   described by the description.
 * - Focus trap, initial focus, background scroll lock and focus restoration
 *   all come from the existing useModalFocus hook: ModalShell adds no second
 *   focus manager.
 * - Escape closes the dialog. The handler sits on the dialog element (focus is
 *   trapped inside it) and stops propagation, so with nested dialogs only the
 *   top one closes, and an open disclosure menu behind it is not affected.
 * - Backdrop click closes (opt-out with closeOnBackdropClick={false}, e.g.
 *   while a save is in flight). `dismissible={false}` blocks all three.
 */

export type ModalSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-xl",
  xl: "sm:max-w-3xl",
};

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  /** Dialog title (always rendered: it names the dialog for assistive tech). */
  title: React.ReactNode;
  /** Short text under the title; also used as aria-describedby. */
  description?: React.ReactNode;
  /** Optional icon or badge left of the title. */
  icon?: React.ReactNode;
  children?: React.ReactNode;
  /** Action row. Stays visible at the bottom while the body scrolls. */
  footer?: React.ReactNode;
  size?: ModalSize;
  /** Close on Escape, backdrop click and the close button (default true). */
  dismissible?: boolean;
  /** Close when the backdrop is clicked (default true). */
  closeOnBackdropClick?: boolean;
  /** Accessible label of the close button (default "Close dialog"). */
  closeLabel?: string;
  /** Hide the header close button (Escape still works when dismissible). */
  hideCloseButton?: boolean;
  /** Element to focus on open; defaults to the first focusable element. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Element id to focus on close if the trigger no longer exists. */
  fallbackFocusId?: string;
  /** Extra classes for the dialog panel. */
  className?: string;
  /** Extra classes for the scrolling body. */
  bodyClassName?: string;
  /** Extra classes for the footer (e.g. justify-between for split action rows). */
  footerClassName?: string;
  /**
   * "alertdialog" for destructive confirmations (delete), so screen readers
   * announce it as an alert; "dialog" otherwise.
   */
  role?: "dialog" | "alertdialog";
  /**
   * Focus trap / initial focus / scroll lock / focus restore (default true).
   * Pass false only when the consumer already runs useModalFocus on the panel
   * (via `ref`), so there is never a second focus manager.
   */
  manageFocus?: boolean;
  /** Ref to the dialog panel (React 19 ref-as-prop). */
  ref?: React.Ref<HTMLDivElement>;
  "data-testid"?: string;
}

/** Assigns a node to a React ref of either kind. */
function assignRef<T>(ref: React.Ref<T> | undefined, node: T | null): void {
  if (typeof ref === "function") ref(node);
  else if (ref) (ref as React.RefObject<T | null>).current = node;
}

/** Whether a key press should close the modal. Exported for tests. */
export function shouldCloseOnKey(key: string, dismissible: boolean): boolean {
  return dismissible && isDismissKey(key);
}

/**
 * Whether a click on the overlay should close the modal: only a click on the
 * backdrop itself (not one that started inside the panel and bubbled up).
 */
export function shouldCloseOnBackdrop(
  target: unknown,
  currentTarget: unknown,
  dismissible: boolean,
  closeOnBackdropClick: boolean
): boolean {
  return dismissible && closeOnBackdropClick && target === currentTarget;
}

/** Class names for each part. Exported so tests can pin the responsive rules. */
export const MODAL_CLASSES = {
  overlay:
    "fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 bg-slate-900/60 backdrop-blur-xs motion-safe:animate-modal-backdrop-in",
  panel: cx(
    "relative flex flex-col w-full bg-white border border-[#eae6f5] shadow-2xl shadow-[#6e56cf]/10",
    "rounded-t-3xl sm:rounded-3xl",
    "max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-3rem)]",
    "motion-safe:animate-modal-sheet-in sm:motion-safe:animate-modal-dialog-in",
    "focus:outline-none"
  ),
  handle: "sm:hidden mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-[#dcd3f8]",
  header: "flex shrink-0 items-start justify-between gap-3 px-5 sm:px-8 pt-4 sm:pt-6 pb-4 border-b border-[#f1edf9]",
  body: "flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-8 py-5 sm:py-6",
  footer:
    "shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 px-5 sm:px-8 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6 border-t border-[#f1edf9] bg-white rounded-b-none sm:rounded-b-3xl",
} as const;

export default function ModalShell({
  isOpen,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  size = "md",
  dismissible = true,
  closeOnBackdropClick = true,
  closeLabel = "Close dialog",
  hideCloseButton = false,
  initialFocusRef,
  fallbackFocusId,
  className,
  bodyClassName,
  footerClassName,
  role = "dialog",
  manageFocus = true,
  ref,
  "data-testid": testId,
}: ModalShellProps): React.JSX.Element | null {
  const panelRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;

  useModalFocus(panelRef, isOpen && manageFocus, { initialFocusRef, fallbackFocusId });

  const setPanelRef = useCallback(
    (node: HTMLDivElement | null) => {
      panelRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  if (!isOpen) return null;

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isDismissKey(event.key)) return;
    // Handled here: never let Escape reach an outer dialog or menu.
    event.stopPropagation();
    event.preventDefault();
    if (shouldCloseOnKey(event.key, dismissible)) onClose();
  };

  return (
    <div
      className={MODAL_CLASSES.overlay}
      data-testid={testId ? `${testId}-overlay` : undefined}
      onClick={(event) => {
        if (shouldCloseOnBackdrop(event.target, event.currentTarget, dismissible, closeOnBackdropClick)) onClose();
      }}
    >
      <div
        ref={setPanelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        data-testid={testId}
        data-modal-size={size}
        className={cx(MODAL_CLASSES.panel, SIZE_CLASSES[size], className)}
        onKeyDown={onKeyDown}
      >
        <div className={MODAL_CLASSES.handle} aria-hidden="true" />

        <div className={MODAL_CLASSES.header}>
          <div className="flex min-w-0 items-start gap-3">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              <h2 id={titleId} className="text-base sm:text-lg font-bold tracking-tight text-[#0f172a] break-words">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-0.5 text-xs sm:text-sm text-[#64748b] break-words">
                  {description}
                </p>
              )}
            </div>
          </div>

          {dismissible && !hideCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className={cx(
                "-mr-2 -mt-1 shrink-0 inline-flex items-center justify-center rounded-xl text-[#64748b] hover:text-[#0f172a] hover:bg-[#f8f7fd] transition-colors cursor-pointer",
                TOUCH_TARGET_SQUARE,
                FOCUS_RING
              )}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div className={cx(MODAL_CLASSES.body, bodyClassName)} data-modal-body="">
          {children}
        </div>

        {footer && (
          <div className={cx(MODAL_CLASSES.footer, footerClassName)} data-modal-footer="">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
