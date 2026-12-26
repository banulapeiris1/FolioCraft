/**
 * Phase 15.7 (template 7 of 9): TemplateExecutive lays out by its own width.
 *
 * The root is the named `template` container and every responsive class uses
 * the `tpl-*` variants at the original thresholds (640 / 768 / 1024px). The
 * sidebar | reading-column split (320px sidebar), the sticky sidebar and its
 * offsets, the key-figures and engagements grids and the odd-last engagement
 * span therefore follow the template's available width, not the viewport.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateExecutive } from "./TemplateExecutive";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "executive", "TemplateExecutive.tsx");
const GLOBALS_CSS = path.join(process.cwd(), "src", "app", "globals.css");
const src = readFileSync(SRC_FILE, "utf8");

const stamp = "2026-01-01T00:00:00.000Z";
const project = (n: number) => ({
  id: `p${n}`, portfolioId: "pf", title: `Engagement ${n}`, description: "Led it.", technologies: ["Strategy"],
  githubUrl: null, projectUrl: "https://example.com", imageUrl: null, orderIndex: n, createdAt: stamp, updatedAt: stamp,
});
const data: PortfolioViewData = {
  name: "Ada Lovelace",
  title: "Chief Analytical Officer",
  about: "Leads analytical engines.",
  email: "ada@example.com",
  phone: "+44 20 0000 0000",
  location: "London",
  profileImageUrl: "https://example.com/ada.jpg",
  socialLinks: { linkedin: "https://linkedin.com/in/ada" },
  username: "ada",
  template: "executive",
  projects: [1, 2, 3].map(project),
  skills: [{ id: "s1", portfolioId: "pf", name: "Strategy", category: "Leadership", orderIndex: 0, createdAt: stamp, updatedAt: stamp }],
  experiences: [
    { id: "e1", portfolioId: "pf", company: "IBM", position: "CEO", description: "Shipped.", startDate: "2020-01-01", endDate: null, isCurrent: true, createdAt: stamp, updatedAt: stamp },
  ],
};

/** Every responsive class in the source, including those inside `${cond ? "a" : "b"}` expressions. */
const responsive = (source: string) =>
  [...source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) =>
    [...(m[1] ?? m[2] ?? "").matchAll(/(?<![\w/-])((?:tpl-)?(?:sm|md|lg|xl|2xl)|@[a-z0-9]+(?:\/[a-z]+)?):[^\s"'`}]+/g)].map((x) => x[0])
  );

test("Phase 15.7: TemplateExecutive container-query migration", async (t) => {
  const all = responsive(src);
  const tplTokens = [...new Set(all.filter((c) => /^tpl-/.test(c)))];
  // Utilities are passed in parts so Tailwind (which scans tests) never sees the bare, unprefixed utility as a class candidate.
  const v = (bp: string, ...util: string[]) => `${"tpl"}-${bp}:${util.join("-")}`;
  const render = (d: PortfolioViewData = data, props: Partial<React.ComponentProps<typeof TemplateExecutive>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateExecutive, { data: d, ...props })).replace(/^(<link [^>]*\/>)+/, "");
  const classOf = (html: string, attr: string) => {
    const m = html.match(new RegExp(`<[a-z]+ [^>]*${attr}[^>]*class="([^"]*)"`)) ?? html.match(new RegExp(`<[a-z]+ [^>]*class="([^"]*)"[^>]*${attr}`));
    assert.ok(m, attr);
    return m[1].split(/\s+/);
  };

  await t.test("1. the template root is the named `template` container", () => {
    const el = TemplateExecutive({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(cls.includes("template-executive") && cls.includes("overflow-x-clip") && cls.includes("min-h-screen") && cls.includes("extra"), "existing root classes kept");
    assert.ok(!cls.includes("overflow-x-hidden") && !cls.includes("overflow-hidden"), "root must not become a scroll container (sticky sidebar)");
  });

  await t.test("2. all 39 responsive classes are tpl-*; no viewport variants remain", () => {
    assert.deepEqual(all.filter((c) => /^(sm|md|lg|xl|2xl):/.test(c)), [], "viewport variants");
    assert.deepEqual(all.filter((c) => /^@/.test(c)), [], "no other container variants");
    assert.equal(all.filter((c) => /^tpl-/.test(c)).length, 39, all.join(" "));
  });

  await t.test("3. sidebar | reading column split at 1024 with a 320px sidebar; sticky only when side by side", () => {
    const html = render();
    assert.ok(
      html.includes(`<div id="top" class="max-w-6xl mx-auto px-4 ${v("sm", "px-6")} py-8 ${v("sm", "py-12")} ${v("lg", "py-16")} grid grid-cols-1 ${v("lg", "grid", "cols", "[320px_minmax(0,1fr)]")} gap-8 ${v("lg", "gap-12")} items-start">`),
      "page grid"
    );
    const aside = classOf(html, 'data-testid="executive-sidebar"');
    assert.ok(aside.includes(v("lg", "sticky")) && aside.includes(v("lg", "top", "8")), aside.join(" "));
    assert.ok(!aside.some((c) => /^(sticky|top-|relative|fixed)/.test(c)), "no unconditional positioning on the sidebar");
    const asideSite = classOf(render(data, { siteNav: React.createElement("nav", { "aria-label": "Site" }) }), 'data-testid="executive-sidebar"');
    assert.ok(asideSite.includes(v("lg", "sticky")) && asideSite.includes(v("lg", "top", "24")) && !asideSite.includes(v("lg", "top", "8")), "below the sticky site nav");
    // Sidebar header: row (stacked layout) -> column at 1024, portrait 80 -> 96 -> 128px.
    assert.ok(html.includes(`class="flex ${v("lg", "flex-col")} items-center ${v("lg", "items-start")} gap-5"`));
    assert.ok(html.includes(`w-20 h-20 ${v("sm", "w-24")} ${v("sm", "h-24")} ${v("lg", "w-32")} ${v("lg", "h-32")} object-cover`));
    const initials = render({ ...data, profileImageUrl: null });
    assert.ok(initials.includes(`w-20 h-20 ${v("sm", "w-24")} ${v("sm", "h-24")} flex items-center justify-center`));
    // Nothing inside the sidebar is scroll-revealed (sticky content may never scroll into view).
    const asideHtml = html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));
    assert.ok(!asideHtml.includes("data-reveal"));
  });

  await t.test("4. key figures 2 -> 4 and engagements 1 -> 2 at 768; the odd last engagement spans both columns", () => {
    const html = render();
    assert.ok(html.includes(`<dl class="grid grid-cols-2 ${v("md", "grid-cols-4")} border-y`), "figures");
    assert.ok(html.includes(`class="grid grid-cols-1 ${v("md", "grid-cols-2")} gap-px bg-[#e7e2d8]`), "engagements");
    const articles = [...html.matchAll(/<article class="([^"]*)"/g)].map((m) => m[1]);
    assert.equal(articles.length, 3);
    for (const a of articles) assert.ok(a.split(/\s+/).includes(v("md", "last:odd:col", "span", "2")), a);
    // The span shares the grid's breakpoint, and nothing spans without one.
    const bare = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /^(col-span-|row-span-|last:|odd:)/.test(c));
    assert.deepEqual(bare, []);
  });

  await t.test("5. typography, spacing, nav and footer are unchanged apart from the variant prefix", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`font-text-serif text-2xl ${v("sm", "text-3xl")} font-semibold text-[#1f2329] tracking-tight`); // section titles
    has(`font-text-serif text-2xl ${v("sm", "text-3xl")} font-semibold text-white leading-tight`); // name
    has(`font-text-serif text-lg ${v("sm", "text-xl")} leading-relaxed`); // summary
    has(`mt-2 font-text-serif text-3xl ${v("sm", "text-4xl")} font-semibold`); // figures
    has(`p-5 ${v("sm", "p-7")} border-l-4`); // career cards
    has(`flex flex-col ${v("sm", "flex-row")} ${v("sm", "items-start")} ${v("sm", "justify-between")} gap-3`);
    has(`class="min-w-0 space-y-16 ${v("sm", "space-y-20")}"`);
    has(`bg-[#1f2329] text-[#e9e6df] p-6 ${v("sm", "p-8")}`);
    has(`<ul class="flex items-center gap-4 ${v("sm", "gap", "7")} overflow-x-auto">`);
    has(`text-[11px] ${v("sm", "text-xs")} font-semibold uppercase tracking-[0.18em]`);
    has(`py-6 flex flex-col ${v("sm", "flex-row")} items-center justify-between gap-2 text-xs`); // footer
    assert.match(html, /<nav aria-label="Executive Suite Navigation" class="border-b border-\[#e7e2d8\] bg-\[#fbfaf7\]\/95">/);
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    const withSite = render(data, { siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.startsWith('<div data-testid="template-executive"') && withSite.includes('data-testid="site-nav"') && !withSite.includes("Executive Suite Navigation"));
    const el = TemplateRenderer({ templateId: "executive", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateExecutive);
  });

  await t.test("6. every class compiles to a rule on the named template container at the original thresholds", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    const out = compiler.build([["@container", "template"].join("/"), ...tplTokens]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const escape = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\\\\\${ch}`);
    for (const token of tplTokens) assert.ok(new RegExp(`\\.${escape(token)}`).test(out), `${token} produced CSS`);
    for (const rem of [40, 48, 64]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`), `${rem}rem`);
    assert.ok(!/@media \(width >= (40|48|64)rem\)/.test(out), "no viewport media rules");
    // Sidebar: 320px column + sticky at 64rem; odd-last span at 48rem keeps both pseudo-classes.
    const rule = (token: string) => compiler.build([token]);
    const sticky = rule(v("lg", "sticky"));
    assert.ok(sticky.indexOf("(width >= 64rem)") < sticky.indexOf("position: sticky"), sticky);
    assert.match(rule(v("lg", "grid", "cols", "[320px_minmax(0,1fr)]")), /\(width >= 64rem\)[\s\S]*grid-template-columns: 320px minmax\(0,1fr\)/);
    const span = rule(v("md", "last:odd:col", "span", "2"));
    assert.match(span, /\(width >= 48rem\)/);
    assert.ok(span.includes(":last-child") && span.includes(":nth-child(odd)") && span.includes("grid-column: span 2 / span 2"), span);
  });

  await t.test("7. no always-on animation ignores reduced motion", () => {
    const classes = [...src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2] ?? "").split(/\s+/));
    for (const c of classes.filter((x) => /^animate-(?!none)/.test(x))) assert.ok(classes.includes("motion-reduce:animate-none"), c);
  });
});
