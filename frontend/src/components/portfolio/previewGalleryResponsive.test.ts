import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mapDraftToPortfolioViewData } from "@/templates/types";
import {
  PreviewShell,
  getAutoFitZoom,
  DEVICE_FRAME_PX,
  MIN_AUTO_FIT_ZOOM,
} from "@/components/portfolio/PreviewShell";
import { TemplateGallery } from "@/components/portfolio/TemplateGallery";
import { TemplateCategoryFilter } from "@/components/portfolio/TemplateCategoryFilter";
import { ThumbnailScaleGrid, getThumbnailScale, THUMBNAIL_DESIGN_WIDTH } from "@/components/portfolio/ThumbnailScaleGrid";
import { getEditorPanelClasses } from "@/lib/editorLayout";
import { TEMPLATE_LIST } from "@/templates/registry";
import { getSiteTheme } from "@/templates/site/siteThemes";
import { SiteNav } from "@/templates/site/SiteNav";

/**
 * Phase 15.6: preview system, template gallery and full-page preview.
 * Class names that only appear in this file are built at runtime so Tailwind
 * (which scans test files) never ships them as CSS.
 */
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), "src", rel), "utf8");
const data = mapDraftToPortfolioViewData(
  { name: "Ada Lovelace", title: "Engineer", username: "ada", template: "modern", email: "ada@example.com" },
  { projects: [], skills: [], experiences: [] }
);
const shell = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(React.createElement(PreviewShell, { data, ...props }));
const tagWith = (html: string, marker: string) => html.match(new RegExp(`<[a-z]+[^>]*${marker}[^>]*>`))?.[0] ?? "";
const TOUCH = ["pointer", "coarse:min-h-11"].join("-");

test("Phase 15.6: PreviewShell auto-fit", async (t) => {
  await t.test("desktop fills the canvas and is never auto-scaled", () => {
    assert.equal(DEVICE_FRAME_PX.desktop, null);
    assert.equal(getAutoFitZoom("desktop", 200), null);
  });

  await t.test("tablet/mobile frames wider than the canvas scale down (floored, never enlarged)", () => {
    assert.equal(getAutoFitZoom("mobile", 302), 0.8);
    assert.equal(getAutoFitZoom("tablet", 302), 0.39);
    assert.equal(getAutoFitZoom("tablet", 676), 0.88);
    assert.equal(getAutoFitZoom("mobile", 375), null, "exact fit needs no scaling");
    assert.equal(getAutoFitZoom("mobile", 1200), null, "never enlarges");
    assert.equal(getAutoFitZoom("tablet", 60), MIN_AUTO_FIT_ZOOM, "clamped to the auto-fit floor");
    assert.equal(getAutoFitZoom("mobile", null), null, "unmeasured canvas (SSR) stays unscaled");
  });

  await t.test("an explicit initial zoom is honoured (auto-fit only starts from 100%)", () => {
    const html = shell({ initialZoom: 1.2, initialDevice: "mobile" });
    assert.ok(html.includes("scale(1.2)"));
    assert.ok(html.includes(">120%<"));
  });
});

