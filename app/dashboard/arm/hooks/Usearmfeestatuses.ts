// ─────────────────────────────────────────────────────────────────────────────
// Usearmfeestatuses.ts
//
// Each student's standing on fees for the arm's term (cleared, part-paid or
// owing, counting arrears), from the class-fees endpoint:
//   GET fees/arm/?school-id=…&arm-id=…
//
// Reading fees needs any one of the fee permissions. A user with none gets
// `denied: true` instead of an error, so the class members tab can show a
// quiet "—" rather than a failure, and the request is not retried.
//
// The key starts with "fees", so anything that changes fees and refreshes
// the "fees" queries refreshes these statuses too.
// ─────────────────────────────────────────────────────────────────────────────

import { useQuery } from "@tanstack/react-query";

import { useClientAuthFetch } from "@/lib/Useclientauthfetch";
import { useArmDetails, type ApiEnvelope } from "../context/Armdetailsprovider";

const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "";

export interface ArmFeeStatuses {
  denied: boolean;
  /** Keyed by student id; `bill_id` is null when no fees apply to them. */
  byStudent: Record<string, ClassFeeStatusStudent>;
}

export function useArmFeeStatuses() {
  const { armId } = useArmDetails();
  const { clientAuthFetch } = useClientAuthFetch();

  return useQuery<ArmFeeStatuses>({
    queryKey: ["fees", "class-statuses", armId],
    queryFn: async () => {
      const url = `fees/arm/?school-id=${SCHOOL_ID}&arm-id=${armId}`;
      const { data, error } =
        await clientAuthFetch<ApiEnvelope<ClassFeesResponse>>(url);
      if (error?.status === 403) return { denied: true, byStudent: {} };
      if (error) throw new Error(error.message);

      const byStudent: Record<string, ClassFeeStatusStudent> = {};
      for (const student of data?.data.students ?? []) {
        byStudent[student.id] = student;
      }
      return { denied: false, byStudent };
    },
    enabled: !!armId,
    retry: false,
  });
}
