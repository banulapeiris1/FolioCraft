/**
 * Phase 15.7 (template 9 of 9): TemplateShowcase lays out by its own width.
 *
 * The root is the named `template` container and all 29 spacing, type, grid
 * and span classes use the `tpl-*` variants at the original thresholds
 * (640 / 768 / 1024 / 1280px). The spotlight's 5-column grid, its 3 + 2 spans
 * and the media cell's aspect-ratio release all switch together at 1024px, so
 * a narrow template always keeps the 16:9 media cell.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateShowcase } from "./TemplateShowcase";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "showcase", "TemplateShowcase.tsx");
const GLOBALS_CSS = path.join(process.cwd(), "src", "app", "globals.css");
const src = readFileSync(SRC_FILE, "utf8");

const stamp = "2026-01-01T00:00:00.000Z";
const project = (n: number, imageUrl: string | null, technologies = ["Rust", "React"]) => ({
  id: `p${n}`, portfolioId: "pf", title: `Project ${n}`, description: "Built it.", technologies,
  githubUrl: "https://github.com/ada/p", projectUrl: null, imageUrl, orderIndex: n, createdAt: stamp, updatedAt: stamp,
});
const data: PortfolioViewData = {
  name: "Ada Lovelace",
  title: "Engineer",
  about: "Builds analytical engines.",
  email: "ada@example.com",
  phone: null,
  location: "London",
  profileImageUrl: "https://example.com/ada.jpg",
  socialLinks: { github: "https://github.com/ada" },
  username: "ada",
  template: "showcase",
  projects: [project(1, "https://example.com/p1.png"), project(2, null), project(3, null), project(4, null)],
  skills: [
    { id: "s1", portfolioId: "pf", name: "Rust", category: "Languages", orderIndex: 0, createdAt: stamp, updatedAt: stamp },
  ],
  experiences: [
    { id: "e1", portfolioId: "pf", company: "IBM", position: "Engineer", description: "Shipped.", startDate: "2020-01-01", endDate: null, isCurrent: true, createdAt: stamp, updatedAt: stamp },
  ],
};

/** Every responsive class in the source, including those inside `${cond ? "a" : "b"}` expressions. */
const responsive = (source: string) =>
  [...source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) =>
    [...(m[1] ?? m[2] ?? "").matchAll(/(?<![\w/-])((?:tpl-)?(?:sm|md|lg|xl|2xl)|@[a-z0-9]+(?:\/[a-z]+)?):[^\s"'`}]+/g)].map((x) => x[0])
  );

test("Phase 15.7: TemplateShowcase container-query migration", async (t) => {
  const all = responsive(src);
  const tplTokens = [...new Set(all.filter((c) => /^tpl-/.test(c)))];
  // Utilities are passed in parts so Tailwind (which scans tests) never sees the bare, unprefixed utility as a class candidate.
  const v = (bp: string, ...util: string[]) => `${"tpl"}-${bp}:${util.join("-")}`;
  const render = (d: PortfolioViewData = data, props: Partial<React.ComponentProps<typeof TemplateShowcase>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateShowcase, { data: d, ...props })).replace(/^(<link [^>]*\/>)+/, "");
  const classOf = (html: string, re: RegExp) => ((html.match(re) || [, ""])[1] as string).split(/\s+/);

  await t.test("1. the template root is the named `template` container and keeps its existing classes", () => {
    const el = TemplateShowcase({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(!cls.includes("@container"), "named, not unnamed");
    for (const c of ["template-showcase", "min-h-screen", "bg-[#f6f8fa]", "font-sans", "overflow-x-clip", "extra"]) assert.ok(cls.includes(c), c);
  });

  await t.test("2. all 29 responsive classes are tpl-* (20 sm, 1 md, 7 lg, 1 xl); no viewport or unnamed container variants remain", () => {
    assert.deepEqual(all.filter((c) => /^(sm|md|lg|xl|2xl):/.test(c)), [], "viewport variants");
    assert.deepEqual(all.filter((c) => /^@/.test(c)), [], "container-size variants");
    const count = (bp: string) => all.filter((c) => c.startsWith(`tpl-${bp}:`)).length;
    assert.deepEqual([count("sm"), count("md"), count("lg"), count("xl")], [20, 1, 7, 1], all.join(" "));
  });

  await t.test("3. spotlight: 1 -> 5 columns at 1024 with media 3 + text 2; aspect release and min height switch with the grid", () => {
    for (const imageUrl of ["https://example.com/p1.png", null]) {
      const html = render({ ...data, projects: [project(1, imageUrl)] });
      assert.ok(html.includes(`<article class="grid grid-cols-1 ${v("lg", "grid", "cols", "5")} bg-white`), "spotlight grid");
      const media = classOf(html, /<article [^>]*>\s*<div class="([^"]*)"/);
      // Same threshold for all four: below 1024 the cell keeps aspect-video, so its absolutely placed content never collapses it.
      assert.deepEqual(media.slice(0, 4), [v("lg", "col", "span", "3"), "aspect-video", v("lg", "aspect", "auto"), v("lg", "min", "h", "[340px]")], media.join(" "));
      assert.ok(media.includes("relative") && media.includes("overflow-hidden"), "positioning context kept");
      assert.ok(html.includes(`<div class="${v("lg", "col", "span", "2")} p-6 ${v("sm", "p", "8")} flex flex-col min-w-0">`), "text column");
      assert.ok(html.includes(`text-2xl ${v("sm", "text", "3xl")} font-bold tracking-tight text-slate-900 break-words">Project 1<`), "spotlight title");
      assert.ok(html.includes(`mt-3 text-sm ${v("sm", "text", "base")} leading-relaxed`), "spotlight description");
      if (imageUrl) {
        assert.ok(html.includes('alt="Screenshot of Project 1" class="absolute inset-0 w-full h-full object-cover"'), "image fills the cell");
      } else {
        assert.ok(html.includes(`class="absolute inset-0 flex items-center justify-center font-mono text-6xl ${v("sm", "text", "7xl")} font-bold text-white/90"`), "initials branch");
      }
    }
    // No unprefixed span or aspect override exists anywhere in the template.
    const classes = [...render().matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/));
    assert.deepEqual(classes.filter((c) => /^(col-span-|row-span-|order-|aspect-auto|min-h-\[)/.test(c)), []);
  });

  await t.test("4. gallery: 1 -> 2 columns at 768 -> 3 at 1280, in source order with no spans on the cards", () => {
    const html = render();
    assert.ok(html.includes(`<ul class="grid grid-cols-1 ${v("md", "grid", "cols", "2")} ${v("xl", "grid", "cols", "3")} gap-4">`), "gallery grid");
    const cards = [...html.matchAll(/<li data-testid="showcase-repo-card" class="([^"]*)"[\s\S]*?<h3 class="font-semibold text-indigo-700 break-words">([^<]*)</g)];
    assert.deepEqual(cards.map((m) => m[2]), ["Project 2", "Project 3", "Project 4"], "spotlight first, then the rest in order");
    for (const [, cls] of cards) assert.ok(!/(^|\s)(tpl-[a-z]+:)?(col-span|row-span|order)-/.test(cls), cls);
  });

  await t.test("5. README / Built-with: 1 -> 3 columns at 1024 with README spanning 2, in all four combinations", () => {
    const grid = `<div class="grid grid-cols-1 ${v("lg", "grid", "cols", "3")} gap-8">`;
    const readme = `data-testid="showcase-readme" class="${v("lg", "col", "span", "2")} bg-white border border-slate-200 rounded-xl overflow-hidden min-w-0"`;
    const stack = `data-testid="showcase-tech-index" class="min-w-0 scroll-mt-20"`;
    const noTech = data.projects.map((p) => ({ ...p, technologies: [] }));
    const cases: Array<[string, PortfolioViewData, boolean, boolean]> = [
      ["both", data, true, true],
      ["Built-with only", { ...data, about: null, skills: [] }, false, true],
      ["README only", { ...data, projects: noTech }, true, false],
      ["neither", { ...data, about: null, skills: [], projects: noTech }, false, false],
    ];
    for (const [label, d, hasReadme, hasStack] of cases) {
      const html = render(d);
      assert.ok(html.includes(grid), `${label}: wrapper grid`);
      assert.equal(html.includes(readme), hasReadme, `${label}: README`);
      assert.equal(html.includes(stack), hasStack, `${label}: Built-with`);
      if (hasReadme) {
        assert.ok(html.includes(`<div class="p-5 ${v("sm", "p", "6")} space-y-6">`) && html.includes(`text-sm ${v("sm", "text", "base")} leading-relaxed text-slate-700`), `${label}: README body`);
      }
    }
  });

  await t.test("6. owner strip (both avatar branches), nav, main and footer; siteNav and TemplateRenderer unchanged", () => {
    const html = render();
    const has = (h: string, needle: string) => assert.ok(h.includes(needle), needle);
    const avatar = `w-16 h-16 ${v("sm", "w", "20")} ${v("sm", "h", "20")} rounded-full`;
    has(html, `alt="Ada Lovelace&#x27;s profile photo" class="${avatar} object-cover border border-slate-200 flex-shrink-0"`);
    has(render({ ...data, profileImageUrl: null }), `<span aria-hidden="true" class="${avatar} bg-indigo-600 text-white`);
    has(html, `<header id="overview" class="flex flex-col ${v("sm", "flex", "row")} ${v("sm", "items", "center")} gap-5 scroll-mt-20">`);
    has(html, `class="text-2xl ${v("sm", "text", "3xl")} font-bold tracking-tight text-slate-900 break-words"`);
    has(html, `class="mt-1 text-base ${v("sm", "text", "lg")} text-slate-600 break-words"`);
    has(html, `<main id="main-content" class="max-w-6xl mx-auto px-4 ${v("sm", "px", "6")} py-8 ${v("sm", "py", "12")} space-y-12 ${v("sm", "space", "y", "16")}">`);
    has(html, `<nav aria-label="Project Showcase Navigation" class="bg-white border-b border-slate-200"><div class="max-w-6xl mx-auto px-4 ${v("sm", "px", "6")}">`);
    has(html, `class="max-w-6xl mx-auto px-4 ${v("sm", "px", "6")} py-6 flex flex-col ${v("sm", "flex", "row")} items-center justify-between gap-2 text-xs text-slate-500 text-center"`);
    const withSite = render(data, { siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.startsWith('<div data-testid="template-showcase"') && withSite.includes('data-testid="site-nav"'));
    assert.ok(!withSite.includes("Project Showcase Navigation") && !withSite.includes('id="main-content"'), "site nav replaces the built-in nav and the page owns <main>");
    const el = TemplateRenderer({ templateId: "showcase", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateShowcase);
  });

  await t.test("7. every class compiles to a rule on the named template container at the original thresholds", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    // build() accumulates candidates, so the ordering checks below each use a fresh compiler.
    const only = async (candidates: string[]) => (await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} })).build(candidates);
    const out = compiler.build([["@container", "template"].join("/"), ...tplTokens]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const escape = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\\\\\${ch}`);
    for (const token of tplTokens) assert.ok(new RegExp(`\\.${escape(token)}`).test(out), `${token} produced CSS`);
    for (const rem of [40, 48, 64, 80]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`), `${rem}rem`);
    assert.ok(!/@container \(width/.test(out), "no unnamed container rules");
    assert.ok(!/@media \(width >= (40|48|64|80)rem\)/.test(out), "no viewport media rules");
    // Gallery: 2 columns from 48rem, then 3 from 80rem, emitted later so it wins.
    const built = await only([v("xl", "grid", "cols", "3"), v("md", "grid", "cols", "2")]);
    const gallery = built.slice(built.indexOf("@layer utilities {"));
    const two = gallery.indexOf("repeat(2, minmax(0, 1fr))");
    const three = gallery.indexOf("repeat(3, minmax(0, 1fr))");
    assert.ok(gallery.indexOf("(width >= 48rem)") < two && two < gallery.indexOf("(width >= 80rem)") && gallery.indexOf("(width >= 80rem)") < three, gallery);
    // Spotlight grid, spans and the aspect release share the 64rem rule block.
    const spot = await only([v("lg", "grid", "cols", "5"), v("lg", "col", "span", "3"), v("lg", "aspect", "auto"), v("lg", "min", "h", "[340px]")]);
    const block = spot.slice(spot.indexOf("(width >= 64rem)"));
    for (const decl of ["repeat(5, minmax(0, 1fr))", "span 3 / span 3", "aspect-ratio: auto", "min-height: 340px"]) assert.ok(block.includes(decl), decl);
    assert.equal(spot.split("@container template").length - 1, 1, "one 64rem block");
  });

  await t.test("8. no always-on animation ignores reduced motion; Showcase still uses the shared motion markers", () => {
    const classes = [...src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2] ?? "").split(/\s+/));
    for (const c of classes.filter((x) => /^animate-(?!none)/.test(x))) assert.ok(classes.includes("motion-reduce:animate-none"), c);
    assert.ok(classes.includes("transition-colors"), "repo-card hover transition kept");
    const html = render();
    assert.ok(html.includes("data-hero-item"), "hero markers kept");
  });
});
