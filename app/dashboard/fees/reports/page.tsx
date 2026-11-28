import type { Metadata } from "next";
import Reports from "./components/Reports";

export const metadata: Metadata = {
  title: "Fees | Reports",
  description: "Cash book, outstanding fees and adjustments.",
};

export default function FeesReportsPage() {
  return <Reports />;
}
