"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Invoiceprinter.tsx
//
// Prints term invoices on request: for a whole class (arm-id) or one student
// (student-id). The invoices are fetched when asked for, rendered into the
// hidden print target, then printed (one per page).
// ─────────────────────────────────────────

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useFeesApi } from "../hooks/Usefees";
import { InvoiceDocuments, PrintTarget, useFeesPrint } from "./Printdocs";

export function useInvoicePrinter() {
  const api = useFeesApi();
  const [invoices, setInvoices] = useState<FeeInvoices | null>(null);
  const [loading, setLoading] = useState(false);
  const { ref, print } = useFeesPrint(() =>
    invoices
      ? `Invoices ${invoices.term.name} ${invoices.term.session}`
      : "Invoices",
  );

  // Print once the fetched invoices are in the print target.
  useEffect(() => {
    if (invoices) print();
  }, [invoices, print]);

  async function printInvoices(params: {
    "arm-id"?: string;
    "student-id"?: string;
    "term-id"?: string;
  }) {
    setLoading(true);
    try {
      const response = await api.get<FeesEnvelope<FeeInvoices>>(
        "bill/invoice/",
        params,
      );
      if (response.data.invoices.length === 0) {
        toast.info("There are no bills to invoice.");
        return;
      }
      setInvoices(response.data);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setLoading(false);
    }
  }

  const target = invoices ? (
    <PrintTarget printRef={ref}>
      <InvoiceDocuments invoices={invoices} />
    </PrintTarget>
  ) : null;

  return { printInvoices, loading, target };
}
