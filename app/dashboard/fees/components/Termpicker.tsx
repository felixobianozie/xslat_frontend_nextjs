"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Termpicker.tsx
//
// Chooses the term a fees page shows, with the broadsheet's session and term
// dropdowns. It starts on `initialTermId` when given (e.g. a term passed in a
// link) or else on the school's current term. `onChange` receives the chosen
// term's id and whether it is the current term (a past term's charges can no
// longer change).
// ─────────────────────────────────────────

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useClientAuthFetch } from "@/lib/Useclientauthfetch";
import SessionTermFilterBar from "@/app/dashboard/broadsheet/arms/components/SessionTermFilterBar";
import type { SessionListItem } from "@/app/dashboard/broadsheet/arms/page";
import { useCurrentTerm } from "@/app/dashboard/configurations/hooks/Usecurrentterm";
import { SESSIONS_KEY } from "@/app/dashboard/configurations/configutils";

const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "";

interface TermPickerProps {
  onChange: (termId: string, isCurrent: boolean) => void;
  /** The term to start on instead of the current term. */
  initialTermId?: string;
}

export default function TermPicker({
  onChange,
  initialTermId,
}: TermPickerProps) {
  const { clientAuthFetch } = useClientAuthFetch();
  const { currentTerm } = useCurrentTerm();
  const [picked, setPicked] = useState<{
    sessionId: string;
    termId: string;
  } | null>(null);

  // Shares the calendar's cache, so the Configurations page and this picker
  // read the sessions once.
  const sessions = useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async () => {
      const { data, error } = await clientAuthFetch<{
        data: SessionListItem[];
      }>(`session/list/?school-id=${SCHOOL_ID}`);
      if (error) throw new Error(error.message);
      return data!;
    },
  });

  if (!currentTerm) return null;

  // A starting term is shown under its own session once the sessions load.
  const startSessionId = initialTermId
    ? sessions.data?.data.find((session) =>
        session.terms.some((term) => term.id === initialTermId),
      )?.id
    : undefined;
  const selectedSessionId =
    picked?.sessionId ?? startSessionId ?? currentTerm.session.id;
  const selectedTermId =
    picked?.termId ??
    (startSessionId ? initialTermId : undefined) ??
    currentTerm.id;

  return (
    <SessionTermFilterBar
      sessions={sessions.data?.data ?? []}
      selectedSessionId={selectedSessionId}
      selectedTermId={selectedTermId}
      currentSessionId={currentTerm.session.id}
      currentTermId={currentTerm.id}
      isLoading={sessions.isPending}
      onChange={(sessionId, termId) => {
        setPicked({ sessionId, termId });
        onChange(termId, termId === currentTerm.id);
      }}
    />
  );
}
