"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Receiptprinter.tsx
//
// Prints a payment's receipt straight away, without the preview: the receipt
// is fetched, rendered into the hidden print target, then the print dialog
// opens once. Each request prints exactly once; re-renders never print again.
// ─────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useFeesApi } from "../hooks/Usefees";
import { PrintTarget, ReceiptDocument, useFeesPrint } from "./Printdocs";

export function useReceiptPrinter() {
  const api = useFeesApi();
  const [receipt, setReceipt] = useState<FeeReceipt | null>(null);
  // Set when a receipt is asked for, cleared as its printing starts.
  const pendingRef = useRef(false);
  const { ref, print } = useFeesPrint(() =>
    receipt ? `Receipt ${receipt.receipt_number}` : "Receipt",
  );

  // Print once the fetched receipt is in the print target.
  useEffect(() => {
    if (!receipt || !pendingRef.current) return;
    pendingRef.current = false;
    print();
  }, [receipt, print]);

  async function printReceipt(paymentId: string) {
    try {
      const response = await api.get<FeesEnvelope<FeeReceipt>>(
        "payment/receipt/",
        { id: paymentId },
      );
      pendingRef.current = true;
      setReceipt(response.data);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : String(failure));
    }
  }

  const target = receipt ? (
    <PrintTarget printRef={ref}>
      <ReceiptDocument receipt={receipt} />
    </PrintTarget>
  ) : null;

  return { printReceipt, target };
}
