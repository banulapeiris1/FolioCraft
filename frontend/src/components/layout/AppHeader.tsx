"use client";

import React from "react";
import Link from "next/link";
import { FolioCraftLogo } from "@/components/landing/icons";
import { useDisclosure } from "@/lib/useDisclosure";
import { cx, FOCUS_RING, TOUCH_TARGET, TOUCH_TARGET_SQUARE } from "@/components/ui/formControls";

/**
 * Shared application header for signed-in pages (Phase 15).
 *
 * Replaces (in later stages) the six hand-written sticky headers on the
 * dashboard, create, editor, preview, gallery and full-page template preview.
 *
 * Layout (left → right, one 64px row at every width; nothing wraps):
 * - Brand: logo always; "FolioCraft" wordmark from sm. Links home.
 * - Breadcrumb (<nav aria-label="Breadcrumb">): ancestors show from md, the
 *   current page always shows and truncates instead of pushing actions out.
 * - `actions`: the page's primary-action slot. Always visible; pages decide
 *   their own responsive labels (e.g. icon-only below sm).
 * - Account: from `accountInlineFrom` (default lg) the signed-in name and a
 *   Log out button sit inline. Below it they move into an account menu
 *   (disclosure button + panel) together with any `menuItems`.
 *
 * Keyboard: the menu trigger is a real button with aria-expanded and
 * aria-controls; items are links/buttons reached with Tab; Escape closes the
 * menu and returns focus to the trigger; tabbing or clicking away closes it.
 */

export interface AppHeaderBreadcrumb {
  label: string;
  /** Omit for the current page (rendered as text with aria-current). */
  href?: string;
}

export interface AppHeaderMenuItem {
  label: string;
  href?: string;
  /** Called on activation (for items without href, or in addition to it). */
  onSelect?: () => void;
  icon?: React.ReactNode;
  /** Opens in a new tab (adds rel and an sr-only hint). */
  external?: boolean;
}

export interface AppHeaderUser {
  name: string;
  email?: string | null;
}

export type AppHeaderBreakpoint = "sm" | "md" | "lg" | "xl";
export type AppHeaderWidth = "4xl" | "5xl" | "6xl" | "7xl" | "wide";

export interface AppHeaderProps {
  breadcrumbs?: AppHeaderBreadcrumb[];
  /** Brand link target (default /dashboard). */
  homeHref?: string;
  /** Accessible name of the brand link (default "FolioCraft Dashboard"). */
  homeLabel?: string;
  /** Small pill after the wordmark when there is no breadcrumb (e.g. "Workspace"). */
  badge?: React.ReactNode;
  /** Primary-action slot (always visible). */
  actions?: React.ReactNode;
  user?: AppHeaderUser | null;
  onLogout?: () => void;
  /** Extra entries for the compact account menu (shown below accountInlineFrom). */
  menuItems?: AppHeaderMenuItem[];
  /** Breakpoint from which name + Log out are shown inline (default lg). */
  accountInlineFrom?: AppHeaderBreakpoint;
  /** Content width, matching the page container (default 7xl). */
  width?: AppHeaderWidth;
  /** Stick to the top while scrolling (default true). */
  sticky?: boolean;
  /**
   * "FolioCraft" wordmark next to the logo: "from-sm" (default) hides it on
   * phones to leave room for a breadcrumb; "always" keeps it (pages without a
   * breadcrumb, e.g. the dashboard, have the room).
   */
  wordmark?: "from-sm" | "always";
  className?: string;
}

/** Static wordmark visibility classes. */
export const WORDMARK_CLASSES: Record<NonNullable<AppHeaderProps["wordmark"]>, string> = {
  "from-sm": "hidden sm:inline",
  always: "inline",
};

/** Up to two initials for the account button. */
export function getUserInitials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]!.charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : "";
  return (first + last).toUpperCase();
}

/** Splits a trail into the ancestors (collapsible) and the current page (always shown). */
export function splitBreadcrumbs(crumbs: readonly AppHeaderBreadcrumb[] = []): {
  ancestors: AppHeaderBreadcrumb[];
  current: AppHeaderBreadcrumb | null;
} {
  if (crumbs.length === 0) return { ancestors: [], current: null };
  return { ancestors: crumbs.slice(0, -1), current: crumbs[crumbs.length - 1]! };
}

