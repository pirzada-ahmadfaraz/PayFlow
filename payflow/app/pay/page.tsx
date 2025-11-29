"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { Card, LoadingSpinner } from "@/components/ui";
import { decodeInvoice, DecodedInvoice } from "@/lib/invoice";
import { APP_NAME } from "@/lib/constants";

const PaymentCard = dynamic(() => import("@/components/PaymentCard"), {
  ssr: false,
  loading: () => (
    <Card className="animate-pulse">
      <div className="space-y-4">
        <div className="h-6 rounded bg-gray-200" />
        <div className="h-6 rounded bg-gray-200" />
        <div className="h-48 rounded bg-gray-100" />
      </div>
    </Card>
  ),
});

function PaymentContent() {
  const searchParams = useSearchParams();
  const [invoice, setInvoice] = useState<DecodedInvoice | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadInvoice = async () => {
      const q = searchParams.get("q");
      const s = searchParams.get("s");

      if (!q || !s) {
        setInvoice({
          payload: {} as any,
          isValid: false,
          isExpired: false,
          error: "Invalid payment link - missing parameters",
        });
        setIsLoading(false);
        return;
      }

      try {
        const decoded = await decodeInvoice(q, s);
        setInvoice(decoded);
      } catch (err) {
        console.error("Failed to decode invoice:", err);
        setInvoice({
          payload: {} as any,
          isValid: false,
          isExpired: false,
          error: "Failed to decode payment link",
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadInvoice();
  }, [searchParams]);

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-gray-500">Loading payment details...</p>
        </div>
      </div>
    );
  }

  // Error states
  if (!invoice || !invoice.isValid) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <Card className="max-w-md w-full text-center" variant="elevated">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            {invoice?.isExpired ? (
              <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            )}
          </div>
          
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            {invoice?.isExpired ? "Invoice Expired" : "Invalid Payment Link"}
          </h2>
          <p className="text-gray-500 mb-6">
            {invoice?.error || "This payment link is invalid or has been tampered with."}
          </p>
          
          <a
            href="/"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-medium bg-primary-500 text-white hover:bg-primary-600 transition-all duration-200"
          >
            Create New Invoice
          </a>
        </Card>
      </div>
    );
  }

  // Valid invoice - show payment card
  return (
    <div className="min-h-[60vh] py-12 px-4">
      <div className="max-w-md mx-auto">
        {/* PayFlow branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm">
            <div className="w-6 h-6 rounded-md bg-primary-500 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-600">Powered by {APP_NAME}</span>
          </div>
        </div>

        <PaymentCard invoice={invoice.payload} />

        {/* Security note */}
        <p className="mt-6 text-center text-xs text-gray-400">
          This invoice is cryptographically signed and tamper-proof.
          <br />
          Payments are sent directly to the merchant&apos;s wallet.
        </p>
      </div>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense fallback={
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-gray-500">Loading...</p>
        </div>
      </div>
    }>
      <PaymentContent />
    </Suspense>
  );
}
