/**
 * Phase 15.7 (template 4 of 9): TemplateAcademic lays out by its own width.
 *
 * The template root is the named `template` container, and every responsive
 * class (including the CV side-label rail in CvSection) uses the `tpl-*`
 * container variants with the same thresholds as sm/md, so device frames,
 * split view, previews and gallery thumbnails get the layout for their width.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateAcademic } from "./TemplateAcademic";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "academic", "TemplateAcademic.tsx");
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
  template: "academic",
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

test("Phase 15.7: TemplateAcademic container-query migration", async (t) => {
  const tokens = classTokens(src);
  const tplTokens = [...new Set(tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c)))];
  const v = (bp: string, util: string) => `${"tpl"}-${bp}:${util}`;
  // React 19 hoists an image preload <link> to the front of static markup; ignore it.
  const render = (props: Partial<React.ComponentProps<typeof TemplateAcademic>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateAcademic, { data, ...props })).replace(/^(<link [^>]*\/>)+/, "");

  await t.test("1. the template root is the named `template` container", () => {
    const el = TemplateAcademic({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(cls.includes("template-academic") && cls.includes("overflow-x-clip") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. no viewport breakpoint variants remain; all 20 responsive classes migrated", () => {
    const viewport = tokens.filter((c) => /^(sm|md|lg|xl|2xl):|^max-(sm|md|lg|xl):/.test(c));
    assert.deepEqual(viewport, []);
    const all = tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c));
    assert.equal(all.length, 20, all.join(" "));
  });

  await t.test("3. the CV side-label rail switches on the template's width (10rem at 640, 12rem at 768)", () => {
    const html = render();
    const rail = `grid grid-cols-1 ${v("sm", "grid-cols-[10rem_minmax(0,1fr)]")} ${v("md", "grid-cols-[12rem_minmax(0,1fr)]")} gap-2 ${v("sm", "gap-8")} py-8`;
    // Every CV section (profile, expertise, positions, selected work) uses the rail.
    assert.equal(html.split(rail).length - 1, 4, "four CV sections use the container rail");
    assert.equal((html.match(new RegExp(`tracking-\\[0\\.14em\\] text-\\[#7a1f2b\\] ${v("sm", "pt-0.5")}`, "g")) ?? []).length, 4, "rail labels");
  });

  await t.test("4. typography, spacing and row switches are container variants (same thresholds)", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`max-w-4xl mx-auto px-4 ${v("sm", "px-6")} py-3 flex flex-wrap`); // built-in nav
    has(`max-w-4xl mx-auto px-4 ${v("sm", "px-6")} py-12 ${v("sm", "py-16")}`); // page
    has(`w-24 h-24 ${v("sm", "w-28")} ${v("sm", "h-28")}`); // photo
    has(`text-3xl ${v("sm", "text-4xl")} ${v("md", "text-5xl")}`); // name
    has(`text-lg ${v("sm", "text-xl")} italic`); // title
    has(`text-base ${v("sm", "text-[17px]")} leading-relaxed whitespace-pre-line break-words ${v("sm", "text-justify")}`); // profile
    has(`class="${v("sm", "flex")} ${v("sm", "gap-2")}"`); // expertise rows
    has(`flex flex-col ${v("sm", "flex-row")} ${v("sm", "items-baseline")} ${v("sm", "justify-between")} gap-x-6`); // positions
    has(`flex flex-col ${v("sm", "flex-row")} items-center justify-between gap-2 text-xs`); // footer
  });

  await t.test("5. navigation, motion hooks and the bibliography layout are unchanged", () => {
    const html = render();
    assert.match(html, /<nav aria-label="Academic Portfolio Navigation" class="border-b /);
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    assert.ok(html.includes('class="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2" data-testid="academic-work-entry"'), "numbered entries unchanged");
    const withSite = render({ siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.includes('data-testid="site-nav"') && !withSite.includes("Academic Portfolio Navigation"));
    assert.ok(withSite.startsWith('<div data-testid="template-academic"'), "site nav stays inside the container root");
    const el = TemplateRenderer({ templateId: "academic", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateAcademic);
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
    assert.match(out, /grid-template-columns: 10rem minmax\(0,\s*1fr\)/);
    assert.match(out, /grid-template-columns: 12rem minmax\(0,\s*1fr\)/);
    for (const rem of [40, 48]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`));
    assert.ok(!/@media \(width >= (40|48)rem\)/.test(out), "no viewport media rules for these classes");
    // 12rem (768) must come after 10rem (640) so it wins on wide containers.
    assert.ok(out.indexOf("10rem minmax") < out.indexOf("12rem minmax"), "rail order");
  });

  await t.test("7. no always-on animation ignores reduced motion", () => {
    const always = tokens.filter((c) => /^animate-(?!none)/.test(c));
    for (const c of always) assert.ok(tokens.includes("motion-reduce:animate-none"), c);
  });
});
