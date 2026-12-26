"use client";

import React, { useState, useEffect, useRef } from "react";
import type { SkillFormData, SkillFormErrors } from "@/types/skill";
import {
  AlertCircleIcon,
  CodeIcon,
} from "@/components/portfolio/PortfolioIcons";
import ModalShell from "@/components/ui/ModalShell";
import { buttonClass, ERROR_TEXT_CLASS, inputClass, selectClass } from "@/components/ui/formControls";

const FIELD_LABEL_CLASS = "block text-xs font-bold text-[#0f172a] mb-1.5";

export interface SkillFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: SkillFormData) => void;
  mode: "create" | "edit";
  initialData?: Partial<SkillFormData>;
  isSubmitting?: boolean;
  serverError?: string | null;
  categories?: string[];
}

const DEFAULT_CATEGORIES = [
  "Frontend",
  "Backend",
  "Database",
  "Cloud & DevOps",
  "Tools",
  "Other",
];

export default function SkillFormModal({
  isOpen,
  onClose,
  onSubmit,
  mode,
  initialData = {},
  isSubmitting = false,
  serverError = null,
  categories = DEFAULT_CATEGORIES,
}: SkillFormModalProps) {
  const [name, setName] = useState(initialData.name || "");
  const [category, setCategory] = useState(initialData.category || "Frontend");
  const [customCategory, setCustomCategory] = useState("");
  const [orderIndex, setOrderIndex] = useState<number | undefined>(
    initialData.orderIndex
  );

  const [errors, setErrors] = useState<SkillFormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Reset form when modal opens or initialData changes
  useEffect(() => {
    if (isOpen) {
      const initName = initialData.name || "";
      const initCat = initialData.category || "Frontend";
      setName(initName);
      setOrderIndex(initialData.orderIndex);

      if (categories.includes(initCat)) {
        setCategory(initCat);
        setCustomCategory("");
      } else if (initCat) {
        setCategory("Other");
        setCustomCategory(initCat);
      } else {
        setCategory("Frontend");
        setCustomCategory("");
      }

      setErrors({});
      setTouched({});
    }
  }, [isOpen, initialData, categories]);

  // Escape, focus trap, scroll lock and focus restoration: ModalShell.
  const nameInputRef = useRef<HTMLInputElement>(null);
  const formId = "skill-form-modal-form";

  const validateField = (field: "name" | "category", val: string): string | undefined => {
    if (field === "name") {
      const trimmed = val.trim();
      if (!trimmed) {
        return "Skill name is required";
      }
      if (trimmed.length > 100) {
        return "Skill name cannot exceed 100 characters";
      }
      return undefined;
    }

    if (field === "category") {
      const trimmed = val.trim();
      if (!trimmed) {
        return "Category is required";
      }
      if (trimmed.length > 50) {
        return "Category cannot exceed 50 characters";
      }
      return undefined;
    }

    return undefined;
  };

  const handleBlur = (field: "name" | "category") => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const val = field === "name" ? name : category === "Other" ? customCategory : category;
    const errorMsg = validateField(field, val);
    setErrors((prev) => ({ ...prev, [field]: errorMsg }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const resolvedCategory = category === "Other" ? customCategory.trim() : category.trim();

    const nameError = validateField("name", name);
    const categoryError = validateField("category", resolvedCategory);

    setTouched({ name: true, category: true });
    setErrors({ name: nameError, category: categoryError });

    if (nameError || categoryError) {
      return;
    }

    const payload: SkillFormData = {
      name: name.trim(),
      category: resolvedCategory,
    };

    if (typeof orderIndex === "number" && !isNaN(orderIndex)) {
      payload.orderIndex = orderIndex;
    }

    onSubmit(payload);
  };

  const nameInvalid = Boolean(touched.name && errors.name);
  const categoryInvalid = Boolean(touched.category && errors.category);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      dismissible={!isSubmitting}
      title={mode === "create" ? "Add Custom Skill" : "Edit Skill"}
      description={
        mode === "create"
          ? "Define a custom skill and assign it to a category."
          : "Update the skill name or change its category grouping."
      }
      icon={
        <div className="w-10 h-10 rounded-2xl bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
          <CodeIcon className="w-5 h-5" />
        </div>
      }
      size="md"
      initialFocusRef={nameInputRef}
      data-testid="skill-form-modal"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={buttonClass({ variant: "secondary", size: "md", className: "w-full sm:w-auto" })}
          >
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isSubmitting}
            className={buttonClass({ variant: "primary", size: "md", className: "w-full sm:w-auto" })}
          >
            {isSubmitting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>Saving...</span>
              </>
            ) : (
              <span>{mode === "create" ? "Add Skill" : "Save Changes"}</span>
            )}
          </button>
        </>
      }
    >
      {/* Server Error Alert */}
      {serverError && (
        <div role="alert" className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5">
          <AlertCircleIcon className="w-4 h-4 text-rose-600 mt-0.5 flex-shrink-0" />
          <p className="min-w-0 text-xs font-semibold text-rose-900 leading-relaxed break-words">
            {serverError}
          </p>
        </div>
      )}

      {/* Form (submitted by the footer button via form=) */}
      <form id={formId} onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Skill Name Field */}
        <div>
          <label htmlFor="skill-name-input" className={FIELD_LABEL_CLASS}>
            Skill Name <span className="text-rose-500">*</span>
          </label>
          <input
            ref={nameInputRef}
            id="skill-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => handleBlur("name")}
            placeholder="e.g. GraphQL, Tailwind CSS, Rust..."
            maxLength={100}
            aria-invalid={nameInvalid}
            aria-describedby={nameInvalid ? "skill-name-error" : undefined}
            className={inputClass({ invalid: nameInvalid })}
          />
          {nameInvalid && (
            <p id="skill-name-error" role="alert" className={ERROR_TEXT_CLASS}>{errors.name}</p>
          )}
        </div>

        {/* Category Dropdown */}
        <div>
          <label htmlFor="skill-category-select" className={FIELD_LABEL_CLASS}>
            Category <span className="text-rose-500">*</span>
          </label>
          <select
            id="skill-category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            onBlur={() => handleBlur("category")}
            className={selectClass()}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Custom Category input if 'Other' is selected */}
        {category === "Other" && (
          <div>
            <label htmlFor="skill-custom-category-input" className={FIELD_LABEL_CLASS}>
              Custom Category Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="skill-custom-category-input"
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              onBlur={() => handleBlur("category")}
              placeholder="e.g. Mobile, Machine Learning, Testing..."
              maxLength={50}
              aria-invalid={categoryInvalid}
              aria-describedby={categoryInvalid ? "skill-category-error" : undefined}
              className={inputClass({ invalid: categoryInvalid })}
            />
            {categoryInvalid && (
              <p id="skill-category-error" role="alert" className={ERROR_TEXT_CLASS}>{errors.category}</p>
            )}
          </div>
        )}
      </form>
    </ModalShell>
  );
}
