"use client";

import React, { useState } from "react";
import { LockIcon, EyeIcon, EyeOffIcon, AlertCircleIcon } from "./AuthIcons";
import { AUTH_ERROR_CLASS, AUTH_HINT_CLASS } from "./authStyles";
import { cx, FOCUS_RING, inputClass, LABEL_CLASS } from "@/components/ui/formControls";

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}

export default function PasswordInput({
  id,
  label,
  error,
  hint,
  className = "",
  ...props
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className={LABEL_CLASS}>
          {label}
          {props.required && <span className="text-[#6e56cf] ml-0.5">*</span>}
        </label>
        {hint && <span className={AUTH_HINT_CLASS}>{hint}</span>}
      </div>

      <div className="relative rounded-xl shadow-xs">
        <div
          className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#94a3b8]"
          aria-hidden="true"
        >
          <LockIcon className="w-4 h-4" />
        </div>
        <input
          id={id}
          type={showPassword ? "text" : "password"}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={inputClass({
            invalid: Boolean(error),
            withLeadingIcon: true,
            withTrailingAction: true,
            className,
          })}
          {...props}
        />
        {/* 44px square hit area on the right edge of the field (the field reserves pr-11). */}
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          className={cx(
            "absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-xl text-[#64748b] hover:text-[#0f172a] focus-visible:text-[#6e56cf] transition-colors cursor-pointer",
            FOCUS_RING,
            "focus-visible:ring-offset-0"
          )}
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-pressed={showPassword}
          aria-controls={id}
        >
          {showPassword ? (
            <EyeOffIcon className="w-4 h-4" />
          ) : (
            <EyeIcon className="w-4 h-4" />
          )}
        </button>
      </div>

      {error && (
        <p id={`${id}-error`} className={AUTH_ERROR_CLASS} role="alert">
          <AlertCircleIcon className="w-3.5 h-3.5 mt-px flex-shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
    </div>
  );
}
