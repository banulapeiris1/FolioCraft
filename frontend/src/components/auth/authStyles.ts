/**
 * Shared authentication styles (Phase 15.3), built on the Phase 15.2
 * form-control utilities so every auth screen (login, register, forgot and
 * reset password) gets the same mobile sizing:
 * - 16px control text below sm (no iOS focus zoom), 14px from sm.
 * - 44px touch targets on phones and coarse pointers, 40px with a mouse.
 * - Error text that wraps (long messages and long unbroken strings).
 *
 * Plain class strings: no "use client", usable from any component.
 */
import { buttonClass, cx, ERROR_TEXT_CLASS, FOCUS_RING, TOUCH_TARGET } from "@/components/ui/formControls";

/** Hint next to a field label. #64748b keeps WCAG AA contrast on white. */
export const AUTH_HINT_CLASS = "text-xs text-[#64748b] text-right";

/** Inline field error: icon aligned to the first line, text wraps. */
export const AUTH_ERROR_CLASS = cx(ERROR_TEXT_CLASS, "items-start leading-snug");

/** Form-level error/notice banner (role="alert"): wraps long server messages. */
export const AUTH_BANNER_TEXT_CLASS = "flex-1 min-w-0 break-words";

/** Full-width primary submit button (keeps the existing shadow and press feedback). */
export const AUTH_SUBMIT_CLASS = buttonClass({
  variant: "primary",
  size: "md",
  className: "w-full mt-2 shadow-md shadow-[#6e56cf]/20 hover:shadow-lg hover:shadow-[#6e56cf]/30",
});

/**
 * Standalone text link (e.g. "Forgot password?", "Back to sign in"): keeps
 * its small type but gets a 44px tall hit area on touch.
 */
export const AUTH_TEXT_LINK_CLASS = cx(
  "inline-flex items-center gap-1.5 rounded-md text-xs font-semibold transition-colors",
  TOUCH_TARGET,
  FOCUS_RING
);

/**
 * Link inside a sentence ("Don't have an account? Create one"): stays inline
 * (WCAG 2.5.8 exempts inline links) but gets vertical padding so the tap area
 * is comfortable without moving the surrounding text.
 */
export const AUTH_INLINE_LINK_CLASS = cx(
  "inline-block py-2.5 -my-2.5 px-1 -mx-1 rounded-md font-semibold text-[#6e56cf] hover:text-[#5d46be] transition-colors underline-offset-4 hover:underline",
  FOCUS_RING
);

/** <label> wrapping a checkbox: the whole row is the touch target. */
export const AUTH_CHECKBOX_LABEL_CLASS = cx("flex items-center gap-2.5 cursor-pointer select-none", TOUCH_TARGET);

/** The checkbox itself: 18px box, brand accent, visible keyboard focus. */
export const AUTH_CHECKBOX_CLASS = cx(
  "w-[18px] h-[18px] shrink-0 rounded border-[#dcd3f8] accent-[#6e56cf] cursor-pointer",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2",
  "disabled:cursor-not-allowed disabled:opacity-60"
);
