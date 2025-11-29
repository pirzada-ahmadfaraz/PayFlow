"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card, Input, Select } from "@/components/ui";
import { EXPIRY_OPTIONS } from "@/lib/constants";
import { getAdaPrice, convertUsdToAda, formatUsd, formatAda } from "@/lib/price";
import { copyToClipboard } from "@/lib/utils";
import type { Database } from "@/lib/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

type CurrencyMode = "ADA" | "USD";

interface CreatedInvoice {
  id: string;
  invoiceNumber: number;
  amount: string;
  amountAda: string;
  amountUsd: string;
  paymentUrl: string;
  recipientEmail?: string;
  emailSent?: boolean;
}

export default function CreateInvoicePage() {
  const router = useRouter();
  const { supabase, user } = useSupabase();
  const [isLoading, setIsLoading] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [adaPrice, setAdaPrice] = useState<number>(0);
  const [isPriceLoading, setIsPriceLoading] = useState(true);
  const [createdInvoice, setCreatedInvoice] = useState<CreatedInvoice | null>(null);

  const [formData, setFormData] = useState({
    itemName: "",
    amount: "",
    currencyMode: "ADA" as CurrencyMode,
    memo: "",
    expiryOption: "86400000", // 24 hours default
    recipientEmail: "",
  });

  // Fetch ADA price on mount
  useEffect(() => {
    const fetchPrice = async () => {
      setIsPriceLoading(true);
      try {
        const price = await getAdaPrice();
        setAdaPrice(price);
      } catch (error) {
        console.error("Failed to fetch ADA price:", error);
      } finally {
        setIsPriceLoading(false);
      }
    };
    fetchPrice();
    
    // Refresh price every minute
    const interval = setInterval(fetchPrice, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (data) {
      setProfile(data);
    }
  };

  // Calculate converted amounts
  const getConvertedAmounts = useCallback(() => {
    const inputAmount = parseFloat(formData.amount) || 0;
    
    if (formData.currencyMode === "USD") {
      const adaAmount = adaPrice > 0 ? convertUsdToAda(inputAmount, adaPrice) : 0;
      return {
        adaAmount: adaAmount,
        usdAmount: inputAmount,
      };
    } else {
      const usdAmount = inputAmount * adaPrice;
      return {
        adaAmount: inputAmount,
        usdAmount: usdAmount,
      };
    }
  }, [formData.amount, formData.currencyMode, adaPrice]);

  const { adaAmount, usdAmount } = getConvertedAmounts();

  const isFormValid =
    formData.itemName.trim() && formData.amount && parseFloat(formData.amount) > 0;

  const toggleCurrencyMode = () => {
    const newMode = formData.currencyMode === "ADA" ? "USD" : "ADA";
    
    // Convert the current amount to the new currency
    const currentAmount = parseFloat(formData.amount) || 0;
    let newAmount = "";
    
    if (currentAmount > 0 && adaPrice > 0) {
      if (newMode === "USD") {
        // Converting from ADA to USD
        newAmount = (currentAmount * adaPrice).toFixed(2);
      } else {
        // Converting from USD to ADA
        newAmount = convertUsdToAda(currentAmount, adaPrice).toFixed(6);
      }
    }
    
    setFormData({ 
      ...formData, 
      currencyMode: newMode,
      amount: newAmount || formData.amount,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setIsLoading(true);
    try {
      const expiryMs = parseInt(formData.expiryOption);
      const expiresAt =
        expiryMs > 0 ? new Date(Date.now() + expiryMs).toISOString() : null;

      // Always store amount in ADA
      const finalAdaAmount = formData.currencyMode === "USD" 
        ? adaAmount.toFixed(6)
        : formData.amount;

      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: finalAdaAmount,
          currency: "ADA",
          memo: formData.memo,
          itemName: formData.itemName,
          expiresAt,
          recipientEmail: formData.recipientEmail.trim() || undefined,
          // Store original USD amount if entered in USD
          originalCurrency: formData.currencyMode,
          originalAmount: formData.amount,
          adaPrice: adaPrice,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        const paymentUrl = `${window.location.origin}/pay/${data.invoice.id}`;
        
        setCreatedInvoice({
          id: data.invoice.id,
          invoiceNumber: data.invoice.invoice_number,
          amount: finalAdaAmount,
          amountAda: formatAda(parseFloat(finalAdaAmount)),
          amountUsd: formatUsd(usdAmount),
          paymentUrl,
          recipientEmail: formData.recipientEmail.trim() || undefined,
          emailSent: data.emailSent,
        });
        
        if (data.emailSent) {
          toast.success("Invoice created and email sent!");
        } else if (formData.recipientEmail.trim() && !data.emailSent) {
          toast.success("Invoice created! Email delivery failed.");
        } else {
          toast.success("Invoice created successfully!");
        }
      } else {
        toast.error(data.error || "Failed to create invoice");
      }
    } catch (err) {
      toast.error("Failed to create invoice");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyLink = async () => {
    if (createdInvoice) {
      const success = await copyToClipboard(createdInvoice.paymentUrl);
      if (success) {
        toast.success("Payment link copied!");
      }
    }
  };

  const handleCreateAnother = () => {
    setCreatedInvoice(null);
    setFormData({
      itemName: "",
      amount: "",
      currencyMode: "ADA",
      memo: "",
      expiryOption: "86400000",
      recipientEmail: "",
    });
  };

  const expiryOptions = EXPIRY_OPTIONS.map((opt) => ({
    value: opt.value.toString(),
    label: opt.label,
  }));

  // Success Modal - shown after invoice creation
  if (createdInvoice) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="animate-fadeIn">
          <h1 className="text-display-sm font-bold text-text-primary">Invoice Created!</h1>
          <p className="text-text-secondary mt-1">
            Share this link with your customer to receive payment
          </p>
        </div>

        <Card variant="elevated" className="animate-fadeIn delay-100">
          {/* Success Header */}
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-success-muted flex items-center justify-center">
              <svg className="w-7 h-7 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-lg font-semibold text-text-primary">
                Invoice #{createdInvoice.invoiceNumber}
              </p>
              <p className="text-text-muted">Ready to share</p>
            </div>
          </div>

          {/* Email Sent Status */}
          {createdInvoice.recipientEmail && (
            <div className={`flex items-center gap-3 p-4 rounded-xl mb-6 ${
              createdInvoice.emailSent 
                ? "bg-success-muted border border-success/20" 
                : "bg-warning-muted border border-warning/20"
            }`}>
              {createdInvoice.emailSent ? (
                <>
                  <div className="w-10 h-10 rounded-lg bg-success/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-success">Invoice emailed successfully</p>
                    <p className="text-xs text-text-secondary">{createdInvoice.recipientEmail}</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-10 h-10 rounded-lg bg-warning/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-warning">Email delivery failed</p>
                    <p className="text-xs text-text-secondary">Share the link manually with {createdInvoice.recipientEmail}</p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Amount Display */}
          <div className="text-center mb-8 p-6 rounded-2xl bg-bg-tertiary border border-border">
            <p className="text-xs uppercase tracking-wide text-text-muted mb-2">Amount</p>
            <p className="text-4xl font-bold text-text-primary">
              {createdInvoice.amountAda} <span className="text-xl text-text-muted">ADA</span>
            </p>
            <p className="text-lg text-text-secondary mt-1">
              ≈ {createdInvoice.amountUsd}
            </p>
          </div>

          {/* QR Code */}
          <div className="flex justify-center mb-8">
            <div className="p-5 bg-white rounded-2xl shadow-lg">
              <QRCodeSVG value={createdInvoice.paymentUrl} size={180} level="M" includeMargin />
            </div>
          </div>

          {/* Payment Link */}
          <div className="mb-6">
            <p className="text-sm font-medium text-text-secondary mb-2">Payment Link</p>
            <div 
              onClick={handleCopyLink}
              className="p-4 rounded-xl bg-bg-tertiary border border-border font-mono text-sm break-all cursor-pointer hover:border-accent hover:bg-accent-muted/30 transition-all duration-200 text-accent"
            >
              {createdInvoice.paymentUrl}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <Button variant="secondary" fullWidth onClick={handleCopyLink}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy Link
            </Button>
            <Button fullWidth onClick={() => router.push(`/dashboard/invoices/${createdInvoice.id}`)}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              View Invoice
            </Button>
          </div>

          <div className="mt-4 pt-4 border-t border-border">
            <Button variant="ghost" fullWidth onClick={handleCreateAnother}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Another Invoice
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="animate-fadeIn">
        <h1 className="text-display-sm font-bold text-text-primary">Create Invoice</h1>
        <p className="text-text-secondary mt-1">
          Generate a new payment link with a unique address
        </p>
      </div>

      <Card variant="elevated" className="animate-fadeIn delay-100">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Business Info */}
          {profile?.business_name && (
            <div className="p-4 rounded-xl bg-accent-muted border border-accent/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center">
                  <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-text-muted">Creating invoice as</p>
                  <p className="font-medium text-text-primary">{profile.business_name}</p>
                </div>
              </div>
            </div>
          )}

          {/* Item Name */}
          <Input
            label="Item / Service Name"
            placeholder="e.g., Coffee & Cake, Consulting Fee"
            value={formData.itemName}
            onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
            required
          />

          {/* Recipient Email */}
          <Input
            label="Recipient Email (optional)"
            type="email"
            placeholder="customer@example.com"
            value={formData.recipientEmail}
            onChange={(e) => setFormData({ ...formData, recipientEmail: e.target.value })}
            hint="Invoice will be emailed to this address with a payment link"
          />

          {/* Amount with Currency Toggle */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-text-secondary">
              Amount
            </label>
            <div className="relative">
              <input
                type="number"
                placeholder="0.00"
                min="0"
                step={formData.currencyMode === "USD" ? "0.01" : "0.000001"}
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                className="w-full px-4 py-3 pr-24 rounded-xl bg-bg-tertiary border border-border text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all duration-200"
              />
              <button
                type="button"
                onClick={toggleCurrencyMode}
                disabled={isPriceLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-accent-muted hover:bg-accent/20 text-accent font-medium text-sm transition-all duration-200 flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                {formData.currencyMode}
              </button>
            </div>
            
            {/* Conversion Preview */}
            {formData.amount && parseFloat(formData.amount) > 0 && !isPriceLoading && (
              <div className="flex items-center gap-2 text-sm text-text-muted">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
                {formData.currencyMode === "USD" ? (
                  <span>≈ {formatAda(adaAmount)} ADA</span>
                ) : (
                  <span>≈ {formatUsd(usdAmount)}</span>
                )}
                <span className="text-text-muted/60">
                  (1 ADA = {formatUsd(adaPrice)})
                </span>
              </div>
            )}
            
            {isPriceLoading && (
              <div className="flex items-center gap-2 text-sm text-text-muted">
                <div className="w-3 h-3 border border-accent border-t-transparent rounded-full animate-spin" />
                Loading current ADA price...
              </div>
            )}
          </div>

          {/* Expiry */}
          <Select
            label="Invoice Expires"
            options={expiryOptions}
            value={formData.expiryOption}
            onChange={(e) => setFormData({ ...formData, expiryOption: e.target.value })}
          />

          {/* Memo */}
          <Input
            label="Order ID / Memo (optional)"
            placeholder="e.g., ORD-001, Invoice #123"
            value={formData.memo}
            onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
            hint="For your reference - will be stored with the invoice"
          />

          {/* Info Box */}
          <div className="p-4 rounded-xl bg-cyan-muted border border-cyan/20">
            <div className="flex gap-3">
              <svg
                className="w-5 h-5 text-cyan flex-shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium text-text-primary">
                  Unique Address Generation
                </p>
                <p className="text-sm text-text-secondary mt-1">
                  A unique Cardano address will be generated for this invoice. All
                  payments to this address will be tracked and can be withdrawn to
                  your wallet later.
                </p>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-4 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.back()}
              fullWidth
            >
              Cancel
            </Button>
            <Button
              type="submit"
              fullWidth
              loading={isLoading}
              disabled={!isFormValid || isLoading}
            >
              Create Invoice
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
