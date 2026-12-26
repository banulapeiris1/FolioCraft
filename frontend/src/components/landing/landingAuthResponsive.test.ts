// Phase 15.3: public website & authentication responsive redesign.
process.env.NEXT_PUBLIC_API_URL = "http://localhost:5000";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Navbar, { DESKTOP_NAV_QUERY, LANDING_NAV_LINKS } from "@/components/landing/Navbar";
import Hero from "@/components/landing/Hero";
import Footer from "@/components/landing/Footer";
import ExistingCVSection from "@/components/landing/ExistingCVSection";
import EditorShowcase from "@/components/landing/EditorShowcase";
import AuthInput from "@/components/auth/AuthInput";
import PasswordInput from "@/components/auth/PasswordInput";
import SocialAuthButton from "@/components/auth/SocialAuthButton";
import AuthCard from "@/components/auth/AuthCard";
import {
  AUTH_CHECKBOX_LABEL_CLASS,
  AUTH_ERROR_CLASS,
  AUTH_INLINE_LINK_CLASS,
  AUTH_SUBMIT_CLASS,
  AUTH_TEXT_LINK_CLASS,
} from "@/components/auth/authStyles";

const SRC = path.join(process.cwd(), "src");
const read = (rel: string) => readFileSync(path.join(SRC, rel), "utf8");

/** Opening tag of the first element whose tag text contains `marker`. */
function tagWith(html: string, marker: string): string {
  const tag = html.split("<").find((part) => part.includes(marker));
  assert.ok(tag, `no element with ${marker}`);
  return tag;
}
const classes = (tag: string) => (/class="([^"]*)"/.exec(tag)?.[1] ?? "").split(/\s+/);

test("Phase 15.3: landing Navbar mobile menu", async (t) => {
  const html = renderToStaticMarkup(React.createElement(Navbar));

  await t.test("1. Toggle is an accessible disclosure button (closed by default)", () => {
    const toggle = tagWith(html, 'data-testid="landing-menu-toggle"');
    assert.match(toggle, /^button type="button"/);
    assert.match(toggle, /aria-expanded="false"/);
    assert.match(toggle, /aria-label="Main menu"/, "static label; state comes from aria-expanded");
    const controls = /aria-controls="([^"]+)"/.exec(toggle)![1];
    const panel = tagWith(html, 'data-testid="landing-mobile-menu"');
    assert.match(panel, new RegExp(`id="${controls}"`));
    assert.match(panel, / hidden=""/, "closed panel is hidden, so its links are not tabbable");
    assert.ok(classes(panel).includes("md:hidden"));
  });

  await t.test("2. 44px touch targets: toggle and every mobile link", () => {
    const toggle = classes(tagWith(html, 'data-testid="landing-menu-toggle"'));
    assert.ok(toggle.includes("min-h-11") && toggle.includes("min-w-11") && toggle.includes("pointer-coarse:min-h-11"));
    const panelHtml = html.slice(html.indexOf('data-testid="landing-mobile-menu"'));
    const links = panelHtml.split("<").filter((p) => /^a /.test(p));
    assert.equal(links.length, LANDING_NAV_LINKS.length + 2, "4 sections + Log in + Create");
    for (const link of links) assert.ok(classes(link).includes("min-h-11"), link.slice(0, 60));
  });

  await t.test("3. Panel never exceeds the dynamic viewport (landscape phones)", () => {
    const panel = classes(tagWith(html, 'data-testid="landing-mobile-menu"'));
    assert.ok(panel.includes("max-h-[calc(100dvh-4rem)]") && panel.includes("overflow-y-auto"));
  });

  await t.test("4. Desktop links unchanged but with a visible keyboard focus ring", () => {
    const desktop = html.slice(html.indexOf('aria-label="Main Navigation"'), html.indexOf("</nav>"));
    for (const link of LANDING_NAV_LINKS) assert.match(desktop, new RegExp(`href="${link.href}"[^>]*>${link.label}<`));
    assert.match(desktop, /focus-visible:ring-2/);
  });

  await t.test("5. Behaviour wiring: useDisclosure, close on navigation and on desktop resize", () => {
    const src = read("components/landing/Navbar.tsx");
    assert.match(src, /useDisclosure</);
    assert.equal(DESKTOP_NAV_QUERY, "(min-width: 768px)");
    assert.match(src, /window\.matchMedia\(DESKTOP_NAV_QUERY\)/);
    assert.match(src, /removeEventListener\("change", onChange\)/);
    // Every mobile link closes the menu when activated (navigation)
    const panel = src.slice(src.indexOf("Mobile Menu Panel"));
    assert.equal((panel.match(/onClick=\{onNavigate\}/g) ?? []).length, 3, "section links (mapped) + Log in + Create");
    assert.ok(!/animate-in|slide-in-from/.test(src), "undefined animation classes removed");
  });
});

