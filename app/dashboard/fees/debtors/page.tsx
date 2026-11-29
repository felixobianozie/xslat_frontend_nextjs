import type { Metadata } from "next";
import { Suspense } from "react";
import DebtorsList from "./components/Debtorslist";

export const metadata: Metadata = {
  title: "Fees | Debtors",
  description: "Students who still owe, largest debt first.",
};

// The list reads its starting filters from the link (useSearchParams), which
// needs a Suspense boundary on a pre-rendered page.
export default function FeesDebtorsPage() {
  return (
    <Suspense>
      <DebtorsList />
    </Suspense>
  );
}
