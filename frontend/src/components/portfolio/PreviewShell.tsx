"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { PortfolioTemplateId } from "@/types/portfolio";
import { PortfolioViewData } from "@/templates/types";
import { AnimatedTemplateRenderer } from "@/templates/TemplateRenderer";
import { MotionRuntime } from "@/templates/motion/MotionRuntime";
import { replayMotion } from "@/templates/motion/revealRuntime";
import { usePrefersReducedMotion } from "@/templates/motion/usePrefersReducedMotion";
import { MOTION_PRESETS, resolveMotionMode } from "@/templates/motion/motionConfig";
import { TEMPLATE_LIST, getTemplateCategoryLabel, getTemplateDefinition } from "@/templates/registry";
import { useDisclosure } from "@/lib/useDisclosure";
import {
  ColumnsIcon,
  MonitorIcon,
  TabletIcon,
  SmartphoneIcon,
  ZoomInIcon,
  ZoomOutIcon,
  RotateCcwIcon,
  Maximize2Icon,
  PlayIcon,
} from "./PortfolioIcons";

export type PreviewDevice = "desktop" | "tablet" | "mobile";

export interface PreviewShellProps {
  data: PortfolioViewData;
  templateId?: PortfolioTemplateId | string | null;
  initialDevice?: PreviewDevice;
  initialZoom?: number;
  showControls?: boolean;
  onDeviceChange?: (device: PreviewDevice) => void;
  onZoomChange?: (zoom: number) => void;
  className?: string;
  portfolioId?: string;
  onTemplateChange?: (templateId: PortfolioTemplateId) => void;
}

export const DEVICE_WIDTHS: Record<PreviewDevice, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "375px",
};

/** Emulated frame widths in px (desktop fills the canvas, so it has none). */
export const DEVICE_FRAME_PX: Record<PreviewDevice, number | null> = {
  desktop: null,
  tablet: 768,
  mobile: 375,
};

/**
 * Phase 15.7: device bezel width in px. It is drawn as a ring outside the
 * frame, so it never narrows the emulated screen.
 */
export const DEVICE_BEZEL_PX = 8;

/**
 * Space the zoom sizer reserves around a device frame so the scaled bezel is
 * never clipped by the canvas. The canvas padding (at least 8px) already
 * holds the bezel up to 100%; above that only the extra is reserved.
 */
export function getBezelReservePx(device: PreviewDevice, zoom: number): number {
  if (!DEVICE_FRAME_PX[device]) return 0;
  return Math.ceil(DEVICE_BEZEL_PX * Math.max(0, zoom - 1));
}

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 1.5;
export const ZOOM_STEP = 0.1;
/** Lowest scale automatic fitting may use (below the manual MIN_ZOOM so a tablet frame still fits a phone). */
export const MIN_AUTO_FIT_ZOOM = 0.25;

/**
 * Phase 15.6: scale that makes an emulated device frame fit the canvas, or
 * null when it already fits (or the device fills the canvas). Never enlarges.
 */
export function getAutoFitZoom(device: PreviewDevice, canvasWidth: number | null): number | null {
  const frame = DEVICE_FRAME_PX[device];
  if (!frame || !canvasWidth || canvasWidth <= 0 || canvasWidth >= frame) return null;
  return Math.max(MIN_AUTO_FIT_ZOOM, Math.floor((canvasWidth / frame) * 100) / 100);
}

// Phase 15.6: toolbar controls get 44px targets on touch screens; desktop sizes are unchanged.
const TOUCH = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-1";

/**
 * PreviewShell — Responsive preview wrapper with device viewport emulation
 * and zoom/fit controls for FolioCraft portfolio templates.
 *
 * Requirements:
 * - Accurately emulates Desktop, Tablet (768px), and Mobile (375px) viewports.
 * - Zoom in/out within [0.5, 1.5] scale limits without altering portfolio data.
 * - Fits to width dynamically when requested.
 * - Contained scrolling to protect editor scroll positions.
 * - Accessible controls (role="toolbar", aria-pressed, descriptive labels).
 *
 * Phase 15.6:
 * - The toolbar adapts to the shell's own width (container queries), so it
 *   stays one row in the narrow editor split and on phones; below ~670px the
 *   zoom controls move into a "View options" popover.
 * - A Tablet/Mobile frame wider than the canvas is scaled down automatically
 *   until the user zooms by hand; choosing a device turns auto-fit back on.
 * - The canvas is the only scroll container, so a template's sticky nav
 *   sticks inside the preview as it does on the live site.
 */
