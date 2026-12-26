/**
 * Phase 15.7 (template 1 of 9): TemplateModern lays out by its own width.
 *
 * The template root is the named `template` container, and every responsive
 * class uses the `tpl-*` container variants (same thresholds as sm/md/lg/xl)
 * so the editor preview, device frames, split view, full-page preview and
 * gallery thumbnails get the layout that matches the space they give it.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TemplateModern } from "./TemplateModern";
import { TemplateRenderer } from "../TemplateRenderer";
import { PreviewShell, DEVICE_BEZEL_PX, getBezelReservePx } from "@/components/portfolio/PreviewShell";
import type { PortfolioViewData } from "../types";

const SRC_FILE = path.join(process.cwd(), "src", "templates", "modern", "TemplateModern.tsx");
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
  template: "modern",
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

test("Phase 15.7: TemplateModern container-query migration", async (t) => {
  const tokens = classTokens(src);
  const tplTokens = [...new Set(tokens.filter((c) => /^tpl-(sm|md|lg|xl):/.test(c)))];

  await t.test("1. the template root is the named `template` container", () => {
    const el = TemplateModern({ data, className: "extra" });
    assert.ok(React.isValidElement<{ className?: string }>(el));
    const cls = el.props.className!.split(/\s+/);
    assert.ok(cls.includes(["@container", "template"].join("/")), el.props.className);
    assert.ok(cls.includes("template-modern") && cls.includes("extra"), "existing root classes kept");
  });

  await t.test("2. no viewport breakpoint variants remain in the template", () => {
    const viewport = tokens.filter((c) => /^(sm|md|lg|xl|2xl):|^max-(sm|md|lg|xl):/.test(c));
    assert.deepEqual(viewport, []);
    assert.equal(tplTokens.length > 20, true, `found ${tplTokens.length} tpl-* classes`);
  });

  await t.test("3. the layout switches are container variants", () => {
    const html = renderToStaticMarkup(React.createElement(TemplateModern, { data }));
    const has = (needle: string) => assert.ok(html.includes(needle), needle);
    const v = (bp: string, util: string) => `${"tpl"}-${bp}:${util}`;
    has(`hidden ${v("sm", "flex")} items-center`); // section links in the nav
    has(`flex flex-col-reverse ${v("md", "flex-row")}`); // hero
    has(`grid grid-cols-1 ${v("md", "grid-cols-2")} gap-6`); // projects
    has(`grid grid-cols-1 ${v("sm", "grid-cols-2")} ${v("lg", "grid-cols-3")} gap-6`); // skills
    has(`text-4xl ${v("sm", "text-5xl")} ${v("md", "text-6xl")}`); // hero heading
    has(`flex flex-col ${v("sm", "flex-row")} items-center justify-between gap-3`); // footer
  });

  await t.test("4. sticky nav, motion hooks and site navigation are unchanged", () => {
    const html = renderToStaticMarkup(React.createElement(TemplateModern, { data }));
    assert.match(html, /<nav aria-label="Portfolio Navigation" class="sticky top-0 z-20 /);
    assert.ok(html.includes("data-hero-item"), "hero entrance markers kept");
    const withSite = renderToStaticMarkup(
      React.createElement(TemplateModern, { data, siteNav: React.createElement("nav", { "data-testid": "site-nav" }) })
    );
    assert.ok(withSite.includes('data-testid="site-nav"') && !withSite.includes("Portfolio Navigation"));
  });

  await t.test("5. TemplateRenderer still returns the bare template element", () => {
    const el = TemplateRenderer({ templateId: "modern", data });
    assert.ok(React.isValidElement(el));
    assert.equal(el.type, TemplateModern);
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
    assert.ok(!/@media \(width >= 40rem\)/.test(out), "no viewport media rules for these classes");
  });

  await t.test("7. device frames give the template their full emulated width (bezel drawn outside)", () => {
    for (const [device, width] of [["tablet", 768], ["mobile", 375]] as const) {
      const html = renderToStaticMarkup(React.createElement(PreviewShell, { data, initialDevice: device }));
      const frame = html.match(/<div[^>]*data-testid="preview-device-frame"[^>]*>/)?.[0] ?? "";
      assert.ok(frame.includes(`w-[${width}px]`), frame);
      assert.ok(/\bring-8\b/.test(frame), "bezel is a ring");
      assert.ok(!/\bborder-8\b/.test(frame), "no border eating into the screen width");
    }
  });

  await t.test("7b. the ring bezel always has room inside the canvas (sizer wraps device frames)", () => {
    assert.equal(DEVICE_BEZEL_PX, 8);
    assert.equal(getBezelReservePx("desktop", 1.5), 0);
    for (const device of ["tablet", "mobile"] as const) {
      // Up to 100% the canvas padding (>= 8px) holds the bezel; above it only the extra is reserved.
      assert.equal(getBezelReservePx(device, 0.25), 0);
      assert.equal(getBezelReservePx(device, 1), 0);
      assert.equal(getBezelReservePx(device, 1.2), 2);
      assert.equal(getBezelReservePx(device, 1.5), 4);
      const html = renderToStaticMarkup(React.createElement(PreviewShell, { data, initialDevice: device }));
      const sizer = html.match(/<div[^>]*data-testid="preview-zoom-sizer"[^>]*>/)?.[0] ?? "";
      assert.ok(/\bw-fit\b/.test(sizer), sizer);
    }
    const desktop = renderToStaticMarkup(React.createElement(PreviewShell, { data, initialDevice: "desktop" }));
    assert.ok(!/data-testid="preview-zoom-sizer"[^>]*\bw-fit\b/.test(desktop) && !/\bw-fit\b[^>]*data-testid="preview-zoom-sizer"/.test(desktop));
  });

  await t.test("8. the Available indicator stops pulsing under reduced motion but stays visible", async () => {
    const html = renderToStaticMarkup(React.createElement(TemplateModern, { data }));
    const dot = html.match(/<span class="([^"]*\banimate-pulse\b[^"]*)"/)?.[1] ?? "";
    const cls = dot.split(/\s+/);
    assert.ok(cls.includes("animate-pulse"), "normal pulse kept");
    assert.ok(cls.includes("motion-reduce:animate-none"), dot);
    assert.ok(cls.includes("bg-emerald-400") && cls.includes("w-2") && cls.includes("h-2"), "dot still drawn");
    assert.ok(!cls.some((c) => /^motion-reduce:(hidden|invisible|opacity-0)$/.test(c)), "not hidden");
    // Every pulsing element in the template is preference-aware.
    const pulsing = [...html.matchAll(/class="([^"]*\banimate-pulse\b[^"]*)"/g)];
    assert.ok(pulsing.every((m) => m[1].includes("motion-reduce:animate-none")));

    const { compile } = (await import("@tailwindcss/node")) as typeof import("@tailwindcss/node");
    const css = readFileSync(GLOBALS_CSS, "utf8").replace(/@import "\.\.\/templates\/motion\/motion\.css";\n?/, "");
    const out = (await compile(css, { base: path.dirname(GLOBALS_CSS), onDependency: () => {} })).build([
      "motion-reduce:animate-none",
    ]);
    assert.match(out, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.motion-reduce\\:animate-none\s*\{\s*animation: none;/);
  });
});
