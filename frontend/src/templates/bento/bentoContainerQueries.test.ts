/**
 * Phase 15.7 (template 5 of 9): TemplateBento lays out by its own width.
 *
 * The template root is the named `template` container. The tile grid's
 * columns (1 / 2 at 640 / 4 at 1024), every column and row span, the nested
 * contact and more-projects grids and the shared TILE padding all use the
 * `tpl-*` container variants at the same thresholds, so spans always change
 * together with the columns they live in.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateBento } from "./TemplateBento";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "bento", "TemplateBento.tsx");
const GLOBALS_CSS = path.join(process.cwd(), "src", "app", "globals.css");
const src = readFileSync(SRC_FILE, "utf8");

const stamp = "2026-01-01T00:00:00.000Z";
const project = (n: number) => ({
  id: `p${n}`, portfolioId: "pf", title: `Project ${n}`, description: "Built it.", technologies: ["Rust"],
  githubUrl: "https://github.com/ada/p", projectUrl: null, imageUrl: null, orderIndex: n, createdAt: stamp, updatedAt: stamp,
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
  template: "bento",
  // 1 featured + 4 side tiles + 2 "more projects" -> every tile kind renders.
  projects: [1, 2, 3, 4, 5, 6, 7].map(project),
  skills: [{ id: "s1", portfolioId: "pf", name: "Rust", category: "Languages", orderIndex: 0, createdAt: stamp, updatedAt: stamp }],
  experiences: [
    { id: "e1", portfolioId: "pf", company: "IBM", position: "Engineer", description: "Shipped.", startDate: "2020-01-01", endDate: null, isCurrent: true, createdAt: stamp, updatedAt: stamp },
  ],
};
const empty: PortfolioViewData = { ...data, projects: [], skills: [], experiences: [], email: null, socialLinks: {} };

/** Class tokens in className attributes and in the shared TILE constant. */
function classTokens(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})|const TILE = "([^"]*)"/g)) {
    out.push(...(m[1] ?? m[2] ?? m[3] ?? "").split(/\s+/).filter((t) => t && !t.startsWith("$")));
  }
  return out;
}