export function PreviewShell({
  data,
  templateId,
  initialDevice = "desktop",
  initialZoom = 1.0,
  showControls = true,
  onDeviceChange,
  onZoomChange,
  className = "",
  onTemplateChange,
}: PreviewShellProps): React.JSX.Element {
  const [device, setDevice] = useState<PreviewDevice>(initialDevice);
  const [zoom, setZoom] = useState<number>(initialZoom);
  const [isFitToWidth, setIsFitToWidth] = useState<boolean>(false);
  // Automatic fitting stays on until the user zooms by hand.
  const [autoFit, setAutoFit] = useState<boolean>(initialZoom === 1.0);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomMenu = useDisclosure<HTMLButtonElement, HTMLDivElement>();
  const { triggerRef: zoomTriggerRef, panelRef: zoomPanelRef } = zoomMenu;

  const activeTemplate = (templateId || data.template || "modern") as PortfolioTemplateId;

  // Phase 14: the preview renders data.animationStyle (the unsaved editor
  // selection), so switching styles updates it live with no remount.
  const contentRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const motionLabel = MOTION_PRESETS[resolveMotionMode(data.animationStyle, activeTemplate)].label;

  // Replays entrance + scroll reveals from the top of the preview. Touches
  // only runtime DOM attributes: no portfolio data, no save, no remount.
  const handleReplay = useCallback(() => {
    const content = contentRef.current;
    const scope = content?.querySelector<HTMLElement>("[data-motion]");
    if (!content || !scope) return;
    content.scrollTop = 0;
    if (containerRef.current) containerRef.current.scrollTop = 0;
    replayMotion(scope);
  }, []);

  // Handle device change
  const handleDeviceSelect = useCallback(
    (newDevice: PreviewDevice) => {
      setDevice(newDevice);
      setIsFitToWidth(false);
      setAutoFit(true);
      onDeviceChange?.(newDevice);
    },
    [onDeviceChange]
  );

  // Measure the canvas (inner width, excluding padding) and the unscaled frame.
  // A CSS transform does not change layout size, so the frame is wrapped in a
  // sizer that takes the zoomed size; this keeps scroll extents correct and
  // prevents zoomed content from being clipped off the left edge.
  const frameRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState<number | null>(null);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const canvas = containerRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame || typeof ResizeObserver === "undefined") return;

    const measure = () => {
      const style = window.getComputedStyle(canvas);
      const inner =
        canvas.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setCanvasWidth(inner > 0 ? Math.floor(inner) : null);
      setFrameSize({ w: frame.offsetWidth, h: frame.offsetHeight });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const autoZoom = autoFit && !isFitToWidth ? getAutoFitZoom(device, canvasWidth) : null;
  const effectiveZoom = autoZoom ?? zoom;
  const isZoomed = effectiveZoom !== 1.0;
  const bezelReserve = getBezelReservePx(device, effectiveZoom);
  // Desktop fills the canvas; pin that width so zooming scales it instead of re-flowing it.
  const desktopFrameWidth = device === "desktop" && canvasWidth ? canvasWidth : undefined;

  // Zoom helpers (manual zoom starts from what is on screen and ends auto-fit)
  const handleZoomIn = useCallback(() => {
    setIsFitToWidth(false);
    setAutoFit(false);
    const next = Math.min(MAX_ZOOM, Math.round((effectiveZoom + ZOOM_STEP) * 10) / 10);
    setZoom(next);
    onZoomChange?.(next);
  }, [effectiveZoom, onZoomChange]);

  const handleZoomOut = useCallback(() => {
    setIsFitToWidth(false);
    setAutoFit(false);
    const next = Math.max(MIN_ZOOM, Math.round((effectiveZoom - ZOOM_STEP) * 10) / 10);
    setZoom(next);
    onZoomChange?.(next);
  }, [effectiveZoom, onZoomChange]);

  const handleResetZoom = useCallback(() => {
    setIsFitToWidth(false);
    setAutoFit(false);
    setZoom(1.0);
    onZoomChange?.(1.0);
  }, [onZoomChange]);

  // Fit to container width calculation
  const handleFitToWidth = useCallback(() => {
    if (!containerRef.current) return;
    const style = window.getComputedStyle(containerRef.current);
    const availableWidth =
      containerRef.current.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
    const targetWidth =
      device === "mobile" ? 375 : device === "tablet" ? 768 : availableWidth;

    if (availableWidth > 0 && targetWidth > 0) {
      const calculatedScale = Math.min(1.0, Math.max(MIN_ZOOM, availableWidth / targetWidth));
      const rounded = Math.round(calculatedScale * 100) / 100;
      setZoom(rounded);
      setIsFitToWidth(true);
      onZoomChange?.(rounded);
    }
  }, [device, onZoomChange]);

  // Recalculate fit on resize if fit mode is active
  useEffect(() => {
    if (!isFitToWidth) return;
    const handleResize = () => {
      handleFitToWidth();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isFitToWidth, handleFitToWidth]);

  const zoomPercent = `${Math.round(effectiveZoom * 100)}%`;
  const deviceButtonClass = (active: boolean) =>
    `inline-flex items-center justify-center gap-1.5 px-2.5 py-1 min-h-7 rounded-lg font-medium transition-all cursor-pointer ${TOUCH} ${FOCUS} ${
      active
        ? "bg-white text-[#6e56cf] shadow-xs font-semibold"
        : "text-[#64748b] hover:text-[#0f172a]"
    }`;
  const iconButtonClass = `inline-flex items-center justify-center p-1.5 rounded-lg text-[#64748b] hover:text-[#0f172a] hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all ${TOUCH} ${FOCUS}`;
  const toggleClass = (active: boolean) =>
    `inline-flex items-center justify-center p-1.5 rounded-xl border transition-all cursor-pointer ${TOUCH} ${FOCUS} ${
      active
        ? "border-[#dcd3f8] bg-[#f3f0ff] text-[#6e56cf]"
        : "border-[#eae6f5] bg-white text-[#64748b] hover:text-[#0f172a]"
    }`;

  return (
    <div
      data-testid="preview-shell"
      className={`flex flex-col bg-slate-900/5 rounded-2xl border border-[#eae6f5] overflow-hidden ${className}`}
    >
      {/* Shell Controls Toolbar: one row at every width, laid out by its own width. */}
      {showControls && (
        <header
          role="toolbar"
          aria-label="Preview display controls"
          className="@container/toolbar relative z-20 flex items-center gap-1.5 @md/toolbar:gap-2 px-2.5 @md/toolbar:px-4 py-2 bg-white border-b border-[#eae6f5] select-none text-xs"
        >
          {/* Left: Status & Active Template */}
          <div className="hidden @lg/toolbar:flex items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f3f0ff] border border-[#dcd3f8] font-semibold text-[#6e56cf] whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" />
              <span>Live Preview</span>
            </div>

            <div className="hidden @5xl/toolbar:flex items-center gap-1.5 text-[#64748b]">
              <span className="font-medium">Template:</span>
              <span className="font-semibold text-[#0f172a] capitalize">
                {activeTemplate}
              </span>
            </div>
          </div>

          {/* Device Viewport Switcher */}
          <div
            data-testid="device-controls"
            role="group"
            aria-label="Preview device"
            className="flex shrink-0 items-center gap-0.5 @md/toolbar:gap-1 bg-[#f8f7fd] p-1 pointer-coarse:p-0.5 rounded-xl border border-[#eae6f5]"
          >
            <button
              type="button"
              data-testid="device-btn-desktop"
              aria-label="Desktop viewport"
              aria-pressed={device === "desktop"}
              onClick={() => handleDeviceSelect("desktop")}
              className={deviceButtonClass(device === "desktop")}
            >
              <MonitorIcon className="w-3.5 h-3.5" />
              <span className="hidden @4xl/toolbar:inline">Desktop</span>
            </button>

            <button
              type="button"
              data-testid="device-btn-tablet"
              aria-label="Tablet viewport (768px)"
              aria-pressed={device === "tablet"}
              onClick={() => handleDeviceSelect("tablet")}
              className={deviceButtonClass(device === "tablet")}
            >
              <TabletIcon className="w-3.5 h-3.5" />
              <span className="hidden @4xl/toolbar:inline">Tablet</span>
            </button>

            <button
              type="button"
              data-testid="device-btn-mobile"
              aria-label="Mobile viewport (375px)"
              aria-pressed={device === "mobile"}
              onClick={() => handleDeviceSelect("mobile")}
              className={deviceButtonClass(device === "mobile")}
            >
              <SmartphoneIcon className="w-3.5 h-3.5" />
              <span className="hidden @4xl/toolbar:inline">Mobile</span>
            </button>
          </div>

          {/* Right: Zoom & Fit (inline when wide, a popover when narrow), Replay, Template */}
          <div className="ml-auto flex items-center gap-1.5 @md/toolbar:gap-2 min-w-0">
            {/* Not positioned: the popover anchors to the toolbar's right edge so it never leaves the screen. */}
            <div className="flex items-center">
              <button
                type="button"
                ref={zoomTriggerRef}
                {...zoomMenu.triggerProps}
                data-testid="zoom-menu-toggle"
                aria-label={`View options (zoom ${zoomPercent})`}
                className={`@2xl/toolbar:hidden ${toggleClass(zoomMenu.isOpen)} gap-1 px-2`}
              >
                <ZoomInIcon className="w-3.5 h-3.5" />
                <span className="hidden @sm/toolbar:inline font-mono text-[11px] font-semibold">{zoomPercent}</span>
              </button>

              <div
                ref={zoomPanelRef}
                id={zoomMenu.panelProps.id}
                data-testid="zoom-controls"
                role="group"
                aria-label="Zoom controls"
                className={`${zoomMenu.isOpen ? "flex" : "hidden"} absolute right-2 top-full mt-1 z-30 rounded-xl border border-[#eae6f5] bg-white shadow-lg p-1.5 @2xl/toolbar:flex @2xl/toolbar:static @2xl/toolbar:mt-0 @2xl/toolbar:border-0 @2xl/toolbar:bg-transparent @2xl/toolbar:shadow-none @2xl/toolbar:p-0 items-center gap-1.5`}
              >
                <div className="flex items-center bg-[#f8f7fd] rounded-xl border border-[#eae6f5] p-0.5">
                  <button
                    type="button"
                    data-testid="zoom-out-btn"
                    aria-label="Zoom out"
                    disabled={effectiveZoom <= MIN_ZOOM}
                    onClick={handleZoomOut}
                    className={iconButtonClass}
                  >
                    <ZoomOutIcon className="w-3.5 h-3.5" />
                  </button>

                  <span
                    data-testid="zoom-value-label"
                    title={autoZoom !== null ? "Scaled automatically to fit the preview" : undefined}
                    className="px-2 font-mono text-[11px] font-semibold text-[#475569] min-w-[42px] text-center"
                  >
                    {zoomPercent}
                  </span>

                  <button
                    type="button"
                    data-testid="zoom-in-btn"
                    aria-label="Zoom in"
                    disabled={effectiveZoom >= MAX_ZOOM}
                    onClick={handleZoomIn}
                    className={iconButtonClass}
                  >
                    <ZoomInIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="zoom-reset-btn"
                  aria-label="Reset zoom"
                  title="Reset Zoom (100%)"
                  onClick={handleResetZoom}
                  className={toggleClass(effectiveZoom === 1.0 && !isFitToWidth)}
                >
                  <RotateCcwIcon className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="zoom-fit-btn"
                  aria-label="Fit to width"
                  title="Fit to Width"
                  onClick={handleFitToWidth}
                  className={toggleClass(isFitToWidth || autoZoom !== null)}
                >
                  <Maximize2Icon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Phase 14: replay entrance + scroll-reveal animations (never saves anything) */}
            <button
              type="button"
              data-testid="replay-animations-btn"
              aria-label={
                reducedMotion
                  ? "Replay animations (unavailable: reduced motion is on)"
                  : `Replay ${motionLabel} animations`
              }
              title={
                reducedMotion
                  ? "Your device asks for reduced motion, so animations are not replayed."
                  : `Replay animations (${motionLabel})`
              }
              disabled={reducedMotion}
              onClick={handleReplay}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#eae6f5] bg-white text-[11px] font-semibold text-[#475569] hover:text-[#6e56cf] hover:border-[#dcd3f8] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-[#475569] disabled:hover:border-[#eae6f5] cursor-pointer transition-colors ${TOUCH} ${FOCUS}`}
            >
              <PlayIcon className="w-3.5 h-3.5" />
              <span className="hidden @2xl/toolbar:inline">Replay</span>
            </button>

            {onTemplateChange && (              // Phase 13: nine templates no longer fit inline, so the switcher is a
              // compact native disclosure. Options come from the registry; keyed by
              // the active template so the menu closes after a selection.
              <details
                key={activeTemplate}
                data-testid="preview-template-switcher"
                className="relative min-w-0 border-l border-[#eae6f5] pl-1.5 @md/toolbar:pl-2"
              >
                <summary
                  className={`list-none [&::-webkit-details-marker]:hidden inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#eae6f5] bg-white text-[11px] font-semibold text-[#475569] hover:text-[#0f172a] hover:border-[#dcd3f8] cursor-pointer ${TOUCH} ${FOCUS}`}
                  aria-label={`Change preview template (current: ${getTemplateDefinition(activeTemplate).meta.name})`}
                >
                  <ColumnsIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden @xl/toolbar:inline max-w-[9rem] truncate">{getTemplateDefinition(activeTemplate).meta.name}</span>
                </summary>
                <div
                  role="group"
                  aria-label="Preview template"
                  className="absolute right-0 top-full mt-2 z-30 w-60 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto overscroll-contain rounded-xl border border-[#eae6f5] bg-white shadow-lg p-1.5 flex flex-col gap-0.5"
                >
                  {TEMPLATE_LIST.map(({ meta }) => {
                    const isActive = activeTemplate === meta.id;
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        aria-label={`Use ${meta.id} template`}
                        aria-pressed={isActive}
                        onClick={() => onTemplateChange(meta.id)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 pointer-coarse:min-h-11 rounded-lg text-left text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] ${
                          isActive
                            ? "bg-[#6e56cf] text-white font-bold"
                            : "text-[#475569] hover:bg-[#f3f0ff] hover:text-[#0f172a]"
                        }`}
                      >
                        <span className="truncate">{meta.name}</span>
                        <span className={`text-[10px] font-medium flex-shrink-0 ${isActive ? "text-white/80" : "text-[#94a3b8]"}`}>
                          {getTemplateCategoryLabel(meta.category)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </details>
            )}
          </div>
        </header>
      )}

      {/* Viewport Canvas Area: the preview's only scroll container */}
      <div
        ref={containerRef}
        data-testid="preview-viewport-canvas"
        // isolate: the template's own z-indexes (sticky navs, overlays) stay
        // below the toolbar popovers instead of competing with them.
        className="relative isolate flex-1 min-h-[320px] overflow-auto overscroll-contain p-2 sm:p-4 xl:p-6 bg-[#f1edf9]/50"
      >
        {/* Phase 15.7: for device frames the sizer wraps the frame (w-fit), so a
            frame wider than the canvas still gets the canvas padding past its
            right edge and its ring bezel is not clipped. */}
        <div
          data-testid="preview-zoom-sizer"
          className={`mx-auto shrink-0 ${DEVICE_FRAME_PX[device] ? "w-fit" : ""}`}
          style={
            isZoomed && frameSize
              ? {
                  width: frameSize.w * effectiveZoom + 2 * bezelReserve,
                  height: frameSize.h * effectiveZoom + 2 * bezelReserve,
                  padding: bezelReserve || undefined,
                }
              : undefined
          }
        >
        <div
          ref={frameRef}
          data-testid="preview-device-frame"
          data-device={device}
          className={`flex flex-col shrink-0 ${
            isZoomed ? "" : "mx-auto"
          } ${
            device === "desktop"
              ? "w-full max-w-full bg-white rounded-xl shadow-sm border border-[#eae6f5]"
              : device === "tablet"
              ? "w-[768px] min-h-[1024px] bg-white rounded-3xl ring-8 ring-slate-800 shadow-2xl overflow-clip"
              : "w-[375px] min-h-[720px] bg-white rounded-[36px] ring-8 ring-slate-900 shadow-2xl overflow-clip relative"
          }`}
          // Phase 15.7: the bezel is a ring (box-shadow), not a border, so the
          // emulated screen is the full 768px/375px wide and container-query
          // templates get the real tablet/phone layout.
          style={{
            width: desktopFrameWidth,
            maxWidth: desktopFrameWidth ? "none" : undefined,
            transform: isZoomed ? `scale(${effectiveZoom})` : undefined,
            transformOrigin: "top left",
          }}
        >
          {/* Mobile Notch Bar */}
          {device === "mobile" && (
            <div
              data-testid="mobile-notch-indicator"
              className="w-full bg-slate-900 h-6 flex items-center justify-center shrink-0 z-10"
              aria-hidden="true"
            >
              <div className="w-24 h-3.5 bg-black rounded-b-xl" />
            </div>
          )}

          {/* Tablet Speaker Notch */}
          {device === "tablet" && (
            <div
              data-testid="tablet-speaker-indicator"
              className="w-full bg-slate-800 h-4 flex items-center justify-center shrink-0 z-10"
              aria-hidden="true"
            >
              <div className="w-12 h-1 bg-slate-600 rounded-full" />
            </div>
          )}

          {/* Actual Rendered Template Inside Device Frame. Clips sideways only:
              a scroll container here would stop the template's sticky nav. */}
          <div
            ref={contentRef}
            data-testid="preview-content-scrollable"
            className="flex-1 w-full overflow-x-clip bg-white"
          >
            <AnimatedTemplateRenderer templateId={activeTemplate} data={data} />
            <MotionRuntime />
          </div>

          {/* Mobile Home Indicator */}
          {device === "mobile" && (
            <div
              className="w-full bg-white h-5 flex items-center justify-center shrink-0 pb-1"
              aria-hidden="true"
            >
              <div className="w-32 h-1 bg-slate-300 rounded-full" />
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

export default PreviewShell;
