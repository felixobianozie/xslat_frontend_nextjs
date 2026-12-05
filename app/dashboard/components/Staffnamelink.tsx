// ─────────────────────────────────────────────────────────────────────────────
// Staffnamelink.tsx
//
// A staff member's name as a link to their staff profile at
// /dashboard/staff-profile?id=<portfolio id>, opened in the same tab.
//
// The text keeps the colour, size and weight of the text it replaces, so it
// fits any design. It shows that it can be clicked through:
//   - a soft violet dotted underline, always visible, so it reads as a link on
//     touch screens where there is no hover,
//   - the underline turning solid and darker on hover, keyboard focus and tap,
//   - a pointer cursor,
//   - a focus ring for keyboard users.
//
// Anyone can follow the link. The staff profile page decides whether the viewer
// may see the profile, as it does for any visit.
// ─────────────────────────────────────────────────────────────────────────────

import Link from "next/link";
import type { ReactNode } from "react";

// The link's classes, grouped by purpose.
const LINK_CLASSES = [
  // Always visible: a soft dotted underline under the name.
  "cursor-pointer underline decoration-dotted decoration-2 decoration-violet-300 underline-offset-[3px]",
  // Hover (mouse) and active (while tapped): a solid, darker underline.
  "hover:decoration-solid hover:decoration-violet-500",
  "active:decoration-solid active:decoration-violet-500",
  // Keyboard focus: the same solid underline plus a ring around the name.
  "rounded-sm focus:outline-none focus-visible:decoration-solid focus-visible:decoration-violet-500",
  "focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2",
].join(" ");

interface StaffNameLinkProps {
  // The staff member's portfolio id at this school.
  portfolioId: string;
  children: ReactNode;
  // Layout classes from the place the name is shown (truncate, block, …).
  className?: string;
}

export default function StaffNameLink({
  portfolioId,
  children,
  className = "",
}: StaffNameLinkProps) {
  return (
    <Link
      href={`/dashboard/staff-profile?id=${encodeURIComponent(portfolioId)}`}
      // A list can show many names. Without this, every name that scrolls into
      // view would fetch its profile page in the background.
      prefetch={false}
      className={`${LINK_CLASSES} ${className}`}
    >
      {children}
    </Link>
  );
}
