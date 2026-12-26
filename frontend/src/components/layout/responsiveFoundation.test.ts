// Phase 15.2: shared responsive foundation (AppHeader, ModalShell, form-control
// utilities, useDisclosure, template container variants).
process.env.NEXT_PUBLIC_API_URL = "http://localhost:5000";

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AppHeader, {
  ACCOUNT_INLINE_CLASSES,
  getUserInitials,
  splitBreadcrumbs,
} from "@/components/layout/AppHeader";
import ModalShell, {
  MODAL_CLASSES,
  shouldCloseOnBackdrop,
  shouldCloseOnKey,
} from "@/components/ui/ModalShell";
import {
  buttonClass,
  CONTROL_TEXT,
  cx,
  inputClass,
  selectClass,
  textareaClass,
  TOUCH_TARGET,
} from "@/components/ui/formControls";
import { getDisclosureIds, isDismissKey, isOutside, useDisclosure } from "@/lib/useDisclosure";

const noop = () => {};
const GLOBALS_CSS = path.join(process.cwd(), "src", "app", "globals.css");

/** Class list of the first element whose opening tag contains `marker`. */
function classesOf(html: string, marker: string): string[] {
  const tag = html.split("<").find((part) => part.includes(marker));
  assert.ok(tag, `no element with ${marker}`);
  const match = /class="([^"]*)"/.exec(tag);
  return match ? match[1]!.split(/\s+/) : [];
}