test("Phase 15.3: authentication controls", async (t) => {
  await t.test("1. AuthInput: 16px on phones, 44px tall, shared focus ring", () => {
    const html = renderToStaticMarkup(React.createElement(AuthInput, { id: "e", label: "Email", leftIcon: React.createElement("svg") }));
    const input = classes(tagWith(html, 'id="e"'));
    for (const c of ["text-base", "sm:text-sm", "min-h-11", "sm:min-h-10", "pointer-coarse:min-h-11", "focus:ring-2", "pl-10"]) {
      assert.ok(input.includes(c), c);
    }
    assert.ok(!input.includes("text-sm"), "no 14px base size (iOS zoom)");
    assert.ok(input.includes("border-[#eae6f5]"), "existing palette");
  });

  await t.test("2. AuthInput error: aria-invalid, described, wraps long text", () => {
    const long = "This email address could not be verified: averyveryveryverylongunbrokenaddressstring@example-domain.com";
    const html = renderToStaticMarkup(React.createElement(AuthInput, { id: "e", label: "Email", error: long }));
    const input = tagWith(html, 'id="e"');
    assert.match(input, /aria-invalid="true"/);
    assert.match(input, /aria-describedby="e-error"/);
    assert.ok(classes(input).includes("border-[#f87171]"));
    const error = tagWith(html, 'id="e-error"');
    assert.match(error, /role="alert"/);
    assert.ok(classes(error).includes("items-start"), "icon aligns to the first line when the text wraps");
    assert.match(html, /<span class="min-w-0 break-words">This email/);
    assert.ok(!/animate-fadeIn/.test(html), "undefined animation class removed");
  });

  await t.test("3. PasswordInput: 16px text, 44px reveal toggle with state", () => {
    const html = renderToStaticMarkup(React.createElement(PasswordInput, { id: "p", label: "Password", error: "Too short" }));
    const input = classes(tagWith(html, 'id="p"'));
    assert.ok(input.includes("text-base") && input.includes("pr-11") && input.includes("pl-10"));
    const toggle = tagWith(html, 'aria-label="Show password"');
    assert.match(toggle, /aria-pressed="false"/);
    assert.match(toggle, /aria-controls="p"/);
    assert.ok(classes(toggle).includes("w-11") && classes(toggle).includes("focus-visible:ring-2"));
    assert.match(tagWith(html, 'id="p-error"'), /role="alert"/);
  });

  await t.test("4. Social button, hints and security note meet touch/contrast rules", () => {
    const social = classes(tagWith(renderToStaticMarkup(React.createElement(SocialAuthButton)), "button"));
    assert.ok(social.includes("min-h-11") && social.includes("focus-visible:ring-2"));
    const hinted = renderToStaticMarkup(React.createElement(AuthInput, { id: "h", label: "Name", hint: "Optional" }));
    assert.ok(classes(tagWith(hinted, ">Optional")).includes("text-[#64748b]"), "hint no longer uses low-contrast #94a3b8");
    const card = renderToStaticMarkup(React.createElement(
        AuthCard,
        { eyebrow: "E", title: "T", subtitle: "S" } as React.ComponentProps<typeof AuthCard>,
        React.createElement("span", null, "form")
      ));
    assert.ok(!/text-\[#94a3b8\]/.test(card));
  });

  await t.test("5. Shared auth styles: submit, links and checkbox rows are touch-sized", () => {
    for (const [name, cls] of [["submit", AUTH_SUBMIT_CLASS], ["text link", AUTH_TEXT_LINK_CLASS], ["checkbox label", AUTH_CHECKBOX_LABEL_CLASS]] as const) {
      assert.ok(cls.split(" ").includes("min-h-11"), name);
    }
    assert.ok(AUTH_SUBMIT_CLASS.includes("w-full") && AUTH_SUBMIT_CLASS.includes("bg-[#6e56cf]"));
    assert.ok(AUTH_INLINE_LINK_CLASS.includes("py-2.5") && AUTH_INLINE_LINK_CLASS.includes("-my-2.5"), "bigger tap area, same line height");
    assert.ok(AUTH_ERROR_CLASS.includes("text-[#dc2626]"));
  });

  await t.test("6. Every auth page uses the shared styles; API calls untouched", () => {
    const pages = {
      "app/login/page.tsx": ["AUTH_SUBMIT_CLASS", "AUTH_TEXT_LINK_CLASS", "AUTH_INLINE_LINK_CLASS", "AUTH_CHECKBOX_LABEL_CLASS", "AUTH_BANNER_TEXT_CLASS"],
      "app/register/page.tsx": ["AUTH_SUBMIT_CLASS", "AUTH_INLINE_LINK_CLASS", "AUTH_CHECKBOX_LABEL_CLASS", "AUTH_ERROR_CLASS", "AUTH_BANNER_TEXT_CLASS"],
      "app/forgot-password/page.tsx": ["AUTH_SUBMIT_CLASS", "AUTH_TEXT_LINK_CLASS"],
      "app/reset-password/page.tsx": ["AUTH_SUBMIT_CLASS", "AUTH_TEXT_LINK_CLASS"],
    };
    for (const [file, names] of Object.entries(pages)) {
      const src = read(file);
      for (const n of names) assert.match(src, new RegExp(`\\b${n}\\b`), `${file}: ${n}`);
      assert.ok(!/py-2\.5 px-4 rounded-xl bg-\[#6e56cf\]/.test(src), `${file}: old submit classes remain`);
    }
    assert.match(read("app/login/page.tsx"), /loginUser\(/);
    assert.match(read("app/register/page.tsx"), /registerUser\(/);
  });

  await t.test("7. AuthLayout mobile bar: touch-sized links, valid classes", () => {
    const src = read("components/auth/AuthLayout.tsx");
    assert.ok(!/py-0\.2\b/.test(src), "invalid py-0.2 removed");
    assert.equal((src.match(/TOUCH_TARGET/g) ?? []).length, 4, "import + home logo + back link + desktop back link");
    assert.match(src, /px-4 py-6 sm:p-10/, "tighter phone padding");
  });
});

test("Phase 15.3: landing mockups", async (t) => {
  const LANDING = ["Hero", "EditorShowcase", "ExistingCVSection", "DigitalPresenceSection", "AudienceSection", "BenefitsSection", "TemplateShowcase", "WorkflowSection"];

  await t.test("1. No sub-12px text on phones: every 9-11px size is sm:-only", () => {
    for (const name of LANDING) {
      const src = read(`components/landing/${name}.tsx`);
      const bare = src.match(/(^|[\s"`'{])text-\[(9|10|11)px\]/g) ?? [];
      assert.equal(bare.length, 0, `${name}: ${bare.join(",")}`);
    }
    // Desktop sizes preserved from sm
    assert.match(read("components/landing/Hero.tsx"), /text-xs sm:text-\[10px\]/);
  });

  await t.test("2. Hero mockup bar: URL hidden on phones, pill never wraps", () => {
    const html = renderToStaticMarkup(React.createElement(Hero));
    assert.ok(classes(tagWith(html, ">foliocraft.dev / transformation-preview")).includes("hidden"));
    assert.ok(classes(tagWith(html, ">foliocraft.dev / transformation-preview")).includes("sm:inline"));
    const pill = html.slice(0, html.indexOf("Live Preview Mode"));
    const pillTag = pill.slice(pill.lastIndexOf("<span class=\"inline-flex"));
    assert.match(pillTag, /whitespace-nowrap/);
    for (const badge of [">Detected", ">Modern Style"]) assert.ok(classes(tagWith(html, badge)).includes("whitespace-nowrap"), badge);
  });

  await t.test("3. Hero decorative detail is trimmed below sm, kept from sm", () => {
    const html = renderToStaticMarkup(React.createElement(Hero));
    const card = html.indexOf('<div class="hidden sm:block p-2.5');
    assert.ok(card > 0, "second project card hidden below sm");
    const name = html.indexOf("Developer Dashboard");
    assert.ok(name > card && name - card < 400, "the hidden card is the Developer Dashboard card");
    assert.match(html, /class="hidden sm:flex gap-1\.5 mt-1\.5"/);
  });

  await t.test("4. CV extraction rows stack on phones (no overflowing action chip)", () => {
    const html = renderToStaticMarkup(React.createElement(ExistingCVSection));
    const row = classes(tagWith(html, "p-3.5 rounded-xl bg-[#faf9fd]"));
    for (const c of ["flex-col", "sm:flex-row", "sm:items-center", "sm:justify-between"]) assert.ok(row.includes(c), c);
    assert.ok(classes(tagWith(html, ">Review before publishing")).includes("whitespace-nowrap"));
  });

  await t.test("5. Editor showcase read-only fields are decorative (not focusable, no iOS zoom)", () => {
    const html = renderToStaticMarkup(React.createElement(EditorShowcase));
    const fields = html.split("<").filter((p) => /^(input|textarea) /.test(p));
    assert.equal(fields.length, 3);
    for (const f of fields) {
      assert.match(f, /readOnly=""|readonly=""/);
      assert.match(f, /tabindex="-1"/);
      assert.ok(classes(f).includes("pointer-events-none"));
    }
    assert.ok(classes(tagWith(html, ">Template: Modern Developer")).includes("sm:inline"));
  });

  await t.test("6. Footer links have 44px tap areas and focus rings", () => {
    const html = renderToStaticMarkup(React.createElement(Footer));
    const links = html.split("<").filter((p) => /^a /.test(p));
    assert.equal(links.length, 5);
    for (const link of links) {
      assert.ok(classes(link).includes("min-h-11") && classes(link).includes("focus-visible:ring-2"), link.slice(0, 50));
    }
  });
});