test("Phase 15.6: PreviewShell toolbar and frame", async (t) => {
  const html = shell({ onTemplateChange: () => {} });

  await t.test("toolbar lays out from its own width and keeps every control", () => {
    const bar = tagWith(html, 'role="toolbar"');
    assert.ok(bar.includes("@container/toolbar"), bar);
    assert.ok(!bar.includes("flex-wrap"), "one row, no wrapping");
    for (const id of ["device-btn-desktop", "device-btn-tablet", "device-btn-mobile", "zoom-in-btn", "zoom-out-btn", "zoom-reset-btn", "zoom-fit-btn", "replay-animations-btn", "preview-template-switcher"]) {
      assert.ok(html.includes(`data-testid="${id}"`), id);
    }
  });

  await t.test("narrow toolbars move zoom into a disclosure popover wired to the zoom group", () => {
    const toggle = tagWith(html, 'data-testid="zoom-menu-toggle"');
    assert.match(toggle, /aria-expanded="false"/);
    const controls = toggle.match(/aria-controls="([^"]+)"/)?.[1];
    assert.ok(controls, "toggle controls the zoom group");
    const group = tagWith(html, 'data-testid="zoom-controls"');
    assert.ok(group.includes(`id="${controls}"`), "aria-controls points at the zoom group");
    assert.match(group, /role="group"/);
    assert.match(group, /aria-label="Zoom controls"/);
    assert.ok(!/\shidden=""/.test(group), "no hidden attribute: the group is inline on wide toolbars");
    assert.match(toggle, /aria-label="View options \(zoom 100%\)"/);
  });

  await t.test("device and toolbar buttons get 44px touch targets; the device group is labelled", () => {
    for (const id of ["device-btn-mobile", "zoom-in-btn", "zoom-menu-toggle", "replay-animations-btn"]) {
      assert.ok(tagWith(html, `data-testid="${id}"`).includes(TOUCH), id);
    }
    assert.match(tagWith(html, 'data-testid="device-controls"'), /aria-label="Preview device"/);
  });

  await t.test("the canvas is the only scroll container, so template sticky navs work", () => {
    const content = tagWith(html, 'data-testid="preview-content-scrollable"');
    assert.ok(!content.includes(["overflow", "y", "auto"].join("-")), content);
    assert.ok(content.includes("overflow-x-clip"));
    for (const device of ["tablet", "mobile"]) {
      const frame = tagWith(shell({ initialDevice: device }), 'data-testid="preview-device-frame"');
      assert.ok(frame.includes("overflow-clip") && !frame.includes("overflow-hidden"), device);
    }
    const canvas = tagWith(html, 'data-testid="preview-viewport-canvas"');
    assert.match(canvas, /overflow-auto/);
    assert.match(canvas, /\bisolate\b/, "template z-indexes stay below the toolbar popovers");
  });

  await t.test("the live indicator pulse stops under reduced motion", () => {
    assert.ok(html.includes("animate-pulse motion-reduce:animate-none"));
  });
});

test("Phase 15.6: preview shells are height-bounded where they are used", async (t) => {
  await t.test("editor: every layout mode bounds the shell height", () => {
    for (const mode of ["split", "editor", "preview"] as const) {
      assert.match(getEditorPanelClasses(mode, "preview").previewShell, /^h-\[calc\(100dvh-[\d.]+rem\)\]/, mode);
    }
    assert.match(getEditorPanelClasses("split", "editor").previewShell, /lg:h-\[calc\(100dvh-7rem\)\]/);
  });

  await t.test("standalone preview page bounds the shell and keeps its header controls on one line", () => {
    const src = read("app/portfolio/preview/page.tsx");
    assert.match(src, /<PreviewShell[\s\S]*?className="h-\[calc\(100dvh-[^"]*min-h-\[420px\]"/);
    assert.ok(src.includes('<span className="sm:hidden">Edit</span>'));
    assert.ok(src.includes('<span className="hidden sm:inline">Edit Portfolio</span>'));
    assert.ok((src.match(/whitespace-nowrap/g) || []).length >= 3);
  });
});