test("Phase 15.2: AppHeader", async (t) => {
  const base = {
    breadcrumbs: [{ label: "Dashboard", href: "/dashboard" }, { label: "Edit Portfolio" }],
    user: { name: "Ada Lovelace", email: "ada@example.com" },
    onLogout: noop,
  };

  await t.test("1. Breadcrumb: ancestors collapse below md, the current page always shows and truncates", () => {
    const html = renderToStaticMarkup(React.createElement(AppHeader, base));
    assert.match(html, /<nav aria-label="Breadcrumb"/);
    assert.match(html, /<a[^>]*href="\/dashboard"[^>]*>Dashboard<\/a>/);
    const ancestorLi = classesOf(html, "hidden md:flex");
    assert.ok(ancestorLi.includes("hidden") && ancestorLi.includes("md:flex"));
    const currentPage = classesOf(html, 'aria-current="page"');
    assert.ok(currentPage.includes("truncate"), "current crumb must truncate");
    assert.match(html, /aria-current="page"[^>]*>Edit Portfolio</);
  });

  await t.test("2. Actions never shrink; the brand/breadcrumb side is the flexible, truncating part", () => {
    const html = renderToStaticMarkup(
      React.createElement(AppHeader, { ...base, actions: React.createElement("button", { type: "button" }, "Publish") })
    );
    assert.match(html, /data-testid="app-header-actions"[^>]*>.*Publish/);
    const left = classesOf(html, "min-w-0 flex-1");
    assert.ok(left.includes("min-w-0") && left.includes("flex-1"));
    const right = classesOf(html, "flex shrink-0 items-center gap-2 sm:gap-3");
    assert.ok(right.includes("shrink-0"));
    // Single 64px row at every width (no flex-wrap)
    assert.ok(!/flex-wrap/.test(html));
    assert.ok(classesOf(html, "h-16").includes("h-16"));
  });

  await t.test("3. Account: inline from lg by default, compact menu below it", () => {
    const html = renderToStaticMarkup(React.createElement(AppHeader, base));
    const inline = classesOf(html, 'data-testid="app-header-account-inline"');
    assert.ok(inline.includes("hidden") && inline.includes("lg:flex"));
    const compact = classesOf(html, 'data-testid="app-header-account-menu"');
    assert.ok(compact.includes("lg:hidden"));
    assert.match(html, /Signed in as <\/span>Ada Lovelace/);
  });

  await t.test("4. accountInlineFrom maps to literal Tailwind classes for every breakpoint", () => {
    for (const bp of ["sm", "md", "lg", "xl"] as const) {
      assert.equal(ACCOUNT_INLINE_CLASSES[bp].inline, `hidden ${bp}:flex`);
      assert.equal(ACCOUNT_INLINE_CLASSES[bp].compact, `${bp}:hidden`);
      const html = renderToStaticMarkup(React.createElement(AppHeader, { ...base, accountInlineFrom: bp }));
      assert.ok(classesOf(html, 'data-testid="app-header-account-menu"').includes(`${bp}:hidden`));
    }
  });

  await t.test("5. Account menu is an accessible disclosure, closed by default", () => {
    const html = renderToStaticMarkup(React.createElement(AppHeader, base));
    const trigger = html.split("<").find((p) => p.includes('aria-label="Account menu for Ada Lovelace"'));
    assert.ok(trigger);
    assert.match(trigger, /type="button"/);
    assert.match(trigger, /aria-expanded="false"/);
    const controls = /aria-controls="([^"]+)"/.exec(trigger)![1];
    const triggerId = /id="([^"]+)"/.exec(trigger)![1];
    const panel = html.split("<").find((p) => p.includes('data-testid="app-header-menu-panel"'))!;
    assert.match(panel, new RegExp(`id="${controls}"`));
    assert.match(panel, new RegExp(`aria-labelledby="${triggerId}"`));
    assert.match(panel, / hidden=""/, "closed panel must be hidden");
    // The menu holds the user's identity and Log out
    assert.match(html, /ada@example\.com/);
    assert.equal((html.match(/Log out/g) ?? []).length, 2, "inline + menu Log out");
  });

  await t.test("6. Touch targets: account trigger and menu items are at least 44px on touch", () => {
    const html = renderToStaticMarkup(
      React.createElement(AppHeader, { ...base, menuItems: [{ label: "View live", href: "https://x.test", external: true }] })
    );
    const trigger = classesOf(html, 'aria-label="Account menu for Ada Lovelace"');
    assert.ok(trigger.includes("min-h-11") && trigger.includes("min-w-11") && trigger.includes("pointer-coarse:min-h-11"));
    const item = classesOf(html, 'target="_blank"');
    assert.ok(item.includes("min-h-11"));
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /\(opens in new tab\)/);
  });

  await t.test("7. Brand: logo link always, wordmark from sm, badge only without a breadcrumb", () => {
    const html = renderToStaticMarkup(React.createElement(AppHeader, { badge: "Workspace", user: base.user, onLogout: noop }));
    assert.match(html, /aria-label="FolioCraft Dashboard"/);
    assert.match(html, /<span class="hidden sm:inline[^"]*"[^>]*>Folio<span/);
    assert.match(html, />Workspace</);
    assert.ok(!/aria-label="Breadcrumb"/.test(html));
    const withCrumbs = renderToStaticMarkup(React.createElement(AppHeader, { ...base, badge: "Workspace" }));
    assert.ok(!/>Workspace</.test(withCrumbs));
  });

  await t.test("8. No account UI without user, logout or menu items; sticky is optional", () => {
    const html = renderToStaticMarkup(React.createElement(AppHeader, { sticky: false }));
    assert.ok(!/app-header-account/.test(html));
    assert.ok(!classesOf(html, 'data-testid="app-header"').includes("sticky"));
    const sticky = renderToStaticMarkup(React.createElement(AppHeader, {}));
    assert.ok(classesOf(sticky, 'data-testid="app-header"').includes("sticky"));
  });

  await t.test("9. Helpers: initials and breadcrumb split", () => {
    assert.equal(getUserInitials("Ada Lovelace"), "AL");
    assert.equal(getUserInitials("  ada  "), "A");
    assert.equal(getUserInitials("Ada King Lovelace"), "AL");
    assert.equal(getUserInitials(""), "?");
    assert.equal(getUserInitials(null), "?");
    assert.deepEqual(splitBreadcrumbs([]), { ancestors: [], current: null });
    assert.deepEqual(splitBreadcrumbs([{ label: "A" }]), { ancestors: [], current: { label: "A" } });
    assert.equal(splitBreadcrumbs([{ label: "A", href: "/a" }, { label: "B" }]).ancestors.length, 1);
  });
});

