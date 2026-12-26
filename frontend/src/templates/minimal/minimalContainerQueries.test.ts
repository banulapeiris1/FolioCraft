/**
 * Phase 15.7 (template 2 of 9): TemplateMinimal lays out by its own width.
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
import { TemplateMinimal } from "./TemplateMinimal";
import { TemplateRenderer } from "../TemplateRenderer";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "minimal", "TemplateMinimal.tsx");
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
  template: "minimal",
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

test("Phase 15.7: TemplateMinimal container-query migration", async (t) => {
  const tokens = classTokens(src);
  const tplTokens = [...new Set(tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c)))];
  const v = (bp: string, util: string) => `${"tpl"}-${bp}:${util}`;

  await t.test("1. the template root is the named `template` container", () => {
    const el = TemplateMinimal({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(cls.includes("template-minimal") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. no viewport breakpoint variants remain; all 23 responsive classes migrated", () => {
    const viewport = tokens.filter((c) => /^(sm|md|lg|xl|2xl):|^max-(sm|md|lg|xl):/.test(c));
    assert.deepEqual(viewport, []);
    const all = tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c));
    assert.equal(all.length, 23, all.join(" "));
  });

  await t.test("3. the layout switches are container variants (same thresholds)", () => {
    const html = renderToStaticMarkup(React.createElement(TemplateMinimal, { data }));
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    has(`max-w-3xl mx-auto px-6 py-12 ${v("sm", "py-20")} ${v("lg", "py-24")}`); // page rhythm
    has(`flex flex-col-reverse ${v("sm", "flex-row")} ${v("sm", "items-center")} ${v("sm", "justify-between")} gap-6 ${v("sm", "gap-8")}`); // hero
    has(`text-3xl ${v("sm", "text-4xl")} ${v("md", "text-5xl")}`); // name
    has(`w-20 h-20 ${v("sm", "w-24")} ${v("sm", "h-24")}`); // avatar
    has(`flex flex-col ${v("sm", "flex-row")} ${v("sm", "items-baseline")} ${v("sm", "justify-between")} gap-1`); // experience row
    has(`p-5 ${v("sm", "p-6")} rounded-xl`); // project card
    has(`flex flex-col ${v("sm", "flex-row")} items-center justify-between gap-2`); // footer
    assert.equal((html.match(new RegExp(`mb-12 ${v("sm", "mb-16")}`, "g")) ?? []).length, 4, "header + three sections");
  });

  await t.test("4. motion hooks and the public site navigation are unchanged", () => {
    // React 19 hoists an image preload <link> to the front of static markup; ignore it.
    const render = (props: Partial<React.ComponentProps<typeof TemplateMinimal>> = {}) =>
      renderToStaticMarkup(React.createElement(TemplateMinimal, { data, ...props })).replace(/^(<link [^>]*\/>)+/, "");
    const html = render();
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    const withSite = render({ siteNav: React.createElement("nav", { "data-testid": "site-nav" }) });
    // Minimal has no built-in nav: the site nav stays a sibling above the container root.
    assert.ok(withSite.startsWith('<nav data-testid="site-nav"></nav><div data-testid="template-minimal"'), withSite.slice(0, 120));
    assert.ok(html.startsWith('<div data-testid="template-minimal"'), "without siteNav the container root is the output");
  });

  await t.test("5. TemplateRenderer still returns the bare template element", () => {
    const el = TemplateRenderer({ templateId: "minimal", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateMinimal);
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
    assert.match(out, /@container template \(width >= 40rem\)/);
    assert.match(out, /@container template \(width >= 48rem\)/);
    assert.match(out, /@container template \(width >= 64rem\)/);
    assert.ok(!/@media \(width >= (40|48|64)rem\)/.test(out), "no viewport media rules for these classes");
  });

  await t.test("7. no always-on animation ignores reduced motion", () => {
    const always = tokens.filter((c) => /^animate-(?!none)/.test(c));
    for (const c of always) assert.ok(tokens.includes("motion-reduce:animate-none"), c);
  });
});
