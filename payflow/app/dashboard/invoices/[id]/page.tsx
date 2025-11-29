"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { copyToClipboard } from "@/lib/utils";
import { EXPLORER_URL } from "@/lib/constants";
import { getAdaPrice, formatUsd, formatAda } from "@/lib/price";
import type { Database } from "@/lib/supabase/types";

type Invoice = Database["public"]["Tables"]["invoices"]["Row"] & {
  invoice_addresses?: {
    address: string;
    derivation_path: string;
    derivation_index: number;
  }[];
  payments?: {
    id: string;
    tx_hash: string;
    amount: string;
    currency: string;
    status: string;
    confirmations: number;
    created_at: string;
  }[];
};

export default function InvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { supabase } = useSupabase();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [adaPrice, setAdaPrice] = useState<number>(0);
  const previousStatusRef = useRef<string | null>(null);
  const loadInvoiceRef = useRef<((silent?: boolean) => Promise<void>) | null>(null);

  const invoiceId = params.id as string;

  const fetchAdaPrice = async () => {
    try {
      const price = await getAdaPrice();
      setAdaPrice(price);
    } catch (error) {
      console.error("Failed to fetch ADA price:", error);
    }
  };

  // Initial load and setup
  useEffect(() => {
    const loadInvoice = async (silent = false) => {
      if (!silent) {
        setIsLoading(true);
      }
      try {
        const response = await fetch(`/api/invoices/${invoiceId}`);
        const data = await response.json();

        if (response.ok) {
          const newInvoice = data.invoice;
          
          // Check for status changes and show notifications
          if (previousStatusRef.current && previousStatusRef.current !== newInvoice.status && silent) {
            if (newInvoice.status === "paid") {
              toast.success("Payment received! Invoice is now paid.");
            } else if (newInvoice.status === "overpaid") {
              toast.success("Overpayment received!");
            } else if (newInvoice.status === "partial") {
              toast.info("Partial payment received");
            }
          }
          
          previousStatusRef.current = newInvoice.status;
          setInvoice(newInvoice);
        } else if (!silent) {
          toast.error("Invoice not found");
          router.push("/dashboard/invoices");
        }
      } catch (err) {
        if (!silent) {
          toast.error("Failed to load invoice");
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    };

    // Store the function in ref for use in updateStatus
    loadInvoiceRef.current = loadInvoice;

    // Initial load
    loadInvoice();
    fetchAdaPrice();

    // Auto-refresh for pending/partial invoices every 10 seconds
    const refreshInterval = setInterval(() => {
      // Only refresh if status is pending or partial
      if (previousStatusRef.current && ["pending", "partial"].includes(previousStatusRef.current)) {
        loadInvoice(true);
      }
    }, 10000);

    return () => clearInterval(refreshInterval);
  }, [invoiceId, router]);

  const updateStatus = async (newStatus: string) => {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        toast.success(`Invoice marked as ${newStatus}`);
        loadInvoiceRef.current?.();
      } else {
        toast.error("Failed to update invoice");
      }
    } catch (err) {
      toast.error("Failed to update invoice");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyAddress = async () => {
    if (invoice?.invoice_addresses?.[0]?.address) {
      const success = await copyToClipboard(invoice.invoice_addresses[0].address);
      if (success) {
        toast.success("Address copied!");
      }
    }
  };

  const handleCopyLink = async () => {
    if (invoice?.invoice_addresses?.[0]?.address) {
      const paymentUrl = `${window.location.origin}/pay/${invoice.id}`;
      const success = await copyToClipboard(paymentUrl);
      if (success) {
        toast.success("Payment link copied!");
      }
    }
  };

  // Calculate USD equivalent
  const getUsdAmount = (adaAmount: string): string => {
    if (!adaPrice || adaPrice <= 0) return "";
    const ada = parseFloat(adaAmount);
    if (isNaN(ada)) return "";
    return formatUsd(ada * adaPrice);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className="h-8 w-48 bg-bg-tertiary rounded-lg animate-shimmer" />
        <Card>
          <div className="space-y-4">
            <div className="h-6 w-32 bg-bg-tertiary rounded animate-shimmer" />
            <div className="h-4 w-64 bg-bg-tertiary rounded animate-shimmer" />
          </div>
        </Card>
      </div>
    );
  }

  if (!invoice) {
    return null;
  }

  const address = invoice.invoice_addresses?.[0]?.address;
  const paymentUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/pay/${invoice.id}`;
  const usdAmount = getUsdAmount(invoice.amount);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between animate-fadeIn">
        <div>
          <button
            onClick={() => router.back()}
            className="text-text-muted hover:text-text-secondary mb-3 flex items-center gap-1.5 text-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <h1 className="text-display-sm font-bold text-text-primary">
            Invoice #{invoice.invoice_number}
          </h1>
        </div>
        <StatusBadge status={invoice.status} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Details */}
          <Card className="animate-fadeIn delay-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-cyan-muted flex items-center justify-center">
                <svg className="w-5 h-5 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Details</h2>
                <p className="text-sm text-text-muted">Invoice information</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-xs uppercase tracking-wide text-text-muted mb-1">Item</p>
                <p className="font-medium text-text-primary">{invoice.item_name}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-text-muted mb-1">Amount</p>
                <div>
                  <p className="font-medium text-text-primary">
                    {formatAda(parseFloat(invoice.amount))} <span className="text-text-muted">ADA</span>
                  </p>
                  {usdAmount && (
                    <p className="text-sm text-text-secondary">
                      ≈ {usdAmount}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-text-muted mb-1">Created</p>
                <p className="font-medium text-text-primary">
                  {new Date(invoice.created_at).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-text-muted mb-1">Expires</p>
                <p className="font-medium text-text-primary">
                  {invoice.expires_at
                    ? new Date(invoice.expires_at).toLocaleString()
                    : "Never"}
                </p>
              </div>
              {invoice.memo && (
                <div className="col-span-2">
                  <p className="text-xs uppercase tracking-wide text-text-muted mb-1">Memo</p>
                  <p className="font-medium text-text-primary">{invoice.memo}</p>
                </div>
              )}
            </div>
          </Card>

          {/* Payment Link - Prominent Section */}
          <Card className="animate-fadeIn delay-150 border-accent/30 bg-accent-muted/20">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.193-9.193a4.5 4.5 0 00-6.364 0l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Payment Link</h2>
                <p className="text-sm text-text-muted">Share this link with your customer</p>
              </div>
            </div>
            <div 
              onClick={handleCopyLink}
              className="p-4 bg-bg-tertiary rounded-xl border border-border break-all font-mono text-sm text-accent cursor-pointer hover:border-accent hover:bg-accent-muted/30 transition-all duration-200 mb-4"
            >
              {paymentUrl}
            </div>
            <Button variant="primary" onClick={handleCopyLink} fullWidth>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy Payment Link
            </Button>
          </Card>

          {/* Payment Address */}
          {address && (
            <Card className="animate-fadeIn delay-200">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center">
                  <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">Payment Address</h2>
                  <p className="text-sm text-text-muted">Unique address for this invoice</p>
                </div>
              </div>
              <div className="p-4 bg-bg-tertiary rounded-xl border border-border break-all font-mono text-sm text-text-secondary mb-4">
                {address}
              </div>
              <Button variant="secondary" onClick={handleCopyAddress}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Copy Address
              </Button>
            </Card>
          )}

          {/* Payments */}
          <Card className="animate-fadeIn delay-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-success-muted flex items-center justify-center">
                <svg className="w-5 h-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Payments</h2>
                <p className="text-sm text-text-muted">Received transactions</p>
              </div>
            </div>
            {invoice.payments && invoice.payments.length > 0 ? (
              <div className="space-y-3">
                {invoice.payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between p-4 bg-bg-tertiary rounded-xl border border-border"
                  >
                    <div>
                      <p className="font-medium text-text-primary">
                        {formatAda(parseFloat(payment.amount))} {payment.currency}
                      </p>
                      {adaPrice > 0 && (
                        <p className="text-sm text-text-secondary">
                          ≈ {formatUsd(parseFloat(payment.amount) * adaPrice)}
                        </p>
                      )}
                      <a
                        href={`${EXPLORER_URL}/transaction/${payment.tx_hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-accent hover:text-accent-hover font-mono transition-colors"
                      >
                        {payment.tx_hash.slice(0, 16)}...
                      </a>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={payment.status as any} size="sm" />
                      <p className="text-xs text-text-muted mt-1">
                        {payment.confirmations} confirmations
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-14 h-14 rounded-2xl bg-bg-tertiary flex items-center justify-center mx-auto mb-4">
                  <svg className="w-7 h-7 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-text-muted">No payments received yet</p>
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* QR Code */}
          {address && (
            <Card className="animate-fadeIn delay-100">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-bg-tertiary flex items-center justify-center">
                  <svg className="w-5 h-5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 6.75h.75v.75h-.75v-.75zM6.75 16.5h.75v.75h-.75v-.75zM16.5 6.75h.75v.75h-.75v-.75zM13.5 13.5h.75v.75h-.75v-.75zM13.5 19.5h.75v.75h-.75v-.75zM19.5 13.5h.75v.75h-.75v-.75zM19.5 19.5h.75v.75h-.75v-.75zM16.5 16.5h.75v.75h-.75v-.75z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">Scan to Pay</h2>
                  <p className="text-sm text-text-muted">QR code for payment</p>
                </div>
              </div>
              <div className="flex justify-center p-5 bg-white rounded-xl">
                <QRCodeSVG value={paymentUrl} size={180} level="M" includeMargin />
              </div>
              <p className="text-sm text-text-muted text-center mt-4">
                Scan with a Cardano wallet app
              </p>
            </Card>
          )}

          {/* Actions */}
          <Card className="animate-fadeIn delay-200">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-warning-muted flex items-center justify-center">
                <svg className="w-5 h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Actions</h2>
                <p className="text-sm text-text-muted">Manage this invoice</p>
              </div>
            </div>
            <div className="space-y-3">
              {invoice.status === "pending" && (
                <>
                  <Button
                    fullWidth
                    variant="success"
                    onClick={() => updateStatus("paid")}
                    loading={isUpdating}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Mark as Paid
                  </Button>
                  <Button
                    fullWidth
                    variant="secondary"
                    onClick={() => updateStatus("cancelled")}
                    loading={isUpdating}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Cancel Invoice
                  </Button>
                </>
              )}
              {invoice.status === "paid" && (
                <Button
                  fullWidth
                  onClick={() => router.push(`/dashboard/withdrawals?invoice=${invoice.id}`)}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  Withdraw Funds
                </Button>
              )}
              <Button
                fullWidth
                variant="danger"
                onClick={() => {
                  if (confirm("Are you sure you want to delete this invoice?")) {
                    fetch(`/api/invoices/${invoice.id}`, { method: "DELETE" }).then(() => {
                      toast.success("Invoice deleted");
                      router.push("/dashboard/invoices");
                    });
                  }
                }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete Invoice
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