test("Phase 15.2: ModalShell", async (t) => {
  const open = (extra: Record<string, unknown> = {}) =>
    renderToStaticMarkup(
      React.createElement(
        ModalShell,
        {
          isOpen: true,
          onClose: noop,
          title: "Publish your portfolio",
          description: "Control visibility.",
          footer: React.createElement("button", { type: "button" }, "Save"),
          "data-testid": "m",
          ...extra,
        },
        React.createElement("p", null, "Body")
      )
    );

  await t.test("1. Closed modal renders nothing", () => {
    const html = renderToStaticMarkup(React.createElement(ModalShell, { isOpen: false, onClose: noop, title: "X" }));
    assert.equal(html, "");
  });

  await t.test("2. Dialog semantics: role, aria-modal, labelled and described", () => {
    const html = open();
    const panel = html.split("<").find((p) => p.includes('role="dialog"'))!;
    assert.match(panel, /aria-modal="true"/);
    const labelledby = /aria-labelledby="([^"]+)"/.exec(panel)![1];
    const describedby = /aria-describedby="([^"]+)"/.exec(panel)![1];
    assert.match(html, new RegExp(`<h2 id="${labelledby}"[^>]*>Publish your portfolio</h2>`));
    assert.match(html, new RegExp(`<p id="${describedby}"[^>]*>Control visibility.</p>`));
    assert.match(panel, /tabindex="-1"/, "panel is a focus fallback");
    const noDesc = renderToStaticMarkup(React.createElement(ModalShell, { isOpen: true, onClose: noop, title: "T" }));
    assert.ok(!/aria-describedby/.test(noDesc));
  });

  await t.test("3. Bottom sheet on phones, centred dialog from sm", () => {
    const overlay = MODAL_CLASSES.overlay.split(" ");
    assert.ok(overlay.includes("items-end") && overlay.includes("sm:items-center"));
    assert.ok(overlay.includes("fixed") && overlay.includes("inset-0"));
    const panel = MODAL_CLASSES.panel.split(" ");
    assert.ok(panel.includes("w-full") && panel.includes("rounded-t-3xl") && panel.includes("sm:rounded-3xl"));
    assert.ok(MODAL_CLASSES.handle.split(" ").includes("sm:hidden"), "drag handle only on phones");
    for (const [size, cls] of [["sm", "sm:max-w-md"], ["md", "sm:max-w-lg"], ["lg", "sm:max-w-xl"], ["xl", "sm:max-w-3xl"]]) {
      assert.ok(classesOf(open({ size }), 'role="dialog"').includes(cls), size);
    }
  });

  await t.test("4. Dynamic viewport height cap; only the body scrolls; footer stays visible", () => {
    const panel = MODAL_CLASSES.panel.split(" ");
    assert.ok(panel.includes("max-h-[calc(100dvh-1rem)]") && panel.includes("sm:max-h-[calc(100dvh-3rem)]"));
    assert.ok(!/\d+vh\b/.test(MODAL_CLASSES.panel.replace(/dvh/g, "")), "no plain vh units");
    assert.ok(panel.includes("flex") && panel.includes("flex-col"));
    const body = MODAL_CLASSES.body.split(" ");
    assert.ok(body.includes("flex-1") && body.includes("min-h-0") && body.includes("overflow-y-auto") && body.includes("overscroll-contain"));
    assert.ok(MODAL_CLASSES.header.split(" ").includes("shrink-0"));
    const footer = MODAL_CLASSES.footer.split(" ");
    assert.ok(footer.includes("shrink-0"));
    assert.ok(footer.includes("pb-[max(1rem,env(safe-area-inset-bottom))]"), "home-indicator safe area");
    assert.ok(footer.includes("flex-col-reverse") && footer.includes("sm:flex-row"), "stacked actions on phones");
    const html = open();
    assert.match(html, /data-modal-body=""[^>]*><p>Body<\/p>/);
    assert.match(html, /data-modal-footer=""[^>]*><button type="button">Save<\/button>/);
    assert.ok(!/data-modal-footer/.test(renderToStaticMarkup(React.createElement(ModalShell, { isOpen: true, onClose: noop, title: "T" }))));
  });

  await t.test("5. Escape and backdrop rules", () => {
    assert.equal(shouldCloseOnKey("Escape", true), true);
    assert.equal(shouldCloseOnKey("Esc", true), true);
    assert.equal(shouldCloseOnKey("Escape", false), false);
    assert.equal(shouldCloseOnKey("Enter", true), false);
    const overlay = {};
    assert.equal(shouldCloseOnBackdrop(overlay, overlay, true, true), true);
    assert.equal(shouldCloseOnBackdrop({}, overlay, true, true), false, "click inside the panel bubbled up");
    assert.equal(shouldCloseOnBackdrop(overlay, overlay, true, false), false);
    assert.equal(shouldCloseOnBackdrop(overlay, overlay, false, true), false);
  });

  await t.test("6. Close button: labelled, 44px touch target, hidden when not dismissible", () => {
    const html = open({ closeLabel: "Close publish dialog" });
    const close = classesOf(html, 'aria-label="Close publish dialog"');
    assert.ok(close.includes("min-h-11") && close.includes("min-w-11"));
    assert.ok(close.includes("focus-visible:ring-2"));
    assert.ok(!/aria-label="Close dialog"/.test(open({ dismissible: false })));
    assert.ok(!/aria-label="Close dialog"/.test(open({ hideCloseButton: true })));
  });

  await t.test("7. Reuses useModalFocus (no second focus manager) and respects reduced motion", () => {
    const src = readFileSync(path.join(process.cwd(), "src", "components", "ui", "ModalShell.tsx"), "utf8");
    assert.match(src, /useModalFocus\(panelRef, isOpen/);
    assert.ok(!/addEventListener\("keydown"/.test(src), "Escape is handled on the dialog element, not globally");
    assert.ok(!/\.focus\(\)/.test(src), "focus moves only through useModalFocus");
    assert.ok(MODAL_CLASSES.panel.includes("motion-safe:animate-modal-sheet-in"));
    assert.ok(MODAL_CLASSES.overlay.includes("motion-safe:animate-modal-backdrop-in"));
  });
});

