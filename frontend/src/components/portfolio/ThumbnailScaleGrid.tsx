"use client";

import React, { useEffect, useRef } from "react";

/** Width (px) at which gallery thumbnails render the template before scaling. */
export const THUMBNAIL_DESIGN_WIDTH = 1200;
/** CSS variable holding the measured thumbnail scale. */
export const THUMBNAIL_SCALE_VAR = "--fc-thumb-scale";

/** Scale that fits a design-width render into a thumbnail box (null when unmeasurable). */
export function getThumbnailScale(boxWidth: number, designWidth = THUMBNAIL_DESIGN_WIDTH): number | null {
  if (!(boxWidth > 0) || !(designWidth > 0)) return null;
  return Math.round((boxWidth / designWidth) * 10000) / 10000;
}

export interface ThumbnailScaleGridProps extends React.HTMLAttributes<HTMLDivElement> {
  "data-testid"?: string;
  children?: React.ReactNode;
}

/**
 * Grid for template gallery cards (Phase 15.6).
 *
 * Every card in the grid has the same width, so one ResizeObserver measures
 * the first `[data-thumb-box]` and publishes the fitting scale as a CSS
 * variable on the grid. Thumbnails read it, so a 1200px-wide render always
 * fills its card exactly (no cropping, no gap) at every breakpoint. Writes
 * the variable directly: no React state, no re-render of the live previews.
 */
export function ThumbnailScaleGrid({ children, ...rest }: ThumbnailScaleGridProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = ref.current;
    if (!grid || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const box = grid.querySelector<HTMLElement>("[data-thumb-box]");
      const scale = box ? getThumbnailScale(box.clientWidth) : null;
      if (scale !== null) grid.style.setProperty(THUMBNAIL_SCALE_VAR, String(scale));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} {...rest}>
      {children}
    </div>
  );
}

export default ThumbnailScaleGrid;
