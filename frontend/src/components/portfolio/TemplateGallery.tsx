"use client";

import React from "react";
import Link from "next/link";
import { PortfolioTemplateId } from "@/types/portfolio";
import { PortfolioViewData } from "@/templates/types";
import {
  TEMPLATE_LIST,
  TemplateDefinition,
  getTemplateCategoryLabel,
  isValidTemplateId,
} from "@/templates/registry";
import { AnimatedTemplateRenderer } from "@/templates/TemplateRenderer";
import { ThumbnailScaleGrid } from "./ThumbnailScaleGrid";
import {
  CheckCircleIcon,
  EyeIcon,
  SparklesIcon,
} from "./PortfolioIcons";

export interface TemplateGalleryProps {
  currentTemplate?: PortfolioTemplateId | string | null;
  portfolioData: PortfolioViewData;
  portfolioId?: string;
  onSelectTemplate: (templateId: PortfolioTemplateId) => Promise<void> | void;
  isSaving?: boolean;
  savingTemplateId?: PortfolioTemplateId | null;
  templates?: TemplateDefinition[];
  className?: string;
}

/**
 * TemplateGallery — Discover, visually preview, and select portfolio presentation themes.
 *
 * Single Source of Truth:
 * Consumes TEMPLATE_LIST from the template registry by default. When new templates
 * are added to the registry, they automatically appear in this gallery without code changes.
 *
 * Real Data Previews:
 * Renders miniature live previews of the user's actual portfolio content using TemplateRenderer.
 */
export function TemplateGallery({
  currentTemplate,
  portfolioData,
  portfolioId,
  onSelectTemplate,
  isSaving = false,
  savingTemplateId = null,
  templates = TEMPLATE_LIST,
  className = "",
}: TemplateGalleryProps): React.JSX.Element {
  // Normalize current template ID with fallback
  const activeTemplateId: PortfolioTemplateId = isValidTemplateId(currentTemplate)
    ? currentTemplate
    : "modern";

  // Phase 15.6: two columns from 640px and three from 1280px; thumbnails are
  // scaled from the measured card width (ThumbnailScaleGrid), never cropped.
  return (
    <ThumbnailScaleGrid
      data-testid="template-gallery"
      className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6 lg:gap-8 ${className}`}
    >
      {templates.map(({ meta }) => {
        const isCurrent = activeTemplateId === meta.id;
        const isCurrentlySaving = isSaving && savingTemplateId === meta.id;
        const previewUrl = `/portfolio/templates/${meta.id}${
          portfolioId ? `?id=${encodeURIComponent(portfolioId)}` : ""
        }`;

        return (
          <article
            key={meta.id}
            data-testid={`template-card-${meta.id}`}
            aria-current={isCurrent ? "true" : undefined}
            className={`flex flex-col min-w-0 bg-white rounded-2xl border-2 transition-all duration-200 motion-reduce:transition-none overflow-hidden shadow-xs hover:shadow-md ${
              isCurrent
                ? "border-[#6e56cf] ring-2 ring-[#6e56cf]/20 shadow-[#6e56cf]/10"
                : "border-[#eae6f5] hover:border-[#dcd3f8]"
            }`}
          >
            {/* Visual Live Preview Container */}
            {/* content-visibility lets the browser skip rendering off-screen live previews (Phase 13: 9 templates). */}
            {/* Phase 15.6: a 3:2 box showing the top 1200x800px of the template, scaled to the card width. */}
            <div
              data-thumb-box=""
              className="relative w-full aspect-[3/2] bg-slate-50 border-b border-slate-100 overflow-hidden select-none group [content-visibility:auto] [contain-intrinsic-size:auto_16rem]"
            >
              {/* Scaled Rendered Template Preview: inert, so none of its links or
                  buttons can take focus or clicks (aria-hidden alone does not). */}
              <div
                className="absolute top-0 left-0 w-[1200px] h-[800px] pointer-events-none origin-top-left [transform:scale(var(--fc-thumb-scale,0.27))]"
                tabIndex={-1}
                aria-hidden="true"
                inert
              >
                {/* Phase 14: thumbnails are always static ("none"): no entrance,
                    reveal or hover motion inside the scaled preview. */}
                <AnimatedTemplateRenderer templateId={meta.id} data={portfolioData} animationStyle="none" />
              </div>

              {/* Bottom Subtle Gradient Fade */}
              <div
                className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white/95 via-white/50 to-transparent pointer-events-none"
                aria-hidden="true"
              />

              {/* Badges Overlay */}
              <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                {isCurrent ? (
                  <span
                    data-testid={`current-badge-${meta.id}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tracking-wide bg-[#6e56cf] text-white shadow-xs whitespace-nowrap"
                  >
                    <CheckCircleIcon className="w-3.5 h-3.5" />
                    <span>Current Template</span>
                  </span>
                ) : (
                  <span />
                )}

                {meta.badge && !isCurrent && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs sm:text-[10px] font-bold uppercase tracking-wider bg-slate-900/80 text-white backdrop-blur-xs shadow-xs">
                    <SparklesIcon className="w-3 h-3 text-amber-300" />
                    <span>{meta.badge}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Template Information */}
            <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h3 className="text-base sm:text-lg font-bold text-[#0f172a] tracking-tight break-words">
                    {meta.name}
                  </h3>
                  <span className="text-xs font-mono text-[#94a3b8] flex-shrink-0 pt-1">
                    {meta.id}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed line-clamp-2 break-words">
                  {meta.description}
                </p>
                {meta.category && (
                  <span
                    data-testid={`template-category-${meta.id}`}
                    className="mt-3 inline-block px-2 py-0.5 rounded-full text-xs sm:text-[10px] font-semibold uppercase tracking-wider bg-[#f3f0ff] text-[#6e56cf]"
                  >
                    {getTemplateCategoryLabel(meta.category)}
                  </span>
                )}
              </div>

              {/* Card Actions Footer */}
              <div className="mt-4 sm:mt-5 pt-4 border-t border-[#f1edf9] flex flex-wrap items-stretch gap-2.5">
                <Link
                  href={previewUrl}
                  data-testid={`preview-btn-${meta.id}`}
                  aria-label={`Preview ${meta.name} template with full viewport`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#475569] bg-[#f8f7fd] hover:bg-[#ede9f8] hover:text-[#0f172a] border border-[#eae6f5] hover:border-[#dcd3f8] transition-all cursor-pointer active:scale-[0.98] motion-reduce:active:scale-100 min-h-[42px] pointer-coarse:min-h-11 min-w-[7.5rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
                >
                  <EyeIcon className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </Link>

                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    aria-label={`${meta.name} is currently selected`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 cursor-default min-h-[42px] pointer-coarse:min-h-11 min-w-[7.5rem]"
                  >
                    <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Selected</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSaving}
                    data-testid={`use-template-btn-${meta.id}`}
                    aria-label={`Use ${meta.name} template`}
                    onClick={() => onSelectTemplate(meta.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#6e56cf] hover:bg-[#5d46be] shadow-sm shadow-[#6e56cf]/25 hover:shadow-md hover:shadow-[#6e56cf]/35 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] motion-reduce:active:scale-100 min-h-[42px] pointer-coarse:min-h-11 min-w-[7.5rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
                  >
                    {isCurrentlySaving && (
                      <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    )}
                    <span>{isCurrentlySaving ? "Applying..." : "Use Template"}</span>
                  </button>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </ThumbnailScaleGrid>
  );
}

export default TemplateGallery;
