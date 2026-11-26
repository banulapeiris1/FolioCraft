"use client";

import React, { useMemo, useRef } from "react";
import {
  SearchIcon,
  CheckIcon,
  PlusIcon,
  XIcon,
  SparklesIcon,
} from "@/components/portfolio/PortfolioIcons";
import ModalShell from "@/components/ui/ModalShell";
import { buttonClass, cx, FOCUS_RING, inputClass, TOUCH_TARGET } from "@/components/ui/formControls";

export interface CatalogSkill {
  id: string;
  name: string;
  category: string;
  iconKey?: string | null;
}

export interface SkillSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogSkills: CatalogSkill[];
  selectedSkillNames: string[];
  isLoading?: boolean;
  search: string;
  category: string;
  onSearchChange: (search: string) => void;
  onCategoryChange: (category: string) => void;
  onSelectSkill: (skill: CatalogSkill) => void;
  onCustomSkillClick?: () => void;
  categories?: string[];
}

const DEFAULT_CATEGORIES = [
  "All",
  "Frontend",
  "Backend",
  "Database",
  "Cloud & DevOps",
  "Tools",
];

export default function SkillSelectModal({
  isOpen,
  onClose,
  catalogSkills,
  selectedSkillNames,
  isLoading = false,
  search,
  category,
  onSearchChange,
  onCategoryChange,
  onSelectSkill,
  onCustomSkillClick,
  categories = DEFAULT_CATEGORIES,
}: SkillSelectModalProps) {
  // Escape, focus trap, scroll lock and focus restoration: ModalShell.
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Set of selected skill names (case-insensitive) for fast duplicate lookup
  const selectedSet = useMemo(() => {
    return new Set(selectedSkillNames.map((name) => name.trim().toLowerCase()));
  }, [selectedSkillNames]);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Add Skills from Catalog"
      description="Search and click any predefined skill to instantly add it to your portfolio."
      icon={
        <div className="w-10 h-10 rounded-2xl bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
          <SparklesIcon className="w-5 h-5" />
        </div>
      }
      size="xl"
      initialFocusRef={searchInputRef}
      data-testid="skill-select-modal"
      bodyClassName="pt-0 sm:pt-0"
      footerClassName="sm:justify-between"
      footer={
        <>
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            {onCustomSkillClick && (
              <button
                type="button"
                onClick={onCustomSkillClick}
                className={buttonClass({ variant: "secondary", size: "md", className: "w-full sm:w-auto text-[#6e56cf] bg-[#f3f0ff] border-[#dcd3f8] hover:bg-[#ede8fc] hover:text-[#5d46be]" })}
              >
                Add Custom Skill
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={buttonClass({ variant: "secondary", size: "md", className: "w-full sm:w-auto bg-white" })}
            >
              Done
            </button>
          </div>
          <p className="text-xs text-[#64748b] text-center sm:text-left sm:order-first">Want a skill not listed in the catalog?</p>
        </>
      }
    >
      {/* Search + category filters stay pinned while the results scroll */}
      <div className="sticky top-0 z-10 -mx-5 px-5 sm:-mx-8 sm:px-8 pt-4 pb-3 bg-white border-b border-[#f1edf9]">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search skills (e.g. React, PostgreSQL, Docker)..."
            aria-label="Search skills"
            className={inputClass({ withLeadingIcon: true, withTrailingAction: true, className: "[&::-webkit-search-cancel-button]:hidden" })}
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className={cx(
                "absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-xl text-[#64748b] hover:text-[#0f172a] cursor-pointer",
                FOCUS_RING,
                "focus-visible:ring-offset-0"
              )}
              aria-label="Clear search"
            >
              <XIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Pills (scroll sideways on phones) */}
        <div role="group" aria-label="Filter by category" className="mt-3 -mx-1 px-1 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((cat) => {
            const isSelected =
              category === cat || (cat === "All" && (!category || category === "All"));
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onCategoryChange(cat === "All" ? "" : cat)}
                className={cx(
                  "shrink-0 inline-flex items-center px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                  TOUCH_TARGET,
                  FOCUS_RING,
                  "focus-visible:ring-offset-0",
                  isSelected
                    ? "bg-[#6e56cf] text-white shadow-xs"
                    : "bg-[#f8f7fd] text-[#64748b] hover:text-[#0f172a] border border-[#eae6f5] hover:bg-[#f1edf9]"
                )}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog Skills Grid / Results */}
      <div className="pt-4 min-h-[220px]">
        {isLoading ? (
          <div className="py-16 text-center" role="status">
            <div className="w-8 h-8 border-2 border-[#6e56cf]/20 border-t-[#6e56cf] rounded-full animate-spin motion-reduce:animate-none mx-auto mb-3" aria-hidden="true" />
            <p className="text-xs text-[#64748b]">Loading skills catalog...</p>
          </div>
        ) : catalogSkills.length === 0 ? (
          /* Empty State */
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[#dcd3f8] bg-[#faf9fd] my-2">
            <p className="text-sm font-semibold text-[#0f172a] break-words">
              No skills found{search ? ` for "${search}"` : ""}
            </p>
            <p className="text-xs text-[#64748b] mt-1 max-w-sm mx-auto">
              Can&apos;t find what you&apos;re looking for? You can create a custom skill with any name and category.
            </p>
            {onCustomSkillClick && (
              <button
                type="button"
                onClick={onCustomSkillClick}
                className={buttonClass({ variant: "primary", size: "md", className: "mt-4" })}
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add Custom Skill</span>
              </button>
            )}
          </div>
        ) : (
          /* Skill Cards / Chips */
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 py-1">
            {catalogSkills.map((item) => {
              const isAlreadySelected = selectedSet.has(
                item.name.trim().toLowerCase()
              );

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isAlreadySelected}
                  onClick={() => {
                    if (!isAlreadySelected) {
                      onSelectSkill(item);
                    }
                  }}
                  className={cx(
                    "group min-w-0 min-h-14 p-3 rounded-2xl border text-left transition-all flex flex-col justify-between",
                    FOCUS_RING,
                    "focus-visible:ring-offset-0",
                    isAlreadySelected
                      ? "bg-emerald-50/60 border-emerald-200 text-emerald-950 cursor-default opacity-90"
                      : "bg-white hover:bg-[#faf9fd] border-[#eae6f5] hover:border-[#6e56cf] shadow-2xs hover:shadow-xs cursor-pointer active:scale-[0.98] motion-reduce:active:scale-100"
                  )}
                >
                  <div className="flex items-start justify-between gap-1 w-full">
                    <span className="min-w-0 text-sm font-semibold text-[#0f172a] group-hover:text-[#6e56cf] transition-colors line-clamp-1 break-all">
                      {item.name}
                    </span>
                    {isAlreadySelected ? (
                      <span
                        className="inline-flex items-center gap-1 text-xs sm:text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded-md flex-shrink-0"
                        title="Already added to portfolio"
                      >
                        <CheckIcon className="w-3 h-3" />
                        <span>Added</span>
                      </span>
                    ) : (
                      <span className="text-[#64748b] group-hover:text-[#6e56cf] flex-shrink-0 transition-colors" aria-hidden="true">
                        <PlusIcon className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <span className="text-xs sm:text-[10px] text-[#64748b] mt-1 line-clamp-1">
                    {item.category}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
