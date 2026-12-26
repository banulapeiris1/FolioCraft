"use client";

import { useCallback, useEffect, useId, useRef, useState, type RefObject } from "react";

/**
 * Disclosure (show/hide) behaviour for menus and popovers (Phase 15).
 *
 * Implements the WAI-ARIA disclosure pattern, not the `role="menu"` pattern:
 * the trigger is a button with aria-expanded/aria-controls and the panel holds
 * ordinary links and buttons reached with Tab. On top of the open state it
 * adds the behaviour every FolioCraft menu needs:
 *
 * - Escape closes the panel and returns focus to the trigger.
 * - A pointer press outside the trigger and panel closes it (optional).
 * - Focus leaving both the trigger and the panel closes it (optional), so a
 *   keyboard user tabbing past the menu does not leave it open behind them.
 * - Listeners are only attached while open and are always removed.
 *
 * No dependencies. The decision logic is exported as pure functions so it can
 * be unit-tested without a DOM.
 */

export interface DisclosureOptions {
  /** Initial open state (default false). */
  defaultOpen?: boolean;
  /** Close on a pointer press outside the trigger and panel (default true). */
  closeOnOutsideClick?: boolean;
  /** Close when focus moves outside the trigger and panel (default true). */
  closeOnFocusOut?: boolean;
  /** Called whenever the open state changes. */
  onOpenChange?: (open: boolean) => void;
}

export interface DisclosureTriggerProps {
  id: string;
  "aria-expanded": boolean;
  "aria-controls": string;
  onClick: () => void;
}

export interface DisclosurePanelProps {
  id: string;
  "aria-labelledby": string;
  hidden: boolean;
}

export interface Disclosure<TTrigger extends HTMLElement, TPanel extends HTMLElement> {
  isOpen: boolean;
  open: () => void;
  /** Closes the panel. With `{ restoreFocus: true }` focus returns to the trigger. */
  close: (options?: { restoreFocus?: boolean }) => void;
  toggle: () => void;
  triggerRef: RefObject<TTrigger | null>;
  panelRef: RefObject<TPanel | null>;
  /** Spread onto the trigger <button>. */
  triggerProps: DisclosureTriggerProps;
  /** Spread onto the panel element. */
  panelProps: DisclosurePanelProps;
}

/** True when the key should dismiss an open disclosure. */
export function isDismissKey(key: string): boolean {
  return key === "Escape" || key === "Esc";
}

/** Minimal shape of the DOM nodes the containment checks need. */
export interface ContainsNode {
  contains(other: unknown): boolean;
}

/**
 * True when `target` is outside every given element (missing elements are
 * ignored). A null target counts as outside: focus moved to the document body
 * or out of the window.
 */
export function isOutside(target: unknown, elements: ReadonlyArray<ContainsNode | null | undefined>): boolean {
  if (target == null) return true;
  return elements.every((el) => !el || !el.contains(target));
}

/** Stable ids for a trigger/panel pair from a React useId() value. */
export function getDisclosureIds(baseId: string): { triggerId: string; panelId: string } {
  const safe = baseId.replace(/[^A-Za-z0-9_-]/g, "");
  return { triggerId: `disclosure-${safe}-trigger`, panelId: `disclosure-${safe}-panel` };
}

export function useDisclosure<
  TTrigger extends HTMLElement = HTMLButtonElement,
  TPanel extends HTMLElement = HTMLDivElement,
>({
  defaultOpen = false,
  closeOnOutsideClick = true,
  closeOnFocusOut = true,
  onOpenChange,
}: DisclosureOptions = {}): Disclosure<TTrigger, TPanel> {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const triggerRef = useRef<TTrigger | null>(null);
  const panelRef = useRef<TPanel | null>(null);
  const { triggerId, panelId } = getDisclosureIds(useId());

  // Keep the latest callback without re-subscribing listeners on every render.
  const onOpenChangeRef = useRef(onOpenChange);
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  // Mirrors isOpen for event handlers, so the change callback fires outside
  // state updaters (which React may run twice in StrictMode).
  const isOpenRef = useRef(defaultOpen);

  const setOpen = useCallback((next: boolean) => {
    if (isOpenRef.current === next) return;
    isOpenRef.current = next;
    setIsOpen(next);
    onOpenChangeRef.current?.(next);
  }, []);

  const open = useCallback(() => setOpen(true), [setOpen]);
  const close = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      setOpen(false);
      if (options?.restoreFocus) triggerRef.current?.focus();
    },
    [setOpen]
  );
  const toggle = useCallback(() => setOpen(!isOpenRef.current), [setOpen]);

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;

    const elements = () => [triggerRef.current, panelRef.current];

    const onKeyDown = (event: KeyboardEvent) => {
      if (!isDismissKey(event.key)) return;
      // Leave Escape to an open modal or another handler that already used it.
      if (event.defaultPrevented) return;
      event.preventDefault();
      close({ restoreFocus: true });
    };

    const onPointerDown = (event: PointerEvent) => {
      if (isOutside(event.target, elements())) close();
    };

    const onFocusIn = (event: FocusEvent) => {
      if (isOutside(event.target, elements())) close();
    };

    document.addEventListener("keydown", onKeyDown);
    if (closeOnOutsideClick) document.addEventListener("pointerdown", onPointerDown);
    if (closeOnFocusOut) document.addEventListener("focusin", onFocusIn);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [isOpen, close, closeOnOutsideClick, closeOnFocusOut]);

  return {
    isOpen,
    open,
    close,
    toggle,
    triggerRef,
    panelRef,
    triggerProps: {
      id: triggerId,
      "aria-expanded": isOpen,
      "aria-controls": panelId,
      onClick: toggle,
    },
    panelProps: {
      id: panelId,
      "aria-labelledby": triggerId,
      hidden: !isOpen,
    },
  };
}
