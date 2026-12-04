/**
 * Phase 15.7 (template 3 of 9): TemplateProfessional lays out by its own width.
 *
 * The template root is the named `template` container, and every responsive
 * class uses the `tpl-*` container variants (same thresholds as sm/md/lg) so
 * the editor preview, device frames, split view, full-page preview and
 * gallery thumbnails get the layout that matches the space they give it.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateProfessional } from "./TemplateProfessional";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "professional", "TemplateProfessional.tsx");
const GLOBALS_CSS = path.join(process.cwd(), "src", "app", "globals.css");
const src = readFileSync(SRC_FILE, "utf8");

const stamp = "2026-01-01T00:00:00.000Z";
const data: PortfolioViewData = {
  name: "Ada Lovelace",
  title: "Engineer",
  about: "Builds analytical engines.",
  email: "ada@example.com",
  phone: "+44 20 0000 0000",
  location: "London",
  profileImageUrl: "https://example.com/ada.jpg",
  socialLinks: { github: "https://github.com/ada" },
  username: "ada",
  template: "professional",
  projects: [
    { id: "p1", portfolioId: "pf", title: "Engine", description: "Mechanical computer.", technologies: ["Rust"], githubUrl: "https://github.com/ada/engine", projectUrl: null, imageUrl: null, orderIndex: 0, createdAt: stamp, updatedAt: stamp },
  ],
  skills: [{ id: "s1", portfolioId: "pf", name: "Rust", category: "Languages", orderIndex: 0, createdAt: stamp, updatedAt: stamp }],
  experiences: [
    { id: "e1", portfolioId: "pf", company: "IBM", position: "Engineer", description: "Shipped.", startDate: "2020-01-01", endDate: null, isCurrent: true, createdAt: stamp, updatedAt: stamp },
  ],
};

/** Every class token in a className string or template literal of the source. */
function classTokens(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
    out.push(...(m[1] ?? m[2] ?? "").split(/\s+/).filter((t) => t && !t.startsWith("$")));
  }
  return out;
}

