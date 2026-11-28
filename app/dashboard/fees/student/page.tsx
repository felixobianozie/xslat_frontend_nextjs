import type { Metadata } from "next";
import Link from "next/link";
import EmptyState from "@/app/dashboard/components/Emptystate";
import StudentAccount from "./components/Studentaccount";

export const metadata: Metadata = {
  title: "Fees | Student account",
  description: "One student's fee account across every term.",
};

export default async function FeesStudentPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  if (!id) {
    return (
      <div className="space-y-4 text-center">
        <EmptyState
          title="No student selected"
          description="Open a student from a class, the debtors list or the counter."
        />
        <Link
          href="/dashboard/fees/counter"
          className="inline-block rounded-full border border-violet-200 px-5 py-2 text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-50"
        >
          Find a student
        </Link>
      </div>
    );
  }

  return <StudentAccount studentId={id} />;
}