test("Phase 15.7: TemplateBento container-query migration", async (t) => {
  const tokens = classTokens(src);
  const tplTokens = [...new Set(tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c)))];
  const v = (bp: string, util: string) => `${"tpl"}-${bp}:${util}`;
  // React 19 hoists an image preload <link> to the front of static markup; ignore it.
  const render = (d: PortfolioViewData = data, props: Partial<React.ComponentProps<typeof TemplateBento>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateBento, { data: d, ...props })).replace(/^(<link [^>]*\/>)+/, "");
  const classesOf = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1].split(/\s+/));

  await t.test("1. the template root is the named `template` container", () => {
    const el = TemplateBento({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(cls.includes("template-bento") && cls.includes("overflow-x-clip") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. no viewport breakpoint variants remain; all 31 responsive classes migrated (incl. TILE)", () => {
    const viewport = tokens.filter((c) => /^(sm|md|lg|xl|2xl):|^max-(sm|md|lg|xl):/.test(c));
    assert.deepEqual(viewport, []);
    const all = tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c));
    assert.equal(all.length, 31, all.join(" "));
    assert.match(src, /const TILE = "rounded-3xl p-6 tpl-sm:p-7 min-w-0";/);
  });

  await t.test("3. the tile grid switches columns on the template's width (1 / 2 at 640 / 4 at 1024)", () => {
    const html = render();
    assert.ok(
      html.includes(`data-testid="bento-grid" class="grid grid-cols-1 ${v("sm", "grid-cols-2")} ${v("lg", "grid-cols-4")} gap-3 ${v("sm", "gap-4")} auto-rows-auto"`),
      "tile grid"
    );
  });

  await t.test("4. every span changes together with the columns it lives in (never wider than the grid)", () => {
    for (const html of [render(), render(empty)]) {
      const all = classesOf(html);
      // No span is ever active at the 1-column phone layout.
      const bareSpans = all.flat().filter((c) => /^(col|row)-span-/.test(c));
      assert.deepEqual(bareSpans, [], "no unprefixed spans");
      for (const cls of all) {
        for (const c of cls) {
          const m = c.match(/^tpl-(sm|md|lg|xl):(col|row)-span-(\d+)$/);
          if (!m) continue;
          // Spans exist only at the breakpoints where their grid has enough columns.
          if (m[2] === "col") {
            const n = Number(m[3]);
            if (m[1] === "sm") assert.equal(n, 2, c);
            else assert.ok(m[1] === "lg" && n <= 4, c);
          } else {
            assert.equal(c, v("lg", "row-span-2"), "row spans only in the 4-column layout");
          }
        }
      }
    }
    const html = render();
    const count = (needle: string) => html.split(needle).length - 1;
    // profile, contact, email row, featured, more projects, skills, experience
    assert.equal(count(v("sm", "col-span-2")), 7);
    // ...plus the empty-state tile (the eighth span) when there is no content.
    assert.ok(render(empty).includes(`${v("sm", "col-span-2")} border-2 border-dashed`), "empty-state tile spans 2");
    assert.ok(html.includes(`data-testid="bento-tile-profile" class="rounded-3xl p-6 ${v("sm", "p-7")} min-w-0 bg-white border border-black/5 ${v("sm", "col-span-2")} ${v("lg", "row-span-2")} flex flex-col"`), "profile 2x2");
    assert.ok(html.includes(`min-w-0 ${v("sm", "col-span-2")} ${v("lg", "row-span-2")} bg-zinc-900`), "featured 2x2");
    assert.ok(html.includes(`${v("sm", "col-span-2")} ${v("lg", "col-span-4")}"`), "more projects spans the full 4 columns");
    // Nested grids pair their own columns and spans at the same thresholds.
    assert.ok(html.includes(`mt-4 grid grid-cols-1 ${v("sm", "grid-cols-2")} gap-2"`), "contact list grid");
    assert.ok(html.includes(`<li class="${v("sm", "col-span-2")}"><a href="mailto:`), "email row spans the contact grid");
    assert.ok(html.includes(`mt-4 grid grid-cols-1 ${v("sm", "grid-cols-2")} ${v("lg", "grid-cols-3")} gap-x-6`), "more-projects list grid");
  });

  await t.test("5. tile padding, typography and image sizing are container variants", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`rounded-3xl p-6 ${v("sm", "p-7")} min-w-0`); // every TILE
    has(`max-w-6xl mx-auto px-4 py-6 ${v("sm", "py-10")}`); // page
    has(`w-16 h-16 ${v("sm", "w-20")} ${v("sm", "h-20")} rounded-2xl object-cover`); // photo
    has(`text-4xl ${v("sm", "text-5xl")} font-bold`); // name
    has(`text-lg ${v("sm", "text-xl")} text-zinc-500`); // title
    has(`relative p-6 ${v("sm", "p-8")}`); // featured body
    has(`text-3xl ${v("sm", "text-4xl")} font-bold`); // featured title
    has(`flex flex-col ${v("sm", "flex-row")} items-center justify-between gap-2`); // footer
    has(`pl-2 pr-2 ${v("sm", "pr-3")} py-2`); // nav pill
  });

  await t.test("6. sticky nav, motion hooks and site navigation are unchanged", () => {
    const html = render();
    assert.match(html, /<div class="sticky top-3 z-20 px-4 pt-3"><nav aria-label="Bento Portfolio Navigation"/);
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    const withSite = render(data, { siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.includes('data-testid="site-nav"') && !withSite.includes("Bento Portfolio Navigation"));
    assert.ok(withSite.startsWith('<div data-testid="template-bento"'), "site nav stays inside the container root");
    const el = TemplateRenderer({ templateId: "bento", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateBento);
  });

  await t.test("7. every tpl-* class compiles to a container rule; 1024 rules follow 640 rules", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    const out = compiler.build([["@container", "template"].join("/"), ...tplTokens]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const escape = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\\\\\${ch}`);
    for (const token of tplTokens) {
      assert.ok(new RegExp(`\\.${escape(token)}`).test(out), `${token} produced CSS`);
    }
    for (const rem of [40, 64]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`));
    assert.ok(!/@media \(width >= (40|64)rem\)/.test(out), "no viewport media rules for these classes");
    const at = (c: string) => out.indexOf(`.${c.replace(":", "\\:")}`);
    assert.ok(at(v("sm", "grid-cols-2")) > -1 && at(v("sm", "grid-cols-2")) < at(v("lg", "grid-cols-4")), "4 columns win at 1024");
    assert.ok(at(v("sm", "col-span-2")) > -1 && at(v("sm", "col-span-2")) < at(v("lg", "col-span-4")), "full-width span wins at 1024");
  });

  await t.test("9. with the public site nav the canvas starts below its 12px top margin (original page kept)", async () => {
    const rootClass = (html: string) => html.match(/^<div data-testid="template-bento" class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
    const canvasBelowNav = ["min-h-[calc(100vh+0.75rem)]", "bg-[linear-gradient(to_bottom,transparent_0.75rem,#efeee9_0.75rem)]"];
    // Previews (built-in nav, no margin): the plain canvas, unchanged.
    const preview = rootClass(render());
    assert.ok(preview.includes("min-h-screen") && preview.includes("bg-[#efeee9]"), preview.join(" "));
    assert.ok(canvasBelowNav.every((c) => !preview.includes(c)));
    // Public pages: still the named container; canvas painted from 12px down; root 12px taller.
    const pub = rootClass(render(data, { siteNav: React.createElement("nav", { "data-testid": "site-nav" }) }));
    assert.ok(pub.includes(["@container", "template"].join("/")), "root stays the container");
    assert.ok(canvasBelowNav.every((c) => pub.includes(c)), pub.join(" "));
    assert.ok(!pub.includes("min-h-screen") && !pub.includes("bg-[#efeee9]"), "no full-height canvas behind the nav margin");
    // The 0.75rem matches the shared Bento site nav's top margin (mt-3 = 0.75rem).
    const { getSiteTheme } = await import("../site/siteThemes");
    assert.ok(getSiteTheme("bento").nav.split(/\s+/).includes("mt-3"), "update the Bento canvas offset if the site nav margin changes");
    for (const id of ["modern", "minimal", "professional", "academic", "editorial", "studio", "executive", "showcase"] as const) {
      assert.ok(!/\bm[ty]-/.test(getSiteTheme(id).nav), `${id} site nav has no top margin`);
    }
    // Both classes compile.
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const out = (await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} })).build(canvasBelowNav);
    assert.match(out, /min-height: calc\(100vh \+ 0\.75rem\)/);
    assert.match(out, /background-image: linear-gradient\(to bottom,\s*transparent 0\.75rem,\s*#efeee9 0\.75rem\)/);
  });

  await t.test("8. no always-on animation ignores reduced motion", () => {
    const always = tokens.filter((c) => /^animate-(?!none)/.test(c));
    for (const c of always) assert.ok(tokens.includes("motion-reduce:animate-none"), c);
  });
});
