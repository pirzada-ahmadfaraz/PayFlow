"use client";

import dynamic from "next/dynamic";
import type { InvoiceStatus } from "@/lib/supabase/types";

// Dynamic import PaymentClient to avoid SSR issues with MeshJS and QRCode
const PaymentClient = dynamic(() => import("./PaymentClient"), {
  ssr: false,
  loading: () => (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-16 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-2xl bg-bg-tertiary animate-pulse mx-auto mb-4" />
          <div className="h-6 w-32 bg-bg-tertiary animate-pulse rounded mx-auto mb-2" />
          <div className="h-4 w-24 bg-bg-tertiary animate-pulse rounded mx-auto" />
        </div>
        <div className="bg-bg-secondary border border-border rounded-2xl p-8">
          <div className="text-center mb-8">
            <div className="h-4 w-20 bg-bg-tertiary animate-pulse rounded mx-auto mb-2" />
            <div className="h-12 w-40 bg-bg-tertiary animate-pulse rounded mx-auto" />
          </div>
          <div className="h-48 bg-bg-tertiary animate-pulse rounded-xl" />
        </div>
      </div>
    </div>
  ),
});

interface PaymentWrapperProps {
  invoice: {
    id: string;
    invoiceNumber: number;
    amount: string;
    currency: string;
    itemName: string;
    memo: string;
    status: InvoiceStatus;
    expiresAt: string | null;
    createdAt: string;
  };
  address: string | null;
  merchantName: string;
  successUrl?: string | null;
  cancelUrl?: string | null;
}

export default function PaymentWrapper(props: PaymentWrapperProps) {
  return <PaymentClient {...props} />;
}







