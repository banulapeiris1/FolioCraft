// Phase 15.5: editor & forms responsive redesign (layout model, tabs, header,
// forms, dialogs on ModalShell).
process.env.NEXT_PUBLIC_API_URL = "http://localhost:5000";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  EDITOR_TABS,
  editorTabId,
  getEditorPanelClasses,
  getNextTabIndex,
  type EditorLayoutMode,
} from "@/lib/editorLayout";
import ModalShell from "@/components/ui/ModalShell";
import ConfirmDeleteDialog from "@/components/ui/ConfirmDeleteDialog";
import ProjectModal from "@/components/project/ProjectModal";
import ExperienceModal from "@/components/experience/ExperienceModal";
import DeleteConfirmModal from "@/components/project/DeleteConfirmModal";
import ExperienceDeleteModal from "@/components/experience/ExperienceDeleteModal";
import SkillDeleteModal from "@/components/skill/SkillDeleteModal";
import SkillFormModal from "@/components/skill/SkillFormModal";
import SkillSelectModal from "@/components/skill/SkillSelectModal";
import PublishModal from "@/components/portfolio/PublishModal";
import DeletePortfolioDialog from "@/components/portfolio/DeletePortfolioDialog";
import PortfolioForm from "@/components/portfolio/PortfolioForm";
import ProjectForm from "@/components/project/ProjectForm";
import type { Portfolio } from "@/types/portfolio";

const noop = () => {};
const read = (rel: string) => readFileSync(path.join(process.cwd(), "src", ...rel.split("/")), "utf8");
const tags = (html: string, name: string) => html.split("<").filter((p) => p.startsWith(`${name} `));
const classes = (tag: string) => (/class="([^"]*)"/.exec(tag)?.[1] ?? "").split(/\s+/);
const EDIT_PAGE = "app/portfolio/edit/[id]/page.tsx";

const portfolio: Portfolio = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "u",
  name: "Ada Lovelace",
  title: "Engineer",
  about: null,
  email: null,
  phone: null,
  location: null,
  profileImageUrl: null,
  socialLinks: {},
  username: "ada",
  template: "modern",
  published: true,
  publishedAt: "2026-02-15T12:00:00.000Z",
  publicUrl: null,
  createdAt: "2026-01-01T12:00:00.000Z",
  updatedAt: "2026-03-10T12:00:00.000Z",
  sectionCounts: { projects: 1, skills: 1, experience: 1 },
};