test("Phase 15.7: TemplateProfessional container-query migration", async (t) => {
  const tokens = classTokens(src);
  const tplTokens = [...new Set(tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c)))];
  const v = (bp: string, util: string) => `${"tpl"}-${bp}:${util}`;
  // React 19 hoists an image preload <link> to the front of static markup; ignore it.
  const render = (props: Partial<React.ComponentProps<typeof TemplateProfessional>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateProfessional, { data, ...props })).replace(/^(<link [^>]*\/>)+/, "");

  await t.test("1. the template root is the named `template` container", () => {
    const el = TemplateProfessional({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(cls.includes("template-professional") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. no viewport breakpoint variants remain; 33 migrated classes + 6 compact-nav classes", () => {
    const viewport = tokens.filter((c) => /^(sm|md|lg|xl|2xl):|^max-(sm|md|lg|xl):/.test(c));
    assert.deepEqual(viewport, []);
    const all = tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c));
    assert.equal(all.length, 39, all.join(" "));
  });

  await t.test("3. the layout switches are container variants (same thresholds as before)", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`hidden ${v("sm", "flex")} `); // section links in the nav appear at 640 (spacing: test 8)
    has(`truncate max-w-[160px] ${v("sm", "max-w-none")}`); // nav name
    has(`max-w-5xl mx-auto px-6 py-10 ${v("sm", "py-16")} space-y-16 ${v("sm", "space-y-20")}`); // page rhythm
    has(`rounded-2xl p-6 ${v("sm", "p-10")} shadow-xs"`); // hero card
    has(`flex flex-col-reverse ${v("md", "flex-row")} ${v("md", "items-start")} ${v("md", "justify-between")} gap-8`); // hero: md, not sm
    has(`text-3xl ${v("sm", "text-4xl")} ${v("md", "text-5xl")}`); // name
    has(`w-28 h-28 ${v("sm", "w-36")} ${v("sm", "h-36")}`); // portrait
    has(`flex flex-col ${v("sm", "flex-row")} ${v("sm", "items-baseline")} ${v("sm", "justify-between")} gap-1.5 mb-2`); // experience row
    has(`grid grid-cols-1 ${v("md", "grid-cols-2")} gap-6`); // projects
    has(`grid grid-cols-1 ${v("sm", "grid-cols-2")} ${v("lg", "grid-cols-3")} gap-6`); // skills
    has(`flex flex-col ${v("sm", "flex-row")} items-center justify-between gap-3`); // footer
  });

  await t.test("4. sticky nav, motion hooks and site navigation are unchanged", () => {
    const html = render();
    assert.match(html, /<nav aria-label="Executive Portfolio Navigation" class="sticky top-0 z-20 /);
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    const withSite = render({ siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.includes('data-testid="site-nav"') && !withSite.includes("Executive Portfolio Navigation"));
    // The site nav replaces the built-in nav inside the container root.
    assert.ok(withSite.startsWith('<div data-testid="template-professional"'), withSite.slice(0, 120));
  });

  await t.test("5. TemplateRenderer still returns the bare template element", () => {
    const el = TemplateRenderer({ templateId: "professional", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateProfessional);
  });

  await t.test("6. every tpl-* class compiles to a rule on the named template container", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    const out = compiler.build([["@container", "template"].join("/"), ...tplTokens]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const escape = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\\\\\${ch}`);
    for (const token of tplTokens) {
      assert.ok(new RegExp(`\\.${escape(token)}`).test(out), `${token} produced CSS`);
    }
    for (const rem of [40, 48, 64]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`));
    assert.ok(!/@media \(width >= (40|48|64)rem\)/.test(out), "no viewport media rules for these classes");
  });

  await t.test("8. the built-in nav fits from 640px: compact spacing until 768px, only the name shrinks", async () => {
    const html = render();
    const nav = html.match(/<nav aria-label="Executive Portfolio Navigation"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const has = (needle: string) => assert.ok(nav.includes(needle), needle);
    // The 640px link breakpoint is unchanged; the row tightens between 640 and 767 only.
    has(`flex items-center justify-between gap-4 ${v("sm", "gap-3")} ${v("md", "gap-4")}`);
    has(`hidden ${v("sm", "flex")} shrink-0 items-center gap-3 ${v("md", "gap-6")} text-xs font-semibold tracking-normal ${v("md", "tracking-wide")} uppercase`);
    has(`shrink-0 whitespace-nowrap px-4 ${v("sm", "px-3")} ${v("md", "px-4")} py-1.5`); // Contact: never squeezed
    // The brand is the only flexible item: it can shrink and the name truncates (full name kept as text + tooltip).
    assert.match(nav, /<a href="#summary" class="min-w-0 flex items-center/);
    assert.match(nav, /<span class="[^"]*\btruncate\b[^"]*" title="Ada Lovelace">Ada Lovelace<\/span>/);
    // Every section link and the Contact action are still rendered.
    for (const href of ["#summary", "#experience", "#projects", "#skills", "#contact"]) {
      assert.match(nav, new RegExp(`<a href="${href}" class="whitespace-nowrap `), href);
    }
    assert.match(nav, />Contact<\/a><\/div><\/nav>$/);

    // From 768px the desktop values must win over the compact ones: tpl-md rules come after tpl-sm rules.
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const out = (await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} })).build([
      v("sm", "gap-3"), v("md", "gap-4"), v("sm", "px-3"), v("md", "px-4"),
    ]);
    const at = (cls: string) => out.indexOf(`.${cls.replace(":", "\\:")}`);
    assert.ok(at(v("sm", "gap-3")) > -1 && at(v("sm", "gap-3")) < at(v("md", "gap-4")), "gap order");
    assert.ok(at(v("sm", "px-3")) > -1 && at(v("sm", "px-3")) < at(v("md", "px-4")), "padding order");
  });

  await t.test("7. no always-on animation ignores reduced motion", () => {
    const always = tokens.filter((c) => /^animate-(?!none)/.test(c));
    for (const c of always) assert.ok(tokens.includes("motion-reduce:animate-none"), c);
  });
});