test("Phase 15.2: shared form-control and button utilities", async (t) => {
  await t.test("1. Inputs use 16px text on phones and 14px from sm (no iOS focus zoom)", () => {
    assert.equal(CONTROL_TEXT, "text-base sm:text-sm");
    for (const cls of [inputClass(), textareaClass(), selectClass()]) {
      const list = cls.split(" ");
      assert.ok(list.includes("text-base") && list.includes("sm:text-sm"));
      assert.ok(!list.includes("text-xs") && !list.includes("text-sm"), "no sub-16px base size");
    }
  });

  await t.test("2. 44px touch targets on phones and coarse pointers, 40px on desktop", () => {
    assert.equal(TOUCH_TARGET, "min-h-11 sm:min-h-10 pointer-coarse:min-h-11");
    for (const cls of [inputClass(), buttonClass(), buttonClass({ variant: "primary", size: "md" })]) {
      const list = cls.split(" ");
      assert.ok(list.includes("min-h-11") && list.includes("pointer-coarse:min-h-11"), cls);
    }
    const icon = buttonClass({ iconOnly: true }).split(" ");
    assert.ok(icon.includes("min-w-11") && icon.includes("pointer-coarse:min-w-11"));
  });

  await t.test("3. Visible focus, disabled and invalid states", () => {
    const input = inputClass().split(" ");
    assert.ok(input.includes("focus:ring-2") && input.includes("focus:border-[#6e56cf]"));
    assert.ok(input.includes("disabled:cursor-not-allowed") && input.includes("disabled:opacity-60"));
    const invalid = inputClass({ invalid: true }).split(" ");
    assert.ok(invalid.includes("border-[#f87171]"));
    assert.ok(!invalid.includes("border-[#eae6f5]"), "invalid replaces the normal border");
    const btn = buttonClass({ variant: "primary" }).split(" ");
    assert.ok(btn.includes("focus-visible:ring-2") && btn.includes("focus-visible:ring-offset-2"));
    assert.ok(btn.includes("disabled:opacity-50") && btn.includes("aria-disabled:opacity-50"));
  });

  await t.test("4. Existing FolioCraft palette is preserved", () => {
    const input = inputClass();
    assert.match(input, /rounded-xl/);
    assert.match(input, /bg-\[#fbfaff\]/);
    assert.match(input, /border-\[#eae6f5\]/);
    assert.match(buttonClass({ variant: "primary" }), /bg-\[#6e56cf\] hover:bg-\[#5d46be\]/);
  });

  await t.test("5. Options: icons, trailing actions, mobile full width, extra classes, cx", () => {
    assert.match(inputClass({ withLeadingIcon: true }), /\bpl-10\b/);
    assert.match(inputClass({ withTrailingAction: true }), /\bpr-11\b/);
    assert.match(textareaClass(), /resize-y/);
    assert.match(selectClass(), /pr-9/);
    assert.match(buttonClass({ fullWidthOnMobile: true }), /w-full sm:w-auto/);
    assert.match(inputClass({ className: "my-extra" }), /my-extra$/);
    assert.equal(cx("a", false, null, undefined, "", "b"), "a b");
  });
});

test("Phase 15.2: useDisclosure", async (t) => {
  await t.test("1. Escape is the dismiss key", () => {
    assert.equal(isDismissKey("Escape"), true);
    assert.equal(isDismissKey("Esc"), true);
    assert.equal(isDismissKey("Enter"), false);
    assert.equal(isDismissKey("Tab"), false);
  });

  await t.test("2. Outside detection ignores missing elements; null target counts as outside", () => {
    const inside = { id: "inside" };
    const trigger = { contains: (o: unknown) => o === trigger };
    const panel = { contains: (o: unknown) => o === panel || o === inside };
    assert.equal(isOutside(inside, [trigger, panel]), false);
    assert.equal(isOutside(trigger, [trigger, panel]), false);
    assert.equal(isOutside({}, [trigger, panel]), true);
    assert.equal(isOutside({}, [null, undefined]), true);
    assert.equal(isOutside(null, [trigger, panel]), true);
  });

  await t.test("3. Ids are valid and paired", () => {
    const ids = getDisclosureIds(":r1:");
    assert.equal(ids.triggerId, "disclosure-r1-trigger");
    assert.equal(ids.panelId, "disclosure-r1-panel");
  });

  await t.test("4. Hook wires aria-expanded / aria-controls / hidden (closed and defaultOpen)", () => {
    function Probe({ defaultOpen }: { defaultOpen?: boolean }) {
      const d = useDisclosure({ defaultOpen });
      return React.createElement(
        "div",
        null,
        React.createElement("button", { type: "button", ...d.triggerProps }, "Menu"),
        React.createElement("div", d.panelProps, "Panel")
      );
    }
    const closed = renderToStaticMarkup(React.createElement(Probe));
    assert.match(closed, /aria-expanded="false"/);
    assert.match(closed, /hidden=""/);
    const controls = /aria-controls="([^"]+)"/.exec(closed)![1];
    assert.match(closed, new RegExp(`<div id="${controls}"`));
    const opened = renderToStaticMarkup(React.createElement(Probe, { defaultOpen: true }));
    assert.match(opened, /aria-expanded="true"/);
    assert.ok(!/hidden=""/.test(opened));
  });

  await t.test("5. Listeners only while open and always removed", () => {
    const src = readFileSync(path.join(process.cwd(), "src", "lib", "useDisclosure.ts"), "utf8");
    assert.match(src, /if \(!isOpen \|\| typeof document === "undefined"\) return;/);
    for (const type of ["keydown", "pointerdown", "focusin"]) {
      assert.match(src, new RegExp(`addEventListener\\("${type}"`));
      assert.match(src, new RegExp(`removeEventListener\\("${type}"`));
    }
    assert.match(src, /if \(event\.defaultPrevented\) return;/, "defers to modals that handled Escape");
  });
});

test("Phase 15.2: template container-query variants", async (t) => {
  const css = readFileSync(GLOBALS_CSS, "utf8");

  await t.test("1. globals.css declares tpl-sm/md/lg/xl at 40/48/64/80rem, smallest first", () => {
    const decls = [...css.matchAll(/@custom-variant (tpl-[a-z]+) \(@container template \(width >= ([\d.]+)rem\)\);/g)].map(
      (m) => [m[1], Number(m[2])] as const
    );
    assert.deepEqual(decls, [["tpl-sm", 40], ["tpl-md", 48], ["tpl-lg", 64], ["tpl-xl", 80]]);
  });

  await t.test("2. Installed Tailwind compiles the variants against the named template container", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const source = css.replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(source, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    // Candidates are assembled at runtime so Tailwind's source scanner does not
    // pick them up from this file and ship unused rules in the app CSS.
    const variant = (bp: string, cols: number) => `${"tpl"}-${bp}:grid-cols-${cols}`;
    const out = compiler.build([
      ["@container", "template"].join("/"),
      variant("sm", 2),
      variant("md", 3),
      variant("lg", 4),
      variant("xl", 6),
    ]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const order = ["40rem", "48rem", "64rem", "80rem"].map((w) => out.indexOf(`@container template (width >= ${w})`));
    assert.ok(order.every((i) => i > 0), "every variant emitted");
    assert.deepEqual([...order].sort((a, b) => a - b), order, "larger breakpoints come later and win");
    assert.match(out, /@container template \(width >= 40rem\) \{\s*\.tpl-sm\\:grid-cols-2/);
  });

  await t.test("3. Modal keyframes are defined (no more undefined animate-* classes)", () => {
    for (const name of ["modal-backdrop-in", "modal-sheet-in", "modal-dialog-in"]) {
      assert.match(css, new RegExp(`--animate-${name}: ${name} `));
      assert.match(css, new RegExp(`@keyframes ${name} \\{`));
    }
  });

  await t.test("4. Every template lays out by its own width (Phase 15.7 complete)", () => {
    // Each template has its own container-query tests in
    // templates/<id>/<id>ContainerQueries.test.ts. This guard keeps any of them
    // from drifting back to viewport breakpoints. The shared secondary pages in
    // templates/site/ are page chrome and intentionally stay viewport-based.
    const dir = path.join(process.cwd(), "src", "templates");
    const ids = readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .filter((id) => existsSync(path.join(dir, id, `Template${id[0]!.toUpperCase()}${id.slice(1)}.tsx`)));
    assert.deepEqual(ids.sort(), ["academic", "bento", "editorial", "executive", "minimal", "modern", "professional", "showcase", "studio"]);
    for (const id of ids) {
      const source = readFileSync(path.join(dir, id, `Template${id[0]!.toUpperCase()}${id.slice(1)}.tsx`), "utf8");
      // Class strings only, including `${cond ? "a" : "b"}` branches inside template literals.
      const classes = [...source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2] ?? "").split(/[\s"'`{}$?]+/));
      assert.ok(classes.includes(["@container", "template"].join("/")), `${id}: named template container root`);
      assert.deepEqual(classes.filter((c) => /^(sm|md|lg|xl|2xl):/.test(c)), [], `${id}: viewport variants`);
      assert.ok(!/(?<![\w/-])(sm|md|lg|xl|2xl):[a-z[]/.test(source.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "")), `${id}: viewport variant anywhere in the source`);
    }
  });
});
