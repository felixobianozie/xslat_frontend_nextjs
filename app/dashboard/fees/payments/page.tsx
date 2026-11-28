import type { Metadata } from "next";
import PaymentsList from "./components/Paymentslist";

export const metadata: Metadata = {
  title: "Fees | Payments",
  description:
    "Every payment recorded, and money waiting to be placed on fees.",
};

export default function FeesPaymentsPage() {
  return <PaymentsList />;
}
