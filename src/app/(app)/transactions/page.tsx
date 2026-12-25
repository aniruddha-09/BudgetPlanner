import { Suspense } from "react";
import { TransactionsClient } from "@/components/transactions-client";

export default function TransactionsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading transactions…</p>}>
      <TransactionsClient />
    </Suspense>
  );
}
