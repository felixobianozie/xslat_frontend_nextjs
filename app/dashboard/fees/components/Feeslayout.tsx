"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Feeslayout.tsx
//
// The frame every fees page shares: the fees navigation (Overview, Take
// payments, Debtors, Payments, Reports, and Set up fees, which opens the fee
// list in Configurations) and the page heading, or a page's own `banner` in
// its place. On a phone the navigation scrolls sideways.
//
// Pages a level down (a class's fees, a student's account) pass `back`
// instead: a link back up, styled like the arm page's "Back to class list".
// With an `href` it goes there; without one it returns to the previous page,
// or to the fees overview when there is none (a new tab or a bookmark).
// ─────────────────────────────────────────

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ButtonLoader from "@/app/dashboard/components/Buttonloader";

const NAV = [
  {
    label: "Overview",
    href: "/dashboard/fees/arms",
    also: ["/dashboard/fees/arm"],
  },
  { label: "Take payments", href: "/dashboard/fees/counter", also: [] },
  { label: "Debtors", href: "/dashboard/fees/debtors", also: [] },
  { label: "Payments", href: "/dashboard/fees/payments", also: [] },
  { label: "Reports", href: "/dashboard/fees/reports", also: [] },
  {
    label: "Set up fees",
    href: "/dashboard/configurations?tab=fees&view=term",
    also: [],
  },
];

const OVERVIEW_HREF = "/dashboard/fees/arms";

const BACK_CLASSES =
  "inline-flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-700";

interface FeesLayoutProps {
  title: string;
  description?: string;
  /** Buttons shown beside the title (below it on a phone). */
  actions?: ReactNode;
  /** Shown instead of the plain heading (e.g. the overview's banner). */
  banner?: ReactNode;
  /** Replaces the navigation with a link back up (see the note above). */
  back?: { label: string; href?: string };
  children: ReactNode;
}

export default function FeesLayout({
  title,
  description,
  actions,
  banner,
  back,
  children,
}: FeesLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    // `relative` keeps absolutely positioned pieces (e.g. screen-reader-only
    // labels) inside the page; the dashboard's scrolling <main> is not
    // positioned, so without it they would stretch the whole document.
    <div className="relative space-y-5 pb-10">
      {back ? (
        back.href ? (
          <Link href={back.href} className={BACK_CLASSES}>
            <ArrowLeft size={12} />
            {back.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() =>
              window.history.length > 1
                ? router.back()
                : router.push(OVERVIEW_HREF)
            }
            className={`cursor-pointer ${BACK_CLASSES}`}
          >
            <ArrowLeft size={12} />
            {back.label}
          </button>
        )
      ) : (
        <nav aria-label="Fees" className="-mx-1 overflow-x-auto scrollbar-hide">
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
                        : "bg-slate-200 text-black hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {banner ?? (
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">{title}</h1>
            {description && (
              <p className="mt-0.5 text-xs text-slate-400">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </header>
      )}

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
  tight = false,
  loading = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  tone?: "primary" | "plain" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
  /** Less side padding on a phone, for buttons that share a narrow line. */
  tight?: boolean;
  /** Shows the loading dots in place of the label (which keeps its space,
   * so the button does not change size) and makes the button inactive. */
  loading?: boolean;
}) {
  const classes = `relative inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    tight ? "px-2 sm:px-4" : "px-4"
  } ${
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
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
    >
      {loading ? (
        <>
          <span className="invisible inline-flex items-center gap-1.5">
            {children}
          </span>
          <span className="absolute inset-0 flex items-center justify-center">
            {/* White dots on violet or red; violet on the plain white button. */}
            <ButtonLoader
              dotColor={tone === "plain" ? "bg-violet-500" : "bg-white"}
            />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
