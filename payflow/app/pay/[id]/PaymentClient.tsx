"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Button, Card } from "@/components/ui";
import { copyToClipboard } from "@/lib/utils";
import { EXPLORER_URL } from "@/lib/constants";
import { getAdaPrice, formatUsd, formatAda } from "@/lib/price";
import type { InvoiceStatus } from "@/lib/supabase/types";

// Dynamically import QRCodeSVG to avoid SSR issues
const QRCodeSVG = dynamic(
  () => import("qrcode.react").then((mod) => mod.QRCodeSVG),
  { ssr: false, loading: () => <div className="w-[180px] h-[180px] bg-gray-200 animate-pulse rounded" /> }
);

// Dynamically import wallet-related components
const WalletButton = dynamic(() => import("@/components/WalletButton"), { ssr: false });

// Create a wrapper for wallet hook usage
const WalletPayButton = dynamic(
  () => import("./WalletPayButton"),
  { ssr: false }
);

interface PaymentClientProps {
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

interface PaymentStatusResponse {
  status: InvoiceStatus;
  amountRequired: string;
  amountReceived: number | null;
  address: string | null;
  txHash?: string | null;
  hasPayments?: boolean;
  transactionCount?: number;
  error?: string;
}

export default function PaymentClient({
  invoice,
  address: initialAddress,
  merchantName,
  successUrl,
  cancelUrl,
}: PaymentClientProps) {
  const [txHash, setTxHash] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const [adaPrice, setAdaPrice] = useState<number>(0);
  const [address, setAddress] = useState<string | null>(initialAddress);
  const [isLoadingAddress, setIsLoadingAddress] = useState(!initialAddress);
  const [currentStatus, setCurrentStatus] = useState<InvoiceStatus>(invoice.status);
  const [amountReceived, setAmountReceived] = useState<number | null>(null);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);
  const isCheckingRef = useRef(false);
  const hasTriggeredRedirect = useRef(false);

  // Check payment status
  const checkPaymentStatus = useCallback(async () => {
    if (!address) return;
    if (isCheckingRef.current) return;
    
    // Don't check if already in a final state
    if (["paid", "overpaid", "expired", "cancelled"].includes(currentStatus)) return;
    
    isCheckingRef.current = true;
    
    try {
      // Add cache-busting timestamp
      const response = await fetch(`/api/pay/${invoice.id}/status?t=${Date.now()}`, {
        cache: 'no-store',
      });
      
      const data: PaymentStatusResponse = await response.json();
      
      console.log('[PaymentClient] Status check result:', data);
      
      if (!response.ok) {
        console.error('[PaymentClient] API request failed:', data);
        return;
      }
      
      // Log error if blockfrost failed but request succeeded
      if (data.error) {
        console.error('[PaymentClient] Blockfrost error:', data.error);
      }
      
      // Update status if changed
      if (data.status !== currentStatus) {
        setCurrentStatus(data.status);
        
        // Show toast notification for payment received
        if (data.status === "paid") {
          toast.success("Payment received! Thank you.");
        } else if (data.status === "overpaid") {
          toast.success("Payment received (overpaid)! Thank you.");
        } else if (data.status === "partial") {
          toast.info("Partial payment received.");
        }
      }
      
      // Update amount received
      if (data.amountReceived !== null && data.amountReceived !== undefined) {
        setAmountReceived(data.amountReceived);
      }
      
      // Update transaction hash if available
      if (data.txHash && !txHash) {
        setTxHash(data.txHash);
      }
    } catch (error: any) {
      console.error("[PaymentClient] Failed to check payment status:", error);
    } finally {
      isCheckingRef.current = false;
    }
  }, [address, invoice.id, currentStatus, txHash]);

  // Poll for payment status every 5 seconds when payment is pending
  useEffect(() => {
    // Only poll if we have an address and status is pending or partial
    if (!address) return;
    if (!["pending", "partial"].includes(currentStatus)) return;

    // Initial check after a short delay to ensure address is ready
    const initialCheck = setTimeout(checkPaymentStatus, 1000);

    // Set up polling interval (every 5 seconds for faster detection)
    const pollInterval = setInterval(checkPaymentStatus, 5000);

    return () => {
      clearTimeout(initialCheck);
      clearInterval(pollInterval);
    };
  }, [address, currentStatus, checkPaymentStatus]);

  useEffect(() => {
    // Fetch ADA price
    const fetchPrice = async () => {
      try {
        const price = await getAdaPrice();
        setAdaPrice(price);
      } catch (error) {
        console.error("Failed to fetch ADA price:", error);
      }
    };
    fetchPrice();
  }, []);

  // Generate address if not provided
  useEffect(() => {
    if (!initialAddress && !address) {
      const generateAddress = async () => {
        setIsLoadingAddress(true);
        try {
          const response = await fetch(`/api/pay/${invoice.id}/generate-address`, {
            method: "POST",
          });
          if (response.ok) {
            const data = await response.json();
            if (data.address) {
              setAddress(data.address);
            }
          }
        } catch (error) {
          console.error("Failed to generate address:", error);
        } finally {
          setIsLoadingAddress(false);
        }
      };
      generateAddress();
    }
  }, [invoice.id, initialAddress, address]);

