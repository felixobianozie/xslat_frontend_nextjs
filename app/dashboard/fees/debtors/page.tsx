import type { Metadata } from "next";
import DebtorsList from "./components/Debtorslist";

export const metadata: Metadata = {
  title: "Fees | Debtors",
  description: "Students who still owe, largest debt first.",
};

export default function FeesDebtorsPage() {
  return <DebtorsList />;
}
