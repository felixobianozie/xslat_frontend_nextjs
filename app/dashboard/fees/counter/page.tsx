import type { Metadata } from "next";
import Counter from "./components/Counter";

export const metadata: Metadata = {
  title: "Fees | Counter",
  description: "Find a student, take a payment and print the receipt.",
};

export default function FeesCounterPage() {
  return <Counter />;
}
