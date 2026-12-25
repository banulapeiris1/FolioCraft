/**
 * Phase 15.7 (template 8 of 9): TemplateEditorial lays out by its own width.
 *
 * Editorial already sized its headline with unnamed container queries
 * (@2xl / @5xl on an unnamed root container) while every grid followed the
 * viewport. Now the root is the named `template` container, the headline uses
 * the same container sizes explicitly named (@2xl/template, @5xl/template:
 * 42rem / 64rem) and all 53 grid, span, column, spacing and type classes use
 * the `tpl-*` variants at the original thresholds (640 / 768 / 1024px).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateEditorial } from "./TemplateEditorial";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "editorial", "TemplateEditorial.tsx");
const GLOBALS_CSS = path.join(process.cwd(), "src", "app", "globals.css");
const src = readFileSync(SRC_FILE, "utf8");

const stamp = "2026-01-01T00:00:00.000Z";
const project = (n: number, imageUrl: string | null) => ({
  id: `p${n}`, portfolioId: "pf", title: `Project ${n}`, description: "Built it.", technologies: ["Rust"],
  githubUrl: "https://github.com/ada/p", projectUrl: null, imageUrl, orderIndex: n, createdAt: stamp, updatedAt: stamp,
});
const LONG_ABOUT = "Builds analytical engines. ".repeat(14).trim(); // >= 280 chars -> pull quote
const data: PortfolioViewData = {
  name: "Ada Lovelace",
  title: "Engineer",
  about: LONG_ABOUT,
  email: "ada@example.com",
  phone: null,
  location: "London",
  profileImageUrl: "https://example.com/ada.jpg",
  socialLinks: { github: "https://github.com/ada" },
  username: "ada",
  template: "editorial",
  projects: [project(1, "https://example.com/p1.png"), project(2, null)],
  skills: [
    { id: "s1", portfolioId: "pf", name: "Rust", category: "Languages", orderIndex: 0, createdAt: stamp, updatedAt: stamp },
    { id: "s2", portfolioId: "pf", name: "React", category: "Frontend", orderIndex: 1, createdAt: stamp, updatedAt: stamp },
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

test("Phase 15.7: TemplateEditorial container-query migration", async (t) => {
  const all = responsive(src);
  const tplTokens = [...new Set(all.filter((c) => /^tpl-/.test(c)))];
  const namedCq = [...new Set(all.filter((c) => /^@[a-z0-9]+\/template:/.test(c)))];
  // Utilities are passed in parts so Tailwind (which scans tests) never sees the bare, unprefixed utility as a class candidate.
  const v = (bp: string, ...util: string[]) => `${"tpl"}-${bp}:${util.join("-")}`;
  const cq = (size: string, ...util: string[]) => `@${size}/${"template"}:${util.join("-")}`;
  const render = (d: PortfolioViewData = data, props: Partial<React.ComponentProps<typeof TemplateEditorial>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateEditorial, { data: d, ...props })).replace(/^(<link [^>]*\/>)+/, "");

  await t.test("1. the template root is the named `template` container (and no longer an unnamed one)", () => {
    const el = TemplateEditorial({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(!cls.includes("@container"), "the unnamed container is replaced, not duplicated");
    assert.ok(cls.includes("template-editorial") && cls.includes("overflow-x-clip") && cls.includes("min-h-screen") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. 53 viewport classes are tpl-* and both headline container classes are named; nothing unnamed or viewport-based remains", () => {
    assert.deepEqual(all.filter((c) => /^(sm|md|lg|xl|2xl):/.test(c)), [], "viewport variants");
    assert.deepEqual(all.filter((c) => /^@[a-z0-9]+:/.test(c)), [], "unnamed container variants");
    assert.equal(all.filter((c) => /^tpl-/.test(c)).length, 53, all.join(" "));
    assert.deepEqual(all.filter((c) => /^@[a-z0-9]+\/template:/.test(c)), [cq("2xl", "text", "7xl"), cq("5xl", "text", "8xl")]);
  });

  await t.test("3. hero: 1 -> 12 columns at 768 with its spans (8 + 4, or 12 without a portrait); headline keeps 42rem / 64rem", () => {
    const html = render();
    const has = (h: string, needle: string) => assert.ok(h.includes(needle), needle);
    has(html, `class="grid grid-cols-1 ${v("md", "grid", "cols", "12")} gap-8 ${v("md", "gap", "10")} py-12 ${v("sm", "py", "16")} ${v("md", "py", "20")} items-end"`);
    has(html, `class="min-w-0 ${v("md", "col", "span", "8")}"`);
    has(html, `<figure class="${v("md", "col", "span", "4")} min-w-0"`);
    has(html, `w-full max-w-xs ${v("md", "max", "w", "none")} aspect-[4/5] object-cover`);
    has(html, `text-5xl ${cq("2xl", "text", "7xl")} ${cq("5xl", "text", "8xl")} break-words`);
    const noPhoto = render({ ...data, profileImageUrl: null });
    has(noPhoto, `class="min-w-0 ${v("md", "col", "span", "12")}"`);
    assert.ok(!noPhoto.includes("<figure"), "no portrait column without a photo");
  });

  await t.test("4. introduction: 1 -> 12 columns at 1024 (8 + 4 with a pull quote, else 12); the two text columns start at 768", () => {
    const html = render();
    assert.ok(html.includes(`class="grid grid-cols-1 ${v("lg", "grid", "cols", "12")} gap-10"`), "intro grid");
    const intro = (h: string) => (h.match(/<p data-testid="editorial-intro" class="([^"]*)"/) || [, ""])[1].split(/\s+/);
    const withQuote = intro(html);
    assert.ok(withQuote.includes(v("lg", "col", "span", "8")) && withQuote.includes(v("md", "columns", "2")) && withQuote.includes(v("sm", "text", "lg")), withQuote.join(" "));
    assert.ok(html.includes(`<blockquote class="${v("lg", "col", "span", "4")} border-l-4`), "pull quote column");
    const short = render({ ...data, about: "Builds analytical engines." });
    const noQuote = intro(short);
    assert.ok(noQuote.includes(v("lg", "col", "span", "12")) && noQuote.includes(v("md", "columns", "2")) && !short.includes("<blockquote"), noQuote.join(" "));
  });

  await t.test("5. work rows stay 12 columns with their 640px spans; career, expertise and footer grids switch with their spans", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    // Work index: always 12 columns, so spans change alone (2/10/12 -> 1/7|11/4).
    assert.equal(html.split(`class="grid grid-cols-12 gap-4 ${v("sm", "gap", "8")} py-8 ${v("sm", "py", "10")}"`).length - 1, 2);
    has(`class="col-span-2 ${v("sm", "col", "span", "1")} font-display-serif text-3xl ${v("sm", "text", "4xl")}`);
    has(`<article class="col-span-10 min-w-0 ${v("sm", "col", "span", "7")}">`); // project with image
    has(`<article class="col-span-10 min-w-0 ${v("sm", "col", "span", "11")}">`); // project without image
    has(`class="col-span-12 ${v("sm", "col", "span", "4")} min-w-0"`);
    // Career: 1 -> 12 at 640 (3 + 9).
    has(`class="grid grid-cols-1 ${v("sm", "grid", "cols", "12")} gap-2 ${v("sm", "gap", "8")}"`);
    has(`<p class="${v("sm", "col", "span", "3")} font-sans`);
    has(`<div class="${v("sm", "col", "span", "9")} min-w-0">`);
    // Expertise: 1 -> 2 at 768. Footer: 1 -> 12 at 768 (7 + 5).
    has(`<dl class="grid grid-cols-1 ${v("md", "grid", "cols", "2")} gap-x-12 gap-y-8">`);
    has(`grid grid-cols-1 ${v("md", "grid", "cols", "12")} gap-10">`);
    has(`<div class="${v("md", "col", "span", "7")} min-w-0">`);
    has(`<ul class="${v("md", "col", "span", "5")} flex flex-wrap ${v("md", "justify", "end")} content-start`);
    // Unprefixed spans exist only inside the always-12-column work rows.
    const rows = [...html.matchAll(/<li data-testid="editorial-work-item"[\s\S]*?<\/li>/g)].map((m) => m[0]).join("");
    const bare = (h: string) => [...h.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /^(col-span-|row-span-|order-)/.test(c));
    assert.deepEqual(bare(html).sort(), bare(rows).sort());
    assert.deepEqual([...new Set(bare(rows))].sort(), ["col-span-10", "col-span-12", "col-span-2"]);
  });

  await t.test("6. spacing, type, masthead, nav and footer are unchanged apart from the variant prefix", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`class="flex items-baseline gap-4 ${v("sm", "gap", "6")} border-t-2 border-[#1c1917] pt-4 mb-8 ${v("sm", "mb", "12")}"`);
    has(`font-display-serif text-3xl ${v("sm", "text", "4xl")} ${v("md", "text", "5xl")} font-medium tracking-tight`);
    has(`class="max-w-6xl mx-auto px-4 ${v("sm", "px", "8")}"`);
    has(`<header class="pt-8 ${v("sm", "pt", "12")}">`);
    has(`<span class="hidden ${v("sm", "inline")} break-words">London</span>`);
    has(`flex flex-wrap justify-center gap-x-6 ${v("sm", "gap", "x", "10")} gap-y-1`);
    has(`italic text-xl ${v("sm", "text", "2xl")} ${v("md", "text", "3xl")} text-[#57534e]`);
    has(`class="pb-16 ${v("sm", "pb", "24")} space-y-20 ${v("sm", "space", "y", "28")}"`);
    has(`flex flex-col ${v("sm", "flex", "row")} items-center justify-between gap-2`);
    assert.match(html, /<nav aria-label="Editorial Portfolio Navigation" class="border-b border-\[#1c1917\] py-2\.5">/);
    assert.ok(html.includes("data-hero-item") && html.includes('data-testid="editorial-intro"'), "hero markers and intro kept");
    const withSite = render(data, { siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.startsWith('<div data-testid="template-editorial"') && withSite.includes('data-testid="site-nav"') && !withSite.includes("Editorial Portfolio Navigation"));
    const el = TemplateRenderer({ templateId: "editorial", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateEditorial);
  });

  await t.test("7. every class compiles to a rule on the named template container at the original thresholds", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    const out = compiler.build([["@container", "template"].join("/"), ...tplTokens, ...namedCq]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const escape = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\\\\\${ch}`);
    for (const token of [...tplTokens, ...namedCq]) assert.ok(new RegExp(`\\.${escape(token)}`).test(out), `${token} produced CSS`);
    // tpl-*: 40 / 48 / 64rem; headline: Tailwind container sizes 42 / 64rem, all on `template`.
    for (const rem of [40, 48, 64, 42]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`), `${rem}rem`);
    assert.ok(!/@container \(width/.test(out), "no unnamed container rules");
    assert.ok(!/@media \(width >= (40|48|64)rem\)/.test(out), "no viewport media rules");
    // Headline steps up in order: 72px at 42rem, 96px at 64rem.
    const headline = compiler.build([cq("2xl", "text", "7xl"), cq("5xl", "text", "8xl")]);
    const at = (s: string) => headline.indexOf(s);
    assert.ok(at("(width >= 42rem)") < at("font-size: var(--text-7xl)") && at("font-size: var(--text-7xl)") < at("(width >= 64rem)") && at("(width >= 64rem)") < at("font-size: var(--text-8xl)"), headline);
    // The nested intro columns and the 1024px intro grid stay on separate thresholds.
    assert.match(compiler.build([v("md", "columns", "2")]), /\(width >= 48rem\)[\s\S]*columns: 2/);
    assert.match(compiler.build([v("lg", "grid", "cols", "12")]), /\(width >= 64rem\)[\s\S]*grid-template-columns: repeat\(12, minmax\(0, 1fr\)\)/);
  });

  await t.test("8. no always-on animation ignores reduced motion", () => {
    const classes = [...src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2] ?? "").split(/\s+/));
    for (const c of classes.filter((x) => /^animate-(?!none)/.test(x))) assert.ok(classes.includes("motion-reduce:animate-none"), c);
  });
});
