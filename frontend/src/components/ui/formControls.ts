/**
 * Shared responsive form-control and button styles (Phase 15).
 *
 * Plain class-string helpers (no "use client", no React), so they work in
 * Server and Client Components alike and can be unit-tested directly.
 *
 * Responsive rules baked in:
 * - Text in inputs, selects and textareas is 16px below `sm` (iOS Safari zooms
 *   the page when focusing a control with smaller text) and returns to the
 *   existing 14px density from `sm`.
 * - Controls are at least 44px tall on phones and on any coarse (touch)
 *   pointer, and 40px on desktop pointers from `sm`.
 * - Keyboard focus is always visible; disabled and invalid states do not rely
 *   on colour alone (cursor, opacity, aria-invalid / aria-disabled hooks).
 *
 * The palette is FolioCraft's existing one (purple #6e56cf, borders #eae6f5,
 * field fill #fbfaff, error #f87171/#dc2626), so adopting these helpers in
 * later stages does not change the visual identity.
 */

/** Joins class names, skipping falsy values. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Touch-target sizing shared by controls and buttons. */
export const TOUCH_TARGET = "min-h-11 sm:min-h-10 pointer-coarse:min-h-11";

/** Square icon-button sizing with the same touch rules. */
export const TOUCH_TARGET_SQUARE = "min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 pointer-coarse:min-h-11 pointer-coarse:min-w-11";

/** 16px on phones (prevents iOS focus zoom), 14px from sm. */
export const CONTROL_TEXT = "text-base sm:text-sm";

/** Visible keyboard focus ring for buttons and links. */
export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2";

const CONTROL_BASE = cx(
  "block w-full rounded-xl border bg-[#fbfaff] px-3.5 py-2.5",
  CONTROL_TEXT,
  TOUCH_TARGET,
  "text-[#0f172a] placeholder:text-[#94a3b8] transition-colors",
  "focus:bg-white focus:outline-none focus:ring-2",
  "disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[#f1f0f7]",
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
);

const CONTROL_VALID = "border-[#eae6f5] hover:border-[#dcd3f8] focus:border-[#6e56cf] focus:ring-[#6e56cf]/20";

const CONTROL_INVALID = "border-[#f87171] focus:border-[#ef4444] focus:ring-[#ef4444]/20";

export interface ControlClassOptions {
  /** Error state. Also set aria-invalid on the element for assistive tech. */
  invalid?: boolean;
  /** Leading icon inside the field: reserves left padding. */
  withLeadingIcon?: boolean;
  /** Trailing button inside the field (e.g. show password): reserves right padding. */
  withTrailingAction?: boolean;
  className?: string;
}

/** Classes for <input> fields. */
export function inputClass({ invalid = false, withLeadingIcon = false, withTrailingAction = false, className }: ControlClassOptions = {}): string {
  return cx(
    CONTROL_BASE,
    invalid ? CONTROL_INVALID : CONTROL_VALID,
    withLeadingIcon && "pl-10",
    withTrailingAction && "pr-11",
    className
  );
}

/** Classes for <textarea>: same as inputs, vertically resizable. */
export function textareaClass(options: Omit<ControlClassOptions, "withLeadingIcon" | "withTrailingAction"> = {}): string {
  return inputClass({ ...options, className: cx("resize-y leading-relaxed", options.className) });
}

/** Classes for native <select>: reserves room for the browser arrow. */
export function selectClass(options: Omit<ControlClassOptions, "withLeadingIcon" | "withTrailingAction"> = {}): string {
  return inputClass({ ...options, className: cx("pr-9 cursor-pointer", options.className) });
}

/** Field label (matches the existing uppercase label style). */
export const LABEL_CLASS = "block text-xs font-semibold text-[#0f172a] uppercase tracking-wider";

/** Helper text under a field. */
export const HINT_CLASS = "text-xs text-[#64748b]";

/** Inline field error. Pair with role="alert" or aria-describedby. */
export const ERROR_TEXT_CLASS = "flex items-center gap-1.5 text-xs font-medium text-[#dc2626] mt-1";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const BUTTON_BASE = cx(
  "inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors cursor-pointer",
  "select-none whitespace-nowrap",
  FOCUS_RING,
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
  "active:scale-[0.98] motion-reduce:active:scale-100"
);

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "text-white bg-[#6e56cf] hover:bg-[#5d46be] shadow-sm shadow-[#6e56cf]/25 disabled:hover:bg-[#6e56cf]",
  secondary:
    "text-[#475569] bg-[#f8f7fd] border border-[#eae6f5] hover:bg-[#ede9f8] hover:text-[#0f172a]",
  ghost: "text-[#475569] hover:text-[#0f172a] hover:bg-[#f8f7fd]",
  danger:
    "text-[#b91c1c] bg-white border border-[#fecaca] hover:bg-[#fef2f2]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-2 text-xs",
  md: "px-4 py-2.5 text-sm",
};

export interface ButtonClassOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width below sm, natural width from sm (common mobile action layout). */
  fullWidthOnMobile?: boolean;
  /** Square icon-only button (needs an aria-label). */
  iconOnly?: boolean;
  className?: string;
}

/** Classes for <button> and button-styled <a>/<Link>. */
export function buttonClass({
  variant = "secondary",
  size = "sm",
  fullWidthOnMobile = false,
  iconOnly = false,
  className,
}: ButtonClassOptions = {}): string {
  return cx(
    BUTTON_BASE,
    BUTTON_VARIANTS[variant],
    iconOnly ? cx(TOUCH_TARGET_SQUARE, "p-2") : cx(TOUCH_TARGET, BUTTON_SIZES[size]),
    fullWidthOnMobile && "w-full sm:w-auto",
    className
  );
}
