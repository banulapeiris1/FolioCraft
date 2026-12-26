/**
 * Phase 15.7 (template 6 of 9): TemplateStudio lays out by its own width.
 *
 * Studio already sized its display type with unnamed container queries
 * (@md / @2xl / @5xl on an unnamed root container) while its grids followed
 * the viewport. Now the root is the named `template` container, the display
 * type uses the same container sizes explicitly named (@md/template etc.) and
 * every grid, span, order and spacing class uses the `tpl-*` variants at the
 * original thresholds, so type and layout always agree.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateStudio } from "./TemplateStudio";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "studio", "TemplateStudio.tsx");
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
  template: "studio",
  projects: [1, 2].map(project),
  skills: [{ id: "s1", portfolioId: "pf", name: "Rust", category: "Languages", orderIndex: 0, createdAt: stamp, updatedAt: stamp }],
  experiences: [
    { id: "e1", portfolioId: "pf", company: "IBM", position: "Engineer", description: "Shipped.", startDate: "2020-01-01", endDate: null, isCurrent: true, createdAt: stamp, updatedAt: stamp },
  ],
};

/** Every responsive class in the source, including those inside `${cond ? "a" : "b"}` expressions. */
const responsive = (source: string) =>
  [...source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) =>
    [...(m[1] ?? m[2] ?? "").matchAll(/(?<![\w/-])((?:tpl-)?(?:sm|md|lg|xl|2xl)|@[a-z0-9]+(?:\/[a-z]+)?):[^\s"'`}]+/g)].map((x) => x[0])
  );

test("Phase 15.7: TemplateStudio container-query migration", async (t) => {
  const all = responsive(src);
  const tplTokens = [...new Set(all.filter((c) => /^tpl-/.test(c)))];
  const namedCq = [...new Set(all.filter((c) => /^@[a-z0-9]+\/template:/.test(c)))];
  const v = (bp: string, util: string) => `${"tpl"}-${bp}:${util}`;
  const cq = (size: string, util: string) => `@${size}/${"template"}:${util}`;
  const render = (d: PortfolioViewData = data, props: Partial<React.ComponentProps<typeof TemplateStudio>> = {}) =>
    renderToStaticMarkup(React.createElement(TemplateStudio, { data: d, ...props })).replace(/^(<link [^>]*\/>)+/, "");

  await t.test("1. the template root is the named `template` container (and no longer an unnamed one)", () => {
    const el = TemplateStudio({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(!cls.includes("@container"), "the unnamed container is replaced, not duplicated");
    assert.ok(cls.includes("template-studio") && cls.includes("overflow-x-clip") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. 52 viewport classes are tpl-* and 10 container classes are named; nothing unnamed or viewport-based remains", () => {
    assert.deepEqual(all.filter((c) => /^(sm|md|lg|xl|2xl):/.test(c)), [], "viewport variants");
    assert.deepEqual(all.filter((c) => /^@[a-z0-9]+:/.test(c)), [], "unnamed container variants");
    assert.equal(all.filter((c) => /^tpl-/.test(c)).length, 52, all.join(" "));
    assert.equal(all.filter((c) => /^@[a-z0-9]+\/template:/.test(c)).length, 10);
  });

  await t.test("3. the display type keeps its container sizes (28rem / 42rem / 64rem), now on the template container", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`text-5xl ${cq("md", "text-6xl")} ${cq("2xl", "text-8xl")} ${cq("5xl", "text-[8.5rem]")}`); // hero headline
    has(`text-5xl ${cq("2xl", "text-7xl")} font-bold uppercase tracking-tighter leading-none"`); // Selected work / Track record
    has(`text-5xl ${cq("2xl", "text-6xl")} font-bold`); // Capabilities
    has(`mt-3 text-3xl ${cq("2xl", "text-5xl")}`); // project titles
    has(`text-3xl ${cq("md", "text-4xl")} ${cq("2xl", "text-6xl")} ${cq("5xl", "text-7xl")}`); // contact email
  });

  await t.test("4. 12-column grids, spans and order-last switch together on the template's width", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    // Hero: 1 -> 12 columns at 1024; text 8 (12 without a photo) + portrait 4.
    has(`grid grid-cols-1 ${v("lg", "grid-cols-12")} gap-10 ${v("lg", "gap-12")} items-end`);
    has(`class="min-w-0 ${v("lg", "col-span-8")}"`);
    has(`class="${v("lg", "col-span-4")} min-w-0 flex ${v("lg", "justify-end")}"`);
    assert.ok(render({ ...data, profileImageUrl: null }).includes(`class="min-w-0 ${v("lg", "col-span-12")}"`), "no photo -> full width");
    // Showcases: 1 -> 12 columns at 768; media 7 + text 5; every second one flips with order-last.
    assert.equal(html.split(`grid grid-cols-1 ${v("md", "grid-cols-12")} gap-8 ${v("md", "gap-12")} items-center`).length - 1, 2);
    assert.ok(html.includes(`class="${v("md", "col-span-7")} min-w-0 "`), "first showcase: media first");
    assert.ok(html.includes(`class="${v("md", "col-span-7")} min-w-0 ${v("md", "order-last")}"`), "second showcase: media last");
    assert.equal(html.split(`<article class="${v("md", "col-span-5")} min-w-0">`).length - 1, 2);
    // Capabilities: 1 -> 12 at 1024 (4 + 8), inner list 1 -> 2 at 640.
    has(`grid grid-cols-1 ${v("lg", "grid-cols-12")} gap-10"`);
    has(`class="${v("lg", "col-span-4")} text-5xl`);
    has(`class="${v("lg", "col-span-8")} grid grid-cols-1 ${v("sm", "grid-cols-2")} gap-x-10`);
    // Track record rows: 1 -> 12 at 768 (3 + 9).
    has(`group grid grid-cols-1 ${v("md", "grid-cols-12")} gap-2 ${v("md", "gap-8")} py-8`);
    has(`class="${v("md", "col-span-3")} text-sm`);
    has(`class="${v("md", "col-span-9")} min-w-0"`);
    // No span or order class without its breakpoint.
    const bare = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /^(col-span-|order-)/.test(c));
    assert.deepEqual(bare, []);
  });

  await t.test("5. spacing, image sizing, nav and marquee are unchanged apart from the variant prefix", () => {
    const html = render();
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`relative w-56 ${v("sm", "w-64")} ${v("lg", "w-full")} max-w-xs`); // portrait box
    has(`relative w-full aspect-[3/4] object-cover -rotate-2`); // portrait ratio
    has(`relative w-full aspect-[16/10]`); // showcase media ratio
    has(`hidden ${v("sm", "flex")} items-center gap-6 text-sm`); // nav links
    has(`flex w-max animate-marquee motion-reduce:animate-none py-4`); // marquee static under reduced motion
    assert.match(html, /<nav aria-label="Studio Navigation" class="border-b border-white\/10">/);
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    const withSite = render(data, { siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    assert.ok(withSite.startsWith('<div data-testid="template-studio"') && withSite.includes('data-testid="site-nav"') && !withSite.includes("Studio Navigation"));
    const el = TemplateRenderer({ templateId: "studio", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateStudio);
  });

  await t.test("6. every class compiles to a rule on the named template container at the original thresholds", async () => {
    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const compiler = await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} });
    const out = compiler.build([["@container", "template"].join("/"), ...tplTokens, ...namedCq]);
    assert.match(out, /container-type: inline-size;\s*container-name: template;/);
    const escape = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\\\\\${ch}`);
    for (const token of [...tplTokens, ...namedCq]) {
      assert.ok(new RegExp(`\\.${escape(token)}`).test(out), `${token} produced CSS`);
    }
    // tpl-*: 40 / 48 / 64rem; display type: Tailwind container sizes 28 / 42 / 64rem, all on `template`.
    for (const rem of [40, 48, 64, 28, 42]) assert.match(out, new RegExp(`@container template \\(width >= ${rem}rem\\)`), `${rem}rem`);
    assert.ok(!/@container \(width/.test(out), "no unnamed container rules");
    assert.ok(!/@media \(width >= (40|48|64)rem\)/.test(out), "no viewport media rules");
    // Headline sizes step up in order: 60px at 28rem, 96px at 42rem, 8.5rem at 64rem.
    const headline = compiler.build([cq("md", "text-6xl"), cq("2xl", "text-8xl"), cq("5xl", "text-[8.5rem]")]);
    const at = (s: string) => headline.indexOf(s);
    assert.ok(at("font-size: var(--text-6xl)") > at("(width >= 28rem)"), "60px inside the 28rem rule");
    assert.ok(at("(width >= 28rem)") < at("(width >= 42rem)") && at("(width >= 42rem)") < at("font-size: var(--text-8xl)"));
    assert.ok(at("font-size: var(--text-8xl)") < at("(width >= 64rem)") && at("(width >= 64rem)") < at("font-size: 8.5rem"));
  });

  await t.test("7. no always-on animation ignores reduced motion", () => {
    const classes = [...src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2] ?? "").split(/\s+/));
    for (const c of classes.filter((x) => /^animate-(?!none)/.test(x))) assert.ok(classes.includes("motion-reduce:animate-none"), c);
  });
});