/** Static class maps (Tailwind needs literal class names). */
export const ACCOUNT_INLINE_CLASSES: Record<AppHeaderBreakpoint, { inline: string; compact: string }> = {
  sm: { inline: "hidden sm:flex", compact: "sm:hidden" },
  md: { inline: "hidden md:flex", compact: "md:hidden" },
  lg: { inline: "hidden lg:flex", compact: "lg:hidden" },
  xl: { inline: "hidden xl:flex", compact: "xl:hidden" },
};

const WIDTH_CLASSES: Record<AppHeaderWidth, string> = {
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
  "7xl": "max-w-7xl",
  wide: "max-w-[1720px]",
};

const MENU_ITEM_CLASS = cx(
  "flex w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-[#334155] hover:bg-[#f8f7fd] hover:text-[#0f172a] transition-colors cursor-pointer",
  TOUCH_TARGET,
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf]"
);

function LogoutIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}

export default function AppHeader({
  breadcrumbs,
  homeHref = "/dashboard",
  homeLabel = "FolioCraft Dashboard",
  badge,
  actions,
  user,
  onLogout,
  menuItems = [],
  accountInlineFrom = "lg",
  width = "7xl",
  sticky = true,
  wordmark = "from-sm",
  className,
}: AppHeaderProps): React.JSX.Element {
  const {
    close: closeMenu,
    triggerRef: menuTriggerRef,
    panelRef: menuPanelRef,
    triggerProps: menuTriggerProps,
    panelProps: menuPanelProps,
  } = useDisclosure<HTMLButtonElement, HTMLDivElement>();
  const { ancestors, current } = splitBreadcrumbs(breadcrumbs);
  const hasAccount = Boolean(user || onLogout || menuItems.length > 0);
  const bp = ACCOUNT_INLINE_CLASSES[accountInlineFrom];

  const handleLogout = () => {
    closeMenu();
    onLogout?.();
  };

  return (
    <header
      data-testid="app-header"
      className={cx(
        "z-40 w-full bg-white/85 backdrop-blur-md border-b border-[#eae6f5]",
        sticky && "sticky top-0",
        className
      )}
    >
      <div className={cx(WIDTH_CLASSES[width], "mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3")}>
        {/* Brand + breadcrumb: the only flexible part of the row. */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <Link
            href={homeHref}
            aria-label={homeLabel}
            className={cx("group flex shrink-0 items-center justify-center gap-2.5 min-w-11 rounded-lg", TOUCH_TARGET, FOCUS_RING)}
          >
            <FolioCraftLogo className="w-8 h-8 rounded-lg shadow-sm transition-transform group-hover:scale-105 motion-reduce:group-hover:scale-100" />
            <span className={cx(WORDMARK_CLASSES[wordmark], "text-xl font-bold tracking-tight text-[#0f172a] font-sans")} aria-hidden="true">
              Folio<span className="text-[#6e56cf]">Craft</span>
            </span>
          </Link>

          {!current && badge && (
            <span className="inline-flex shrink-0 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-[#6e56cf] bg-[#f3f0ff] border border-[#dcd3f8] px-2 py-0.5 rounded-full">
              {badge}
            </span>
          )}

          {current && (
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-2 text-xs font-semibold">
                {ancestors.map((crumb) => (
                  <li key={`${crumb.label}-${crumb.href ?? ""}`} className="hidden md:flex shrink-0 items-center gap-2">
                    <span aria-hidden="true" className="text-[#cbd5e1] font-light">/</span>
                    {crumb.href ? (
                      <Link
                        href={crumb.href}
                        className={cx(
                          "inline-flex items-center min-h-6 pointer-coarse:min-h-11 rounded-sm text-[#64748b] hover:text-[#0f172a] transition-colors",
                          FOCUS_RING
                        )}
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="text-[#64748b]">{crumb.label}</span>
                    )}
                  </li>
                ))}
                <li className="flex min-w-0 items-center gap-2">
                  <span aria-hidden="true" className="text-[#cbd5e1] font-light">/</span>
                  <span aria-current="page" title={current.label} className="truncate text-[#6e56cf]">
                    {current.label}
                  </span>
                </li>
              </ol>
            </nav>
          )}
        </div>

        {/* Page actions + account: never shrink, so they never collide with the breadcrumb. */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {actions && (
            <div data-testid="app-header-actions" className="flex items-center gap-2">
              {actions}
            </div>
          )}

          {hasAccount && (
            <>
              {/* Inline account (wide screens) */}
              <div data-testid="app-header-account-inline" className={cx(bp.inline, "items-center gap-3")}>
                {user && (
                  <div className="flex max-w-[12rem] items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f8f7fd] border border-[#eae6f5] text-xs">
                    <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full bg-[#10b981]" />
                    <span className="truncate font-semibold text-[#0f172a]">
                      <span className="sr-only">Signed in as </span>
                      {user.name}
                    </span>
                  </div>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className={cx(
                      "text-xs font-semibold text-[#64748b] hover:text-[#dc2626] px-3.5 py-2 pointer-coarse:min-h-11 rounded-xl border border-[#eae6f5] hover:border-[#fecaca] hover:bg-[#fef2f2] transition-colors cursor-pointer",
                      FOCUS_RING
                    )}
                  >
                    Log out
                  </button>
                )}
              </div>

              {/* Compact account menu (small screens) */}
              <div data-testid="app-header-account-menu" className={cx(bp.compact, "relative")}>
                <button
                  ref={menuTriggerRef}
                  type="button"
                  {...menuTriggerProps}
                  aria-label={user ? `Account menu for ${user.name}` : "Account menu"}
                  className={cx(
                    "inline-flex items-center justify-center rounded-full bg-[#f3f0ff] border border-[#dcd3f8] text-xs font-bold text-[#6e56cf] hover:bg-[#eae4fc] transition-colors cursor-pointer",
                    TOUCH_TARGET_SQUARE,
                    FOCUS_RING
                  )}
                >
                  <span aria-hidden="true">{getUserInitials(user?.name)}</span>
                </button>

                <div
                  ref={menuPanelRef}
                  {...menuPanelProps}
                  data-testid="app-header-menu-panel"
                  className="absolute right-0 top-full mt-2 z-50 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#eae6f5] bg-white p-1.5 shadow-lg shadow-[#6e56cf]/10"
                >
                  {user && (
                    <div className="px-3 py-2.5 border-b border-[#f1edf9] mb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Signed in as</p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-[#0f172a]">{user.name}</p>
                      {user.email && <p className="truncate text-xs text-[#64748b]">{user.email}</p>}
                    </div>
                  )}

                  {menuItems.length > 0 && (
                    <ul className="flex flex-col gap-0.5">
                      {menuItems.map((item) => (
                        <li key={item.label}>
                          {item.href ? (
                            item.external ? (
                              <a
                                href={item.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={MENU_ITEM_CLASS}
                                onClick={() => {
                                  item.onSelect?.();
                                  closeMenu();
                                }}
                              >
                                {item.icon}
                                <span className="truncate">{item.label}</span>
                                <span className="sr-only"> (opens in new tab)</span>
                              </a>
                            ) : (
                              <Link
                                href={item.href}
                                className={MENU_ITEM_CLASS}
                                onClick={() => {
                                  item.onSelect?.();
                                  closeMenu();
                                }}
                              >
                                {item.icon}
                                <span className="truncate">{item.label}</span>
                              </Link>
                            )
                          ) : (
                            <button
                              type="button"
                              className={MENU_ITEM_CLASS}
                              onClick={() => {
                                closeMenu();
                                item.onSelect?.();
                              }}
                            >
                              {item.icon}
                              <span className="truncate">{item.label}</span>
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className={cx(
                        MENU_ITEM_CLASS,
                        "mt-1 text-[#b91c1c] hover:bg-[#fef2f2] hover:text-[#b91c1c]",
                        (user || menuItems.length > 0) && "border-t border-[#f1edf9] rounded-t-none"
                      )}
                    >
                      <LogoutIcon />
                      <span>Log out</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
