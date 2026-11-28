"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Feeslayout.tsx
//
// The frame every fees page shares: the fees sub-navigation (Overview,
// Counter, Debtors, Payments, Reports) and the page title. On a phone the
// navigation scrolls sideways.
// ─────────────────────────────────────────

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  {
    label: "Overview",
    href: "/dashboard/fees/arms",
    also: ["/dashboard/fees/arm"],
  },
  { label: "Counter", href: "/dashboard/fees/counter", also: [] },
  { label: "Debtors", href: "/dashboard/fees/debtors", also: [] },
  { label: "Payments", href: "/dashboard/fees/payments", also: [] },
  { label: "Reports", href: "/dashboard/fees/reports", also: [] },
];

interface FeesLayoutProps {
  title: string;
  description?: string;
  /** Buttons shown beside the title (below it on a phone). */
  actions?: ReactNode;
  children: ReactNode;
}

export default function FeesLayout({
  title,
  description,
  actions,
  children,
}: FeesLayoutProps) {
  const pathname = usePathname();

  return (
    <div className="space-y-5 pb-10">
      <nav aria-label="Fees" className="-mx-1 overflow-x-auto">
        <ul className="flex min-w-max gap-1 px-1">
          {NAV.map((item) => {
            const active =
              pathname === item.href || item.also.includes(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-block rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-violet-600 text-white"
                      : "bg-white text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{title}</h1>
          {description && (
            <p className="mt-0.5 text-xs text-slate-400">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>

      {children}
    </div>
  );
}

/** A small rounded button for page and panel actions. */
export function FeesButton({
  children,
  onClick,
  href,
  tone = "plain",
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  tone?: "primary" | "plain" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const classes = `inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    tone === "primary"
      ? "bg-violet-600 text-white hover:bg-violet-700"
      : tone === "danger"
        ? "bg-rose-600 text-white hover:bg-rose-700"
        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
  }`;
  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={classes}
    >
      {children}
    </button>
  );
}
