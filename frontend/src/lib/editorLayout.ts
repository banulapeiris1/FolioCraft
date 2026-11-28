/**
 * Portfolio editor layout model (Phase 15.5).
 *
 * One model replaces the two overlapping controls the editor used to have
 * (a desktop Split/Editor/Preview group shown from md, and an Editor/Preview
 * switcher shown below lg, which disagreed between 768 and 1023px):
 *
 * - Below lg (< 1024px) there is room for one panel: the Editor / Preview
 *   switcher (`mobileView`) decides which one shows. The desktop layout mode
 *   is ignored there.
 * - From lg the Split / Editor / Preview group (`layoutMode`) decides; the
 *   phone switcher is hidden.
 *
 * Both choices are kept independently, so resizing never loses either one.
 * The preview is rendered once and only shown/hidden, so switching never
 * remounts the template (no replayed entrance animations, no lost scroll).
 *
 * Pure functions only (no React), so the rules are unit-testable.
 */

export type EditorLayoutMode = "split" | "editor" | "preview";
export type EditorMobileView = "editor" | "preview";
export type EditorTabKey = "profile" | "projects" | "skills" | "experience" | "cv";

export const EDITOR_TABS: ReadonlyArray<{ key: EditorTabKey; label: string }> = [
  { key: "profile", label: "Portfolio Profile" },
  { key: "projects", label: "Projects" },
  { key: "skills", label: "Skills" },
  { key: "experience", label: "Experience" },
  { key: "cv", label: "CV Import" },
];

export const editorTabId = (key: EditorTabKey) => `editor-tab-${key}`;
export const EDITOR_TABPANEL_ID = "editor-tabpanel";

/**
 * WAI-ARIA tabs keyboard model (automatic activation): ArrowRight/ArrowLeft
 * wrap, Home/End jump. Returns the next index, or null for other keys.
 */
export function getNextTabIndex(current: number, key: string, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export interface EditorPanelClasses {
  /** Wrapper around both panels. */
  container: string;
  /** Editor panel (forms). */
  editor: string;
  /** Preview panel (PreviewShell section). */
  preview: string;
  /** PreviewShell height rules. */
  previewShell: string;
  /** <main> max width. */
  main: string;
}

/** Literal class strings (Tailwind needs them verbatim). */
export function getEditorPanelClasses(layoutMode: EditorLayoutMode, mobileView: EditorMobileView): EditorPanelClasses {
  const showEditorMobile = mobileView === "editor";
  const editorDesktop = layoutMode === "preview" ? "lg:hidden" : "lg:block";
  const previewDesktop = layoutMode === "editor" ? "lg:hidden" : "lg:block";

  return {
    container: layoutMode === "split" ? "flex flex-col lg:flex-row items-start gap-8" : "flex flex-col gap-8",
    editor: [
      "w-full min-w-0",
      showEditorMobile ? "block" : "hidden",
      editorDesktop,
      layoutMode === "split" ? "lg:w-[48%] xl:w-[45%] lg:shrink-0" : "",
    ]
      .filter(Boolean)
      .join(" "),
    preview: [
      "w-full min-w-0",
      showEditorMobile ? "hidden" : "block",
      previewDesktop,
      layoutMode === "split" ? "lg:w-[52%] xl:w-[55%] lg:sticky lg:top-20" : "",
    ]
      .filter(Boolean)
      .join(" "),
    // Phase 15.6: the shell always has a viewport-bounded height, so the canvas
    // scrolls inside it and a template's sticky nav sticks within the preview.
    previewShell: [
      "h-[calc(100dvh-11rem)] min-h-[420px]",
      layoutMode === "split" ? "lg:h-[calc(100dvh-7rem)]" : "lg:h-[calc(100dvh-8rem)] lg:min-h-[560px]",
    ].join(" "),
    main: layoutMode === "split" ? "max-w-[1720px]" : layoutMode === "preview" ? "max-w-6xl" : "max-w-4xl",
  };
}
