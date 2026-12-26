// Phase 15.4: dashboard & navigation responsive redesign.
process.env.NEXT_PUBLIC_API_URL = "http://localhost:5000";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AppHeader, { WORDMARK_CLASSES } from "@/components/layout/AppHeader";
import DashboardStats, { DashboardStatsSkeleton, STAT_TILE_CLASSES } from "@/components/dashboard/DashboardStats";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import DashboardErrorState from "@/components/dashboard/DashboardErrorState";
import DashboardNotice from "@/components/dashboard/DashboardNotice";
import PortfolioCard from "@/components/portfolio/PortfolioCard";
import { computeDashboardStats } from "@/lib/dashboard";
import type { Portfolio } from "@/types/portfolio";

const noop = () => {};
const read = (rel: string) => readFileSync(path.join(process.cwd(), "src", ...rel.split("/")), "utf8");
const tagWith = (html: string, marker: string): string => {
  const tag = html.split("<").find((p) => p.includes(marker));
  assert.ok(tag, `no element with ${marker}`);
  return tag;
};
const classes = (tag: string) => (/class="([^"]*)"/.exec(tag)?.[1] ?? "").split(/\s+/);

const live: Portfolio = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "u-1",
  name: "Ada Lovelace",
  title: "Analytical Engineer",
  about: "Builds engines.",
  email: null,
  phone: null,
  location: null,
  profileImageUrl: null,
  socialLinks: {},
  username: "ada",
  template: "modern",
  published: true,
  publishedAt: "2026-02-15T12:00:00.000Z",
  publicUrl: null,
  createdAt: "2026-01-01T12:00:00.000Z",
  updatedAt: "2026-03-10T12:00:00.000Z",
  sectionCounts: { projects: 2, skills: 5, experience: 1 },
};

