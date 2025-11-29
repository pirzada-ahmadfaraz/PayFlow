"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@meshsdk/react";
import { toast } from "sonner";
import { Button, Card, StatusBadge, LoadingSpinner } from "@/components/ui";
import WalletButton from "@/components/WalletButton";
import { InvoicePayload } from "@/lib/invoice";
import { buildAndSubmitPayment, checkWalletBalance, calculateFeeBreakdown, FeeBreakdown } from "@/lib/transaction";
import { ASSETS, EXPLORER_URL, AssetKey } from "@/lib/constants";
import { truncateAddress, formatAmount, formatRelativeTime } from "@/lib/utils";

interface PaymentCardProps {
  invoice: InvoicePayload;
}

type PaymentStatus = "idle" | "checking" | "ready" | "processing" | "success" | "error";

export default function PaymentCard({ invoice }: PaymentCardProps) {
  const { connected, wallet } = useWallet();
  const [status, setStatus] = useState<PaymentStatus>("idle");
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [balanceInfo, setBalanceInfo] = useState<{ sufficient: boolean; balance: number; required: number } | null>(null);
  const [feeBreakdown, setFeeBreakdown] = useState<FeeBreakdown | null>(null);
  const [expiryTime, setExpiryTime] = useState<string>("");

  // Calculate fee breakdown on mount
  useEffect(() => {
    const breakdown = calculateFeeBreakdown(invoice);
    setFeeBreakdown(breakdown);
  }, [invoice]);

  // Update expiry countdown
  useEffect(() => {
    if (invoice.exp === 0) {
      setExpiryTime("Never");
      return;
    }

    const updateExpiry = () => {
      setExpiryTime(formatRelativeTime(invoice.exp));
    };

    updateExpiry();
    const interval = setInterval(updateExpiry, 1000);
    return () => clearInterval(interval);
  }, [invoice.exp]);

  // Check balance when wallet connects
  useEffect(() => {
    const checkBalance = async () => {
      if (connected && wallet) {
        setStatus("checking");
        try {
          const result = await checkWalletBalance(wallet, invoice);
          setBalanceInfo(result);
          setStatus(result.sufficient ? "ready" : "idle");
          
          if (!result.sufficient && result.error) {
            setError(result.error);
          } else {
            setError("");
          }
        } catch (err) {
          console.error("Balance check error:", err);
          setStatus("idle");
        }
      }
    };
    checkBalance();
  }, [connected, wallet, invoice]);

  // Handle payment
  const handlePay = async () => {
    if (!connected || !wallet) {
      toast.error("Please connect your wallet first");
      return;
    }

    setStatus("processing");
    setError("");

    try {
      const result = await buildAndSubmitPayment(wallet, invoice);
      
      if (result.success && result.txHash) {
        setTxHash(result.txHash);
        setStatus("success");
        toast.success("Payment successful!");
      } else {
        setError(result.error || "Transaction failed");
        setStatus("error");
        toast.error(result.error || "Transaction failed");
      }
    } catch (err) {
      console.error("Payment error:", err);
      setError("An unexpected error occurred");
      setStatus("error");
      toast.error("Payment failed");
    }
  };

  // Get asset info
  const asset = ASSETS[invoice.c as AssetKey];
  const merchantName = invoice.l || truncateAddress(invoice.r, 8, 8);

  // Success view
  if (status === "success" && txHash) {
    return (
      <Card className="animate-fadeIn text-center" variant="elevated">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h2>
        <p className="text-gray-500 mb-6">Your payment has been submitted to the blockchain.</p>
        
        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-500 mb-1">Transaction Hash</p>
          <p className="font-mono text-sm text-gray-700 break-all">{txHash}</p>
        </div>

        <a
          href={`${EXPLORER_URL}/transaction/${txHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-medium bg-primary-500 text-white hover:bg-primary-600 transition-all duration-200"
        >
          View on Cardanoscan
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </Card>
    );
  }

  return (
    <Card className="animate-fadeIn" variant="elevated">
      {/* Invoice Header */}
      <div className="text-center pb-6 border-b border-gray-100">
        <StatusBadge status={invoice.exp && invoice.exp < Date.now() ? "error" : "info"} size="sm">
          {invoice.exp === 0 ? "No Expiry" : `Expires: ${expiryTime}`}
        </StatusBadge>
        
        <p className="text-gray-500 mt-4 mb-2">Payment Request</p>
        <h1 className="text-4xl font-bold text-gray-900">
          {formatAmount(parseFloat(invoice.a), invoice.c as AssetKey)}
        </h1>
        <p className="text-gray-500 mt-2">
          to <span className="font-medium text-gray-700">{merchantName}</span>
        </p>
      </div>

      {/* Invoice Details */}
      <div className="py-6 space-y-4">
        <div className="flex justify-between items-center">
          <span className="text-gray-500">Item</span>
          <span className="font-medium text-gray-900">{invoice.m}</span>
        </div>
        
        {feeBreakdown && (
          <>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Subtotal</span>
              <span className="text-gray-700">
                {formatAmount(feeBreakdown.merchantAmount, invoice.c as AssetKey)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Platform Fee ({feeBreakdown.feePercentage}%)</span>
              <span className="text-gray-700">
                {formatAmount(feeBreakdown.platformFee, invoice.c as AssetKey)}
              </span>
            </div>
            {feeBreakdown.minAdaRequired > 0 && (
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-400">+ Min ADA (protocol)</span>
                <span className="text-gray-500">{feeBreakdown.minAdaRequired.toFixed(2)} ADA</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-4 border-t border-gray-100">
              <span className="font-semibold text-gray-900">Total</span>
              <span className="font-bold text-gray-900 text-lg">
                {formatAmount(feeBreakdown.totalAmount, invoice.c as AssetKey)}
              </span>
            </div>
          </>
        )}

        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-400">Recipient</span>
          <span className="font-mono text-gray-500">{truncateAddress(invoice.r, 8, 8)}</span>
        </div>
      </div>

      {/* Payment Action */}
      <div className="pt-6 border-t border-gray-100">
        {!connected ? (
          <div className="text-center">
            <p className="text-gray-500 mb-4">Connect your wallet to pay</p>
            <WalletButton label="Connect Wallet to Pay" />
          </div>
        ) : status === "checking" ? (
          <div className="flex items-center justify-center gap-3 py-4">
            <LoadingSpinner size="sm" />
            <span className="text-gray-500">Checking wallet balance...</span>
          </div>
        ) : status === "processing" ? (
          <div className="flex items-center justify-center gap-3 py-4">
            <LoadingSpinner size="sm" />
            <span className="text-gray-500">Processing payment...</span>
          </div>
        ) : (
          <div className="space-y-4">
            {balanceInfo && (
              <div className={`p-3 rounded-lg ${balanceInfo.sufficient ? "bg-green-50" : "bg-red-50"}`}>
                <p className={`text-sm ${balanceInfo.sufficient ? "text-green-700" : "text-red-700"}`}>
                  Balance: {formatAmount(balanceInfo.balance, invoice.c as AssetKey)}
                  {!balanceInfo.sufficient && ` (Need ${formatAmount(balanceInfo.required, invoice.c as AssetKey)})`}
                </p>
              </div>
            )}
            
            {error && (
              <div className="p-3 rounded-lg bg-red-50">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}

            <Button
              fullWidth
              size="lg"
              variant="success"
              onClick={handlePay}
              disabled={!balanceInfo?.sufficient}
            >
              Pay {formatAmount(parseFloat(invoice.a), invoice.c as AssetKey)}
            </Button>

            <p className="text-xs text-gray-400 text-center">
              Payment will be sent directly to the merchant's wallet. This action cannot be undone.
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}