  useEffect(() => {
    if (invoice.expiresAt) {
      const expiryDate = new Date(invoice.expiresAt);
      setIsExpired(expiryDate < new Date());

      // Set up timer to check expiry
      const interval = setInterval(() => {
        setIsExpired(expiryDate < new Date());
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [invoice.expiresAt]);

  // Auto-redirect to success URL when payment is confirmed
  useEffect(() => {
    const isPaid = currentStatus === "paid" || currentStatus === "overpaid";

    // Only trigger redirect once and only if we have a success URL
    if (isPaid && successUrl && !hasTriggeredRedirect.current) {
      hasTriggeredRedirect.current = true;

      // Start countdown (5 seconds)
      setRedirectCountdown(5);

      const countdownInterval = setInterval(() => {
        setRedirectCountdown((prev) => {
          if (prev === null || prev <= 1) {
            clearInterval(countdownInterval);
            // Redirect to success URL
            window.location.href = successUrl;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(countdownInterval);
    }
  }, [currentStatus, successUrl]);

  const handleCopyAddress = async () => {
    if (address) {
      const success = await copyToClipboard(address);
      if (success) {
        toast.success("Address copied!");
      }
    }
  };

  const handlePaymentSuccess = (hash: string) => {
    setTxHash(hash);
    // Trigger immediate status check
    setTimeout(checkPaymentStatus, 2000);
  };

  const isPaid = currentStatus === "paid" || currentStatus === "overpaid";
  const isPartial = currentStatus === "partial";
  const isOverpaid = currentStatus === "overpaid";
  const isCancelled = currentStatus === "cancelled";
  const canPay = !isPaid && !isCancelled && !isExpired && address;

  // Calculate USD equivalent
  const usdAmount = adaPrice > 0 ? parseFloat(invoice.amount) * adaPrice : 0;

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-16 px-4">
      {/* Background effects */}
      <div className="orb orb-accent w-[400px] h-[400px] -top-40 right-0 opacity-20" />
      <div className="orb orb-cyan w-[300px] h-[300px] bottom-0 -left-20 opacity-20" />
      
      <div className="w-full max-w-md relative z-10">
        {/* Merchant Header */}
        <div className="text-center mb-8 animate-fadeIn">
          <div className="w-20 h-20 rounded-2xl bg-gradient-accent flex items-center justify-center mx-auto mb-4 shadow-glow">
            <span className="text-3xl font-bold text-white">
              {merchantName[0].toUpperCase()}
            </span>
          </div>
          <h1 className="text-xl font-semibold text-text-primary">{merchantName}</h1>
          <p className="text-text-muted">Invoice #{invoice.invoiceNumber}</p>
        </div>

        {/* Payment Card */}
        <Card variant="glass" padding="lg" className="animate-fadeIn delay-100">
          {/* Status Banner */}
          {(isPaid || isPartial || isCancelled || isExpired) && (
            <div
              className={`-mx-8 -mt-8 mb-6 px-8 py-5 ${
                isPaid
                  ? "bg-success-muted border-b border-success/20"
                  : isPartial
                  ? "bg-warning-muted border-b border-warning/20"
                  : "bg-error-muted border-b border-error/20"
              }`}
            >
              <div className="flex flex-col items-center justify-center gap-3">
                {isPaid ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-success/20 flex items-center justify-center">
                        <svg className="w-6 h-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <span className="text-lg font-semibold text-success">
                        {isOverpaid ? "Overpayment Received" : "Payment Received"}
                      </span>
                    </div>
                    {amountReceived !== null && (
                      <p className="text-sm text-success/80">
                        Received: {formatAda(amountReceived)} ADA
                        {isOverpaid && (
                          <span className="ml-2">
                            (Extra: {formatAda(amountReceived - parseFloat(invoice.amount))} ADA)
                          </span>
                        )}
                      </p>
                    )}
                    {/* Redirect countdown */}
                    {successUrl && redirectCountdown !== null && (
                      <div className="mt-3 pt-3 border-t border-success/20">
                        <p className="text-sm text-success/80 mb-2">
                          Redirecting to store in {redirectCountdown}s...
                        </p>
                        <button
                          onClick={() => window.location.href = successUrl}
                          className="px-4 py-2 bg-success text-white text-sm font-medium rounded-lg hover:bg-success/90 transition-colors"
                        >
                          Return to Store Now
                        </button>
                      </div>
                    )}
                  </>
                ) : isPartial ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-warning/20 flex items-center justify-center">
                        <svg className="w-6 h-6 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                      </div>
                      <span className="text-lg font-semibold text-warning">Partial Payment Received</span>
                    </div>
                    {amountReceived !== null && (
                      <p className="text-sm text-warning/80">
                        Received: {formatAda(amountReceived)} ADA of {formatAda(parseFloat(invoice.amount))} ADA
                        <span className="ml-2">
                          (Remaining: {formatAda(parseFloat(invoice.amount) - amountReceived)} ADA)
                        </span>
                      </p>
                    )}
                  </>
                ) : isExpired ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-error/20 flex items-center justify-center">
                        <svg className="w-6 h-6 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <span className="text-lg font-semibold text-error">Invoice Expired</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-error/20 flex items-center justify-center">
                        <svg className="w-6 h-6 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </div>
                      <span className="text-lg font-semibold text-error">Invoice Cancelled</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Amount - Dual Currency Display */}
          <div className="text-center mb-8">
            <p className="text-xs uppercase tracking-wide text-text-muted mb-2">Amount Due</p>
            <p className="text-5xl font-bold text-text-primary">
              {formatAda(parseFloat(invoice.amount))}
              <span className="text-2xl ml-2 font-medium text-text-muted">ADA</span>
            </p>
            {adaPrice > 0 && (
              <p className="text-lg text-text-secondary mt-2">
                ≈ {formatUsd(usdAmount)}
              </p>
            )}
          </div>

          {/* Item Details */}
          <div className="p-4 rounded-xl bg-bg-tertiary border border-border mb-6">
            <p className="text-xs uppercase tracking-wide text-text-muted mb-1">For</p>
            <p className="font-medium text-text-primary">{invoice.itemName}</p>
            {invoice.memo && (
              <p className="text-sm text-text-muted mt-1">{invoice.memo}</p>
            )}
          </div>

          {/* Transaction Success */}
          {txHash && (
            <div className="p-4 rounded-xl bg-success-muted border border-success/20 mb-6">
              <p className="text-sm font-medium text-success mb-2 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Transaction Submitted
              </p>
              <a
                href={`${EXPLORER_URL}/transaction/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-success hover:text-success/80 font-mono break-all transition-colors"
              >
                {txHash}
              </a>
            </div>
          )}

          {/* Loading Address */}
          {isLoadingAddress && !isPaid && !isCancelled && !isExpired && (
            <div className="text-center py-8">
              <div className="w-12 h-12 border-4 border-accent/30 border-t-accent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-text-muted">Generating payment address...</p>
            </div>
          )}

          {/* QR Code & Address - Show for pending or partial payments */}
          {(canPay || isPartial) && address && !isLoadingAddress && (
            <>

              <div className="flex justify-center mb-6">
                <div className="p-5 bg-white rounded-2xl shadow-lg">
                  <QRCodeSVG value={address} size={180} level="M" includeMargin />
                </div>
              </div>

              <div className="mb-6">
                <p className="text-sm text-text-muted mb-3 text-center">
                  {isPartial ? (
                    <>
                      Send remaining <span className="font-semibold text-warning">{formatAda(parseFloat(invoice.amount) - (amountReceived || 0))} ADA</span>
                    </>
                  ) : (
                    <>
                      Send exactly <span className="font-semibold text-accent">{formatAda(parseFloat(invoice.amount))} ADA</span>
                      {adaPrice > 0 && (
                        <span className="text-text-secondary"> ({formatUsd(usdAmount)})</span>
                      )}
                    </>
                  )} to:
                </p>
                <div
                  onClick={handleCopyAddress}
                  className="p-4 rounded-xl bg-bg-tertiary border border-border font-mono text-xs break-all cursor-pointer hover:border-accent hover:bg-accent-muted/30 transition-all duration-200 text-text-secondary"
                >
                  {address}
                </div>
                <button
                  onClick={handleCopyAddress}
                  className="w-full mt-3 text-sm text-accent hover:text-accent-hover transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Click to copy address
                </button>
              </div>

              {/* Waiting for payment indicator */}
              {!isPartial && (
                <div className="flex items-center justify-center gap-2 text-sm text-text-muted mb-4 animate-pulse">
                  <div className="w-2 h-2 bg-accent rounded-full" />
                  <span>Waiting for payment...</span>
                </div>
              )}

              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center">
                  <span className="px-4 bg-bg-secondary text-sm text-text-muted">or pay with wallet</span>
                </div>
              </div>

              <WalletPayButton
                address={address}
                amount={isPartial ? (parseFloat(invoice.amount) - (amountReceived || 0)).toString() : invoice.amount}
                currency={invoice.currency}
                invoiceNumber={invoice.invoiceNumber}
                itemName={invoice.itemName}
                onPaymentSuccess={handlePaymentSuccess}
              />
            </>
          )}

          {/* Expiry Info */}
          {invoice.expiresAt && !isExpired && canPay && (
            <p className="text-sm text-text-muted text-center mt-6 flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Expires: {new Date(invoice.expiresAt).toLocaleString()}
            </p>
          )}
        </Card>

        {/* Footer */}
        <p className="text-center text-sm text-text-muted mt-8 flex items-center justify-center gap-2">
          <svg className="w-4 h-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Powered by PayFlow
        </p>
      </div>
    </div>
  );
}