test("Phase 15.5: editor layout model", async (t) => {
  const visibleBelowLg = (cls: string) => cls.split(" ").includes("block");
  const visibleAtLg = (cls: string) => cls.split(" ").includes("lg:block");

  await t.test("1. Below lg exactly one panel shows, chosen by the phone switcher (layout mode ignored)", () => {
    for (const mode of ["split", "editor", "preview"] as EditorLayoutMode[]) {
      const e = getEditorPanelClasses(mode, "editor");
      assert.ok(visibleBelowLg(e.editor) && !visibleBelowLg(e.preview), `${mode}/editor`);
      const p = getEditorPanelClasses(mode, "preview");
      assert.ok(!visibleBelowLg(p.editor) && visibleBelowLg(p.preview), `${mode}/preview`);
    }
  });

  await t.test("2. From lg the Split / Editor / Preview mode decides (phone choice ignored)", () => {
    for (const mobile of ["editor", "preview"] as const) {
      const split = getEditorPanelClasses("split", mobile);
      assert.ok(visibleAtLg(split.editor) && visibleAtLg(split.preview));
      assert.ok(split.container.includes("lg:flex-row") && split.preview.includes("lg:sticky"));
      const ed = getEditorPanelClasses("editor", mobile);
      assert.ok(visibleAtLg(ed.editor) && ed.preview.includes("lg:hidden"));
      const pv = getEditorPanelClasses("preview", mobile);
      assert.ok(pv.editor.includes("lg:hidden") && visibleAtLg(pv.preview));
    }
    assert.equal(getEditorPanelClasses("split", "editor").main, "max-w-[1720px]");
    assert.equal(getEditorPanelClasses("editor", "editor").main, "max-w-4xl");
    assert.equal(getEditorPanelClasses("preview", "editor").main, "max-w-6xl");
    assert.match(getEditorPanelClasses("split", "editor").previewShell, /100dvh/);
  });

  await t.test("3. Tabs keyboard model: arrows wrap, Home/End jump, other keys ignored", () => {
    assert.equal(getNextTabIndex(0, "ArrowRight", 5), 1);
    assert.equal(getNextTabIndex(4, "ArrowRight", 5), 0);
    assert.equal(getNextTabIndex(0, "ArrowLeft", 5), 4);
    assert.equal(getNextTabIndex(2, "Home", 5), 0);
    assert.equal(getNextTabIndex(2, "End", 5), 4);
    assert.equal(getNextTabIndex(2, "Enter", 5), null);
    assert.equal(getNextTabIndex(0, "ArrowRight", 0), null);
    assert.deepEqual(EDITOR_TABS.map((x) => x.key), ["profile", "projects", "skills", "experience", "cv"]);
    assert.equal(editorTabId("cv"), "editor-tab-cv");
  });

  await t.test("4. Editor page wires one model: desktop group from lg only, phone switcher below lg, preview rendered once", () => {
    const src = read(EDIT_PAGE);
    assert.match(src, /getEditorPanelClasses\(layoutMode, mobileActiveView\)/);
    assert.match(src, /className="hidden lg:flex shrink-0 items-center bg-\[#f8f7fd\]/, "Split/Editor/Preview group only where split exists");
    assert.ok(!/hidden md:flex shrink-0 items-center bg-\[#f8f7fd\]/.test(src), "old md: group removed");
    assert.match(src, /className="flex lg:hidden items-center justify-center p-1 bg-\[#f3f0ff\]/);
    assert.ok(!/setLayoutMode\("split"\); setMobileActiveView/.test(src), "phone switcher no longer rewrites the desktop mode");
    assert.equal((src.match(/\{renderPreviewContent\(/g) ?? []).length, 1, "called once: the preview is mounted once");
    assert.match(src, /aria-pressed=\{mobileActiveView === view\}/);
  });

  await t.test("5. Section tabs are a WAI-ARIA tablist with a labelled tabpanel", () => {
    const src = read(EDIT_PAGE);
    assert.match(src, /role="tablist"\s*\n\s*aria-label="Portfolio sections"/);
    for (const attr of ['role="tab"', "aria-selected={selected}", "aria-controls={EDITOR_TABPANEL_ID}", "tabIndex={selected ? 0 : -1}", "onKeyDown={(event) => handleTabKeyDown(event, index)}"]) {
      assert.ok(src.includes(attr), attr);
    }
    assert.match(src, /role="tabpanel" id=\{EDITOR_TABPANEL_ID\} aria-labelledby=\{editorTabId\(activeTab\)\}/);
    assert.match(src, /min-h-11 sm:min-h-9 pointer-coarse:min-h-11/, "touch-sized tabs");
    assert.match(src, /\[scrollbar-width:none\] \[&::-webkit-scrollbar\]:hidden/, "no chunky scrollbar under the tab row");
  });

  await t.test("6. Header no longer collides: gap, flexible truncating breadcrumb, staged labels", () => {
    const src = read(EDIT_PAGE);
    assert.match(src, /h-16 flex items-center justify-between gap-3"/);
    assert.match(src, /<div className="flex min-w-0 flex-1 items-center gap-3">/);
    assert.match(src, /aria-current="page" className="truncate/);
    assert.ok(src.includes('<span className="hidden xl:inline text-xl font-bold'), "wordmark from xl");
    assert.ok(src.includes('<span className="hidden sm:inline lg:hidden xl:inline">View Live</span>'));
    assert.ok(src.includes('<span className="hidden sm:inline lg:hidden xl:inline">Live Settings</span>'));
    assert.ok(src.includes('className="hidden xl:flex max-w-[12rem]'), "name chip from xl, truncates");
    assert.match(src, /HEADER_CONTROL = "pointer-coarse:min-h-11 pointer-coarse:min-w-11/);
    // Editor header intentionally not migrated to AppHeader in 15.5 (kept from 15.4 decision)
    assert.ok(!src.includes("AppHeader"));
  });

  await t.test("7. Editor content follows the panel width (container queries)", () => {
    const src = read(EDIT_PAGE);
    assert.match(src, /<div className="@container">\s*\n\s*\{\/\* Page Header/);
    assert.match(src, /flex flex-col @xl:flex-row @xl:items-center @xl:justify-between gap-4/);
    assert.match(src, /hidden @2xl:block whitespace-nowrap text-xs font-mono/, "ID chip only when there is room");
  });
});

test("Phase 15.5: forms", async (t) => {
  await t.test("1. PortfolioForm: container queries, 16px mobile inputs, 44px touch, wrapping errors", () => {
    const html = renderToStaticMarkup(
      React.createElement(PortfolioForm, { mode: "edit", initialData: { name: "Ada", title: "Engineer", username: "ada", template: "modern" }, onCancel: noop })
    );
    const form = classes(tags(html, "form")[0]!);
    assert.ok(form.includes("@container"));
    assert.match(html, /grid grid-cols-1 @lg:grid-cols-2 gap-5/);
    assert.match(html, /grid grid-cols-1 @lg:grid-cols-2 @3xl:grid-cols-3 gap-5/);
    const fields = [...tags(html, "input"), ...tags(html, "textarea")].filter((tg) => !/type="(checkbox|radio|hidden)"/.test(tg));
    assert.ok(fields.length >= 10);
    for (const f of fields) {
      const c = classes(f);
      assert.ok(c.includes("text-base") && (c.includes("sm:text-sm") || c.includes("sm:text-xs")), f.slice(0, 50));
      assert.ok(!c.includes("text-sm") && !c.includes("text-xs"), "no sub-16px base size");
    }
    for (const input of tags(html, "input").filter((x) => !/type="(checkbox|radio|hidden)"/.test(x))) {
      assert.ok(classes(input).includes("pointer-coarse:min-h-11"), input.slice(0, 50));
    }
    const submit = classes(tags(html, "button").find((b) => b.includes('type="submit"'))!);
    assert.ok(submit.includes("min-h-11") && submit.includes("focus-visible:ring-2"));
    // Username: short prefix in narrow containers
    assert.match(html, /<span class="hidden @md:inline">foliocraft\.dev<\/span>\/u\//);
    // Selectors inside follow the form container too
    assert.match(html, /grid grid-cols-1 @xl:grid-cols-3 gap-3/);
    assert.match(html, /grid grid-cols-1 @lg:grid-cols-2 @3xl:grid-cols-3 gap-4/);
  });

  await t.test("2. Project form inputs are 16px on phones", () => {
    const html = renderToStaticMarkup(React.createElement(ProjectForm, { onSubmit: noop, onCancel: noop } as never));
    const fields = [...tags(html, "input"), ...tags(html, "textarea")].filter((x) => !/type="(checkbox|hidden)"/.test(x));
    assert.ok(fields.length >= 4);
    for (const f of fields) assert.ok(classes(f).includes("text-base"), f.slice(0, 60));
  });

  await t.test("3. Managers adapt to the editor panel width", () => {
    for (const f of ["components/project/ProjectManager.tsx", "components/skill/SkillManager.tsx", "components/experience/ExperienceManager.tsx"]) {
      const src = read(f);
      assert.match(src, /<section className="@container space-y-6">/, f);
      assert.match(src, /flex flex-col @md:flex-row @md:items-center @md:justify-between gap-4/, f);
    }
    assert.match(read("components/project/ProjectManager.tsx"), /grid grid-cols-1 @2xl:grid-cols-2 gap-5/);
  });
});

test("Phase 15.5: dialogs on ModalShell", async (t) => {
  await t.test("1. ModalShell: alertdialog role, footer class, external focus management option", () => {
    const html = renderToStaticMarkup(
      React.createElement(ModalShell, { isOpen: true, onClose: noop, title: "T", role: "alertdialog", footer: React.createElement("button", null, "x"), footerClassName: "sm:justify-between" })
    );
    assert.match(html, /role="alertdialog"/);
    assert.match(html, /class="[^"]*sm:justify-between[^"]*" data-modal-footer=""/);
    const src = read("components/ui/ModalShell.tsx");
    assert.match(src, /useModalFocus\(panelRef, isOpen && manageFocus/);
    assert.match(src, /ref=\{setPanelRef\}/);
  });

  await t.test("2. Project / Experience modals render a ModalShell dialog with the original title", () => {
    for (const [C, id] of [[ProjectModal, "project-modal"], [ExperienceModal, "experience-modal"]] as const) {
      type ShellProps = Omit<React.ComponentProps<typeof C>, "children">;
      const open: ShellProps = { isOpen: true, onClose: noop, title: "Add Item", description: "Desc" };
      const html = renderToStaticMarkup(React.createElement(C, open as React.ComponentProps<typeof C>, React.createElement("form")));
      assert.match(html, new RegExp(`role="dialog"[^>]*data-testid="${id}"|data-testid="${id}"[^>]*role="dialog"`));
      assert.match(html, /aria-modal="true"/);
      assert.match(html, />Add Item</);
      assert.match(html, /aria-label="Close modal"/);
      assert.match(html, /data-modal-body=""/);
      const closed: ShellProps = { isOpen: false, onClose: noop, title: "x" };
      assert.equal(renderToStaticMarkup(React.createElement(C, closed as React.ComponentProps<typeof C>, React.createElement("form"))), "");
    }
  });

  await t.test("3. Delete confirmations: alertdialog, preserved wording, Cancel first, not dismissible while deleting", () => {
    const cases = [
      [DeleteConfirmModal, { projectTitle: "My App" }, "Delete Project", /Are you sure you want to delete[\s\S]*My App[\s\S]*remove the project from your portfolio/],
      [ExperienceDeleteModal, { experienceTitle: "Lead" }, "Delete Experience", /delete[\s\S]*Lead[\s\S]*remove the work experience from your portfolio/],
      [SkillDeleteModal, { skillName: "Rust" }, "Remove Skill", /remove[\s\S]*Rust[\s\S]* from your portfolio\? This action cannot be undone/],
    ] as const;
    for (const [Comp, props, label, text] of cases) {
      const C = Comp as unknown as React.ComponentType<Record<string, unknown>>;
      const html = renderToStaticMarkup(React.createElement(C, { isOpen: true, onClose: noop, onConfirm: noop, ...props }));
      assert.match(html, /role="alertdialog"/);
      assert.match(html, new RegExp(`>${label}<`));
      assert.match(html, text);
      const buttons = tags(html, "button").filter((b) => !b.includes("aria-label="));
      assert.match(html.slice(html.indexOf("data-modal-footer")), /Cancel[\s\S]*?<span>/, "Cancel precedes confirm in DOM");
      assert.ok(buttons.every((b) => classes(b).includes("min-h-11")), "44px actions");
      const busy = renderToStaticMarkup(React.createElement(C, { isOpen: true, onClose: noop, onConfirm: noop, isDeleting: true, error: "Server said no", ...props }));
      assert.ok(!/aria-label="Close dialog"/.test(busy), "no close button while deleting");
      assert.match(busy, /role="alert"[^>]*>[\s\S]*Server said no/);
    }
    assert.ok(typeof ConfirmDeleteDialog === "function");
  });

  await t.test("4. Skill form: labelled 16px fields, described errors, submits via footer", () => {
    const html = renderToStaticMarkup(React.createElement(SkillFormModal, { isOpen: true, onClose: noop, onSubmit: noop, mode: "create" }));
    assert.match(html, /role="dialog"/);
    assert.match(html, />Add Custom Skill</);
    assert.match(html, /<label for="skill-name-input"/);
    assert.ok(classes(tags(html, "input")[0]!).includes("text-base"));
    assert.ok(classes(tags(html, "select")[0]!).includes("text-base"));
    assert.match(html, /<button type="submit" form="skill-form-modal-form"/);
    assert.match(html, /<form id="skill-form-modal-form"/);
  });

  await t.test("5. Skill catalog: labelled search, pressed filter pills, 44px controls", () => {
    const html = renderToStaticMarkup(
      React.createElement(SkillSelectModal, {
        isOpen: true, onClose: noop, catalogSkills: [{ id: "1", name: "React", category: "Frontend" }], selectedSkillNames: [], search: "", category: "",
        onSearchChange: noop, onCategoryChange: noop, onSelectSkill: noop, onCustomSkillClick: noop,
      })
    );
    assert.match(html, /aria-label="Search skills"/);
    assert.match(html, /role="group" aria-label="Filter by category"/);
    assert.match(html, /aria-pressed="true"[^>]*>All</);
    const pills = tags(html, "button").filter((b) => b.includes("aria-pressed"));
    assert.ok(pills.length >= 2 && pills.every((p) => classes(p).includes("min-h-11")));
    assert.match(html, /sticky top-0 z-10/, "search + filters stay visible while results scroll");
  });

  await t.test("6. PublishModal on ModalShell keeps its single, pinned focus manager", () => {
    const src = read("components/portfolio/PublishModal.tsx");
    assert.match(src, /useModalFocus\(modalRef, isOpen\)/);
    assert.match(src, /<ModalShell\s+ref=\{modalRef\}\s+manageFocus=\{false\}/);
    assert.ok(!/window\.addEventListener\("keydown"/.test(src), "no global Escape listener (ModalShell scopes Escape)");
    const html = renderToStaticMarkup(React.createElement(PublishModal, { isOpen: true, onClose: noop, portfolio, token: "t", onPortfolioUpdated: noop }));
    assert.match(html, /role="dialog"[^>]*data-testid="publish-modal"|data-testid="publish-modal"[^>]*role="dialog"/);
    assert.match(html, /aria-label="Close modal"/);
    assert.match(html, /data-modal-footer=""/);
    assert.match(html, /Manage Public Portfolio/);
    assert.match(html, /Visit Live Portfolio/);
    assert.ok(classes(tags(html, "input").find((i) => !i.includes("checkbox"))!).includes("text-base"));
  });

  await t.test("7. Delete-portfolio stays a native <dialog> with the shared responsive presentation", () => {
    const html = renderToStaticMarkup(React.createElement(DeletePortfolioDialog, { portfolio, isDeleting: false, error: null, onConfirm: noop, onCancel: noop }));
    const dialog = classes(tags(html, "dialog")[0]!);
    for (const c of ["items-end", "sm:items-center", "p-0", "sm:p-6"]) assert.ok(dialog.includes(c), c);
    const form = classes(tags(html, "form")[0]!);
    for (const c of ["max-h-[calc(100dvh-1rem)]", "rounded-t-3xl", "sm:rounded-3xl", "flex-col"]) assert.ok(form.includes(c), c);
    for (const id of ["delete-cancel-button", "delete-confirm-button"]) {
      assert.ok(classes(tags(html, "button").find((b) => b.includes(id))!).includes("min-h-11"), id);
    }
    assert.ok(classes(tags(html, "input")[0]!).includes("text-base"));
  });

  await t.test("8. CV dialogs: import modal and all 7 review dialogs use ModalShell; fields are labelled", () => {
    assert.match(read("components/cv/CvImportModal.tsx"), /<ModalShell[\s\S]*dismissible=\{!isSubmitting\}/);
    const preview = read("components/cv/CvParsedPreview.tsx");
    assert.equal((preview.match(/<ModalShell\b/g) ?? []).length, 7);
    assert.ok(!/fixed inset-0 z-50/.test(preview), "no hand-rolled overlays left");
    assert.equal((preview.match(/className=\{CV_FIELD_CLASS\}/g) ?? []).length, 39);
    assert.equal((preview.match(/<label className="block">/g) ?? []).length, 39, "every field wrapped in its label");
    assert.match(preview, /grid grid-cols-1 sm:grid-cols-2 gap-3/);
  });

  await t.test("9. No migrated dialog keeps a window-wide Escape listener or manual scroll lock", () => {
    for (const f of [
      "components/project/ProjectModal.tsx", "components/experience/ExperienceModal.tsx", "components/project/DeleteConfirmModal.tsx",
      "components/experience/ExperienceDeleteModal.tsx", "components/skill/SkillDeleteModal.tsx", "components/skill/SkillFormModal.tsx",
      "components/skill/SkillSelectModal.tsx",
    ]) {
      const src = read(f);
      assert.ok(!/addEventListener\("keydown"/.test(src), f);
      assert.ok(!/document\.body\.style\.overflow/.test(src), f);
    }
  });
});