test("Phase 15.4: AppHeader migration", async (t) => {
  await t.test("1. Dashboard uses the shared AppHeader with its original brand, badge, user and logout", () => {
    const src = read("app/dashboard/page.tsx");
    assert.match(src, /<AppHeader\b/);
    assert.ok(!/<header\b/.test(src), "hand-written header removed");
    for (const prop of ['homeHref="/"', 'homeLabel="FolioCraft Home"', 'wordmark="always"', 'badge="Workspace"', "onLogout={handleLogout}", 'accountInlineFrom="sm"']) {
      assert.ok(src.includes(prop), prop);
    }
    // Logout behaviour preserved
    assert.match(src, /const handleLogout = \(\) => \{\s*logout\(\);\s*router\.replace\("\/login"\);/);
  });

  await t.test("2. Create page uses AppHeader with the same breadcrumb trail", () => {
    const src = read("app/portfolio/create/page.tsx");
    assert.match(src, /<AppHeader\b/);
    assert.ok(!/<header\b/.test(src));
    assert.match(src, /breadcrumbs=\{\[\{ label: "Dashboard", href: "\/dashboard" \}, \{ label: "New Portfolio" \}\]\}/);
    assert.ok(src.includes('homeHref="/dashboard"') && src.includes("onLogout={handleLogout}"));
  });

  await t.test("3. Editor, preview and gallery headers are untouched in this phase", () => {
    for (const page of ["app/portfolio/edit/[id]/page.tsx", "app/portfolio/preview/page.tsx", "app/portfolio/templates/page.tsx"]) {
      assert.ok(!read(page).includes("AppHeader"), page);
    }
  });

  await t.test("4. Dashboard header render: wordmark and badge always visible, one account control per breakpoint", () => {
    const html = renderToStaticMarkup(
      React.createElement(AppHeader, {
        homeHref: "/",
        homeLabel: "FolioCraft Home",
        wordmark: "always",
        badge: "Workspace",
        user: { name: "Ada Lovelace", email: "ada@example.com" },
        onLogout: noop,
        accountInlineFrom: "sm",
      })
    );
    assert.match(html, /href="\/"[^>]*aria-label="FolioCraft Home"|aria-label="FolioCraft Home"[^>]*href="\/"/);
    const wordmark = classes(tagWith(html, ">Folio"));
    assert.ok(wordmark.includes("inline") && !wordmark.includes("hidden"), "wordmark shown on phones");
    const badge = classes(tagWith(html, ">Workspace"));
    assert.ok(badge.includes("inline-flex") && !badge.includes("hidden") && badge.includes("whitespace-nowrap"));
    // Inline account from sm and the menu below sm are complementary: never both visible.
    assert.ok(classes(tagWith(html, 'data-testid="app-header-account-inline"')).includes("sm:flex"));
    assert.ok(classes(tagWith(html, 'data-testid="app-header-account-menu"')).includes("sm:hidden"));
    assert.equal((html.match(/>Log out</g) ?? []).length, 1 + 1);
  });

  await t.test("5. AppHeader defaults unchanged; brand link is a 44px target", () => {
    assert.equal(WORDMARK_CLASSES["from-sm"], "hidden sm:inline");
    assert.equal(WORDMARK_CLASSES.always, "inline");
    const html = renderToStaticMarkup(React.createElement(AppHeader, { breadcrumbs: [{ label: "X" }] }));
    assert.match(html, /<span class="hidden sm:inline[^"]*"[^>]*>Folio<span/);
    const brand = classes(tagWith(html, 'aria-label="FolioCraft Dashboard"'));
    assert.ok(brand.includes("min-h-11") && brand.includes("min-w-11"), "logo-only brand link is 44x44");
  });
});

test("Phase 15.4: dashboard components", async (t) => {
  await t.test("1. Stats: compact rows on phones, original tiles from sm, data intact", () => {
    const html = renderToStaticMarkup(React.createElement(DashboardStats, { stats: computeDashboardStats([live]) }));
    const tile = classes(tagWith(html, 'data-testid="dashboard-stat-total"'));
    for (const c of ["flex", "items-center", "justify-between", "px-3", "py-2.5", "sm:block", "sm:px-4", "sm:py-3.5", "min-w-0"]) {
      assert.ok(tile.includes(c), c);
    }
    assert.ok(STAT_TILE_CLASSES.includes("sm:block"));
    // Six tiles, every value and label still rendered
    assert.equal((html.match(/data-testid="dashboard-stat-/g) ?? []).length, 6);
    for (const label of ["Portfolios", "Published", "Drafts", "Projects", "Skills", "Experience"]) assert.ok(html.includes(`>${label}<`), label);
    // Label is 12px on phones (11px from sm); hint hidden visually on phones but kept for screen readers
    const dt = classes(html.split("<").find((p) => p.startsWith("dt "))!);
    assert.ok(dt.includes("text-xs") && dt.includes("sm:text-[11px]"));
    const hint = classes(tagWith(html, ">In your workspace"));
    assert.ok(hint.includes("sr-only") && hint.includes("sm:not-sr-only") && hint.includes("sm:block"));
    // Grid contract kept (2 / 3 / 6 columns)
    assert.ok(html.includes("grid-cols-2") && html.includes("sm:grid-cols-3") && html.includes("lg:grid-cols-6"));
  });

  await t.test("2. Stats skeleton matches the compact layout", () => {
    const html = renderToStaticMarkup(React.createElement(DashboardStatsSkeleton));
    assert.equal((html.match(new RegExp(STAT_TILE_CLASSES.replace(/[[\]().]/g, "\\$&"), "g")) ?? []).length, 6);
    assert.match(html, /hidden sm:block h-2\.5/);
  });

  await t.test("3. Workspace card uses tighter padding on phones", () => {
    const html = renderToStaticMarkup(React.createElement(DashboardHeader, { firstName: "Ada" }, React.createElement("p", null, "stats")));
    const section = classes(tagWith(html, 'data-testid="dashboard-header"'));
    assert.ok(section.includes("p-4") && section.includes("sm:p-8"));
    assert.match(html, /class="mt-5 pt-5 sm:mt-6 sm:pt-6/);
    const create = classes(tagWith(html, 'data-testid="dashboard-header-create"'));
    assert.ok(create.includes("w-full") && create.includes("sm:w-auto") && create.includes("py-3"));
  });

  await t.test("4. Portfolio card actions become 44px on touch without changing desktop sizing", () => {
    const html = renderToStaticMarkup(React.createElement(PortfolioCard, { portfolio: live, onPublishClick: noop, onDeleteClick: noop }));
    const actions = html.slice(html.indexOf('data-testid="card-actions"'));
    const sized = actions.split("<").filter((p) => p.includes("min-h-[38px]"));
    assert.ok(sized.length >= 3);
    for (const tag of sized) assert.ok(classes(tag).includes("pointer-coarse:min-h-11"), tag.slice(0, 60));
    const copy = classes(tagWith(html, `data-testid="card-copy-url-${live.id}"`));
    assert.ok(copy.includes("pointer-coarse:min-w-11") && copy.includes("pointer-coarse:min-h-11"));
  });

  await t.test("5. Error retry and notice dismiss are touch-sized and labelled", () => {
    const err = renderToStaticMarkup(React.createElement(DashboardErrorState, { kind: "server", onRetry: noop }));
    const retry = classes(err.split("<").find((p) => p.startsWith("button "))!);
    assert.ok(retry.includes("min-h-11") && retry.includes("pointer-coarse:min-h-11"));
    const notice = renderToStaticMarkup(React.createElement(DashboardNotice, { message: "Portfolio deleted", onDismiss: noop }));
    const dismiss = tagWith(notice, 'aria-label="Dismiss message"');
    assert.ok(classes(dismiss).includes("min-w-10") && classes(dismiss).includes("pointer-coarse:min-h-11"));
    assert.match(notice, /class="flex-1 min-w-0 break-words">Portfolio deleted</);
  });
});