test("Phase 15.6: template gallery", async (t) => {
  const element = TemplateGallery({ currentTemplate: "modern", portfolioData: data, portfolioId: "p1", onSelectTemplate: () => {} });

  await t.test("grid is the thumbnail-scaling wrapper with responsive columns", () => {
    assert.ok(React.isValidElement(element));
    const el = element as React.ReactElement<{ className: string; "data-testid": string }>;
    assert.equal(el.type, ThumbnailScaleGrid);
    assert.equal(el.props["data-testid"], "template-gallery");
    for (const c of ["grid-cols-1", "sm:grid-cols-2", "xl:grid-cols-3"]) assert.ok(el.props.className.includes(c), c);
  });

  const html = renderToStaticMarkup(
    React.createElement(TemplateGallery, { currentTemplate: "modern", portfolioData: data, onSelectTemplate: () => {} })
  );

  await t.test("thumbnails are inert, aria-hidden and scaled from the measured card width", () => {
    const frames = html.match(/<div[^>]*aria-hidden="true"[^>]*inert=""[^>]*>|<div[^>]*inert=""[^>]*aria-hidden="true"[^>]*>/g) || [];
    assert.equal(frames.length, TEMPLATE_LIST.length, "one inert thumbnail per template");
    for (const frame of frames) {
      assert.match(frame, /tabindex="-1"/);
      assert.ok(frame.includes("--fc-thumb-scale"), "scale comes from the measured variable");
      assert.ok(!/(sm|md|lg):scale-\[/.test(frame), "no viewport-guessed scales");
    }
    assert.equal((html.match(/data-thumb-box=""/g) || []).length, TEMPLATE_LIST.length);
    assert.ok(html.includes("aspect-[3/2]"), "3:2 box matches the 1200x800 render");
  });

  await t.test("thumbnail scale maps the card width onto the 1200px render", () => {
    assert.equal(THUMBNAIL_DESIGN_WIDTH, 1200);
    assert.equal(getThumbnailScale(324), 0.27);
    assert.equal(getThumbnailScale(456), 0.38);
    assert.equal(getThumbnailScale(0), null);
  });

  await t.test("card actions keep 44px touch targets and stay usable side by side or stacked", () => {
    const use = tagWith(html, 'data-testid="use-template-btn-minimal"');
    const preview = tagWith(html, 'data-testid="preview-btn-minimal"');
    for (const tag of [use, preview]) assert.ok(tag.includes(TOUCH) && tag.includes("flex-1"), tag);
  });

  await t.test("category filter scrolls sideways on phones and has touch-sized pills", () => {
    const filter = renderToStaticMarkup(React.createElement(TemplateCategoryFilter, { value: "all", onChange: () => {} }));
    const group = tagWith(filter, 'data-testid="template-category-filter"');
    for (const c of ["overflow-x-auto", "sm:flex-wrap"]) assert.ok(group.includes(c), c);
    const pill = tagWith(filter, 'data-testid="category-filter-all"');
    assert.ok(pill.includes(TOUCH) && pill.includes("shrink-0") && pill.includes("whitespace-nowrap"));
  });
});

test("Phase 15.6: full-page template preview", async (t) => {
  const src = read("app/portfolio/templates/[templateId]/page.tsx");

  await t.test("the page header scrolls away and <main> clips instead of hiding overflow", () => {
    const header = src.match(/<header className="([^"]+)"/)?.[1] ?? "";
    assert.ok(!header.includes("sticky"), header);
    assert.match(src, /<main className="flex-1 w-full overflow-x-clip">/);
    assert.ok(!src.includes("overflow-x-hidden"), "overflow-x-hidden would stop the template's sticky nav");
  });

  await t.test("the primary action and its feedback live in a bottom-sticky bar", () => {
    const bar = src.slice(src.indexOf('data-testid="template-preview-action-bar"'));
    assert.ok(bar.length > 100, "action bar present");
    assert.match(src, /data-testid="template-preview-action-bar"\s+className="sticky bottom-0[^"]*pb-\[env\(safe-area-inset-bottom\)\]"/);
    for (const id of ["preview-use-template-button", "selected-current-template-badge"]) assert.ok(bar.includes(`data-testid="${id}"`), id);
    assert.ok(bar.includes('role="status"') && bar.includes('role="alert"'), "feedback is announced");
    assert.ok(bar.indexOf("</main>") === -1, "bar follows <main>");
  });
});

test("Phase 15.6: public site navigation touch targets (desktop styling unchanged)", async (t) => {
  await t.test("every theme sizes nav, menu and actions for touch only", () => {
    for (const { meta } of TEMPLATE_LIST) {
      const theme = getSiteTheme(meta.id);
      for (const key of ["brand", "navLink", "navLinkActive", "navCta", "mobileToggle", "mobileLink", "mobileLinkActive", "textLink", "primaryButton", "secondaryButton"] as const) {
        assert.ok(theme[key].includes(TOUCH), `${meta.id}.${key}`);
      }
      assert.ok(theme.mobileToggle.includes(["pointer", "coarse:min-w-11"].join("-")), `${meta.id}.mobileToggle width`);
    }
  });

  await t.test("SiteNav renders the touch classes on links, toggle and menu items", () => {
    const html = renderToStaticMarkup(React.createElement(SiteNav, { data, username: "ada", current: "about" }));
    const summary = tagWith(html, 'aria-label="Open portfolio menu"');
    assert.ok(summary.includes(TOUCH));
    assert.ok((html.match(new RegExp(TOUCH, "g")) || []).length >= 8);
  });
});
