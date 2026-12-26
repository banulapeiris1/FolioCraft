"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { FolioCraftLogo, MenuIcon, XIcon } from "./icons";
import { useDisclosure } from "@/lib/useDisclosure";
import { cx, FOCUS_RING, TOUCH_TARGET, TOUCH_TARGET_SQUARE } from "@/components/ui/formControls";

export const LANDING_NAV_LINKS = [
  { label: "How it works", href: "#workflow" },
  { label: "Features", href: "#features" },
  { label: "Templates", href: "#templates" },
  { label: "For Developers", href: "#audience" },
] as const;

/** Viewport width at which the desktop navigation replaces the mobile menu (Tailwind md). */
export const DESKTOP_NAV_QUERY = "(min-width: 768px)";

const MOBILE_LINK_CLASS = cx(
  "flex items-center px-3 rounded-lg text-base font-medium text-[#475569] hover:text-[#0f172a] hover:bg-[#faf9fd] transition-colors",
  TOUCH_TARGET,
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf]"
);

/**
 * Landing page navigation (Phase 15.3: mobile menu on useDisclosure).
 *
 * Mobile menu behaviour:
 * - The toggle is a button with aria-expanded / aria-controls; the panel is
 *   hidden (not just visually) while closed, so its links are not tabbable.
 * - Escape closes the menu and returns focus to the toggle.
 * - Clicking a link (navigation), clicking outside, tabbing past the menu, or
 *   widening the viewport to the desktop layout closes it.
 */
export default function Navbar() {
  const {
    isOpen: mobileMenuOpen,
    close: closeMenu,
    triggerRef,
    panelRef,
    triggerProps,
    panelProps,
  } = useDisclosure<HTMLButtonElement, HTMLDivElement>();

  // The panel is md:hidden; close it when the desktop layout takes over so it
  // is not silently "open" (and re-shown) after resizing back down.
  useEffect(() => {
    if (!mobileMenuOpen || typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia(DESKTOP_NAV_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) closeMenu();
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [mobileMenuOpen, closeMenu]);

  const onNavigate = () => closeMenu();

  return (
    <header className="sticky top-0 z-50 w-full bg-[#faf9fd]/85 backdrop-blur-md border-b border-[#eae6f5] transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 group focus:outline-none focus:ring-2 focus:ring-[#6e56cf]/40 rounded-lg p-1"
          aria-label="FolioCraft Home"
        >
          <FolioCraftLogo className="w-8 h-8 rounded-lg shadow-sm transition-transform group-hover:scale-105" />
          <span className="text-xl font-bold tracking-tight text-[#0f172a] font-sans">
            Folio<span className="text-[#6e56cf]">Craft</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav
          className="hidden md:flex items-center gap-8"
          aria-label="Main Navigation"
        >
          {LANDING_NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={cx("text-sm font-medium text-[#475569] hover:text-[#0f172a] transition-colors rounded-sm", FOCUS_RING)}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Desktop Right CTA */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/login"
            className={cx("text-sm font-medium text-[#475569] hover:text-[#0f172a] px-3 py-2 rounded-lg transition-colors", FOCUS_RING)}
          >
            Log in
          </Link>
          <Link
            href="/register"
            className={cx(
              "text-sm font-medium text-white bg-[#6e56cf] hover:bg-[#5d46be] px-4 py-2 rounded-lg shadow-sm shadow-[#6e56cf]/25 transition-all hover:shadow-md hover:shadow-[#6e56cf]/30 active:scale-[0.98]",
              FOCUS_RING
            )}
          >
            Create my portfolio
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <div className="flex md:hidden items-center">
          <button
            ref={triggerRef}
            type="button"
            {...triggerProps}
            data-testid="landing-menu-toggle"
            className={cx(
              "-mr-1.5 inline-flex items-center justify-center rounded-lg text-[#475569] hover:text-[#0f172a] hover:bg-[#f1edf9] transition-colors cursor-pointer",
              TOUCH_TARGET_SQUARE,
              FOCUS_RING
            )}
            aria-label="Main menu"
          >
            {mobileMenuOpen ? <XIcon className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      <div
        ref={panelRef}
        {...panelProps}
        data-testid="landing-mobile-menu"
        className="md:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-b border-[#eae6f5] bg-white px-4 pt-2 pb-5 shadow-lg"
      >
        <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
          {LANDING_NAV_LINKS.map((link) => (
            <a key={link.label} href={link.href} onClick={onNavigate} className={MOBILE_LINK_CLASS}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="mt-3 pt-4 border-t border-[#eae6f5] flex flex-col gap-2.5">
          <Link
            href="/login"
            onClick={onNavigate}
            className={cx(MOBILE_LINK_CLASS, "justify-center")}
          >
            Log in
          </Link>
          <Link
            href="/register"
            onClick={onNavigate}
            className={cx(
              "w-full flex items-center justify-center rounded-lg text-base font-medium text-white bg-[#6e56cf] hover:bg-[#5d46be] shadow-sm transition-colors",
              TOUCH_TARGET,
              FOCUS_RING
            )}
          >
            Create my portfolio
          </Link>
        </div>
      </div>
    </header>
  );
}
