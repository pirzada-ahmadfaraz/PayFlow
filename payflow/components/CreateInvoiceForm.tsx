"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@meshsdk/react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { Button, Card, Input, Select } from "@/components/ui";
import WalletButton from "@/components/WalletButton";
import { 
  createInvoicePayload, 
  generatePaymentUrl, 
  generateOgImageUrl,
} from "@/lib/invoice";
import { ASSETS, EXPIRY_OPTIONS, AssetKey } from "@/lib/constants";
import { copyToClipboard, truncateAddress } from "@/lib/utils";

export default function CreateInvoiceForm() {
  const { connected, wallet } = useWallet();
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string>("");
  const [ogImageUrl, setOgImageUrl] = useState<string>("");

  // Form state
  const [formData, setFormData] = useState({
    itemName: "",
    amount: "",
    currency: "ADA" as AssetKey,
    memo: "",
    merchantLabel: "",
    expiryOption: "86400000", // 24 hours default
  });

  // Get wallet address when connected
  useEffect(() => {
    const fetchAddress = async () => {
      if (connected && wallet) {
        try {
          const addresses = await wallet.getUsedAddresses();
          if (addresses.length > 0) {
            setWalletAddress(addresses[0]);
          }
        } catch (err) {
          console.error("Failed to get wallet address:", err);
        }
      } else {
        setWalletAddress("");
      }
    };
    fetchAddress();
  }, [connected, wallet]);

  // Form validation
  const isFormValid = 
    walletAddress && 
    formData.itemName.trim() && 
    formData.amount && 
    parseFloat(formData.amount) > 0;

  // Handle form submission
  const handleGenerateLink = async () => {
    if (!isFormValid) return;

    setIsLoading(true);
    try {
      const payload = createInvoicePayload({
        recipientAddress: walletAddress,
        amount: formData.amount,
        currency: formData.currency,
        memo: formData.memo || formData.itemName,
        expiryMs: parseInt(formData.expiryOption),
        merchantLabel: formData.merchantLabel,
      });

      const url = await generatePaymentUrl(payload);
      const ogUrl = generateOgImageUrl(payload);
      
      setGeneratedUrl(url);
      setOgImageUrl(ogUrl);
      toast.success("Payment link generated!");
    } catch (err) {
      console.error("Failed to generate link:", err);
      toast.error("Failed to generate payment link");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle copy
  const handleCopy = async () => {
    const success = await copyToClipboard(generatedUrl);
    if (success) {
      toast.success("Link copied to clipboard!");
    } else {
      toast.error("Failed to copy link");
    }
  };

  // Handle reset
  const handleReset = () => {
    setGeneratedUrl("");
    setOgImageUrl("");
    setFormData({
      itemName: "",
      amount: "",
      currency: "ADA",
      memo: "",
      merchantLabel: "",
      expiryOption: "86400000",
    });
  };

  // Currency options
  const currencyOptions = Object.entries(ASSETS).map(([key, asset]) => ({
    value: key,
    label: `${asset.symbol} - ${asset.name}`,
  }));

  // Expiry options
  const expiryOptions = EXPIRY_OPTIONS.map((opt) => ({
    value: opt.value.toString(),
    label: opt.label,
  }));

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      {/* Step 1: Connect Wallet */}
      <Card className="animate-fadeIn" variant="elevated">
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
            connected 
              ? "bg-success-muted text-success" 
              : "bg-accent-muted text-accent"
          }`}>
            {connected ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              "01"
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Connect Your Wallet</h2>
            <p className="text-sm text-text-muted">Link your Cardano wallet to receive payments</p>
          </div>
        </div>
        
        {connected ? (
          <div className="flex items-center justify-between p-4 rounded-xl bg-success-muted border border-success/20">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-success/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <div>
                <p className="text-xs text-success uppercase tracking-wide font-medium">Connected</p>
                <p className="font-mono text-sm text-text-primary">{truncateAddress(walletAddress, 10, 10)}</p>
              </div>
            </div>
            <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
          </div>
        ) : (
          <div className="text-center py-6">
            <WalletButton label="Connect Wallet" />
          </div>
        )}
      </Card>

      {/* Step 2: Invoice Details */}
      <Card 
        className={`animate-fadeIn delay-100 ${!connected ? "opacity-50 pointer-events-none" : ""}`} 
        variant="elevated"
      >
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
            generatedUrl 
              ? "bg-success-muted text-success" 
              : connected 
                ? "bg-accent-muted text-accent"
                : "bg-bg-tertiary text-text-muted"
          }`}>
            {generatedUrl ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              "02"
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Invoice Details</h2>
            <p className="text-sm text-text-muted">Configure your payment request</p>
          </div>
        </div>

        <div className="space-y-5">
          <Input
            label="Item / Service Name"
            placeholder="e.g., Coffee & Cake, Consulting Fee"
            value={formData.itemName}
            onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
            disabled={!connected}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Amount"
              type="number"
              placeholder="0.00"
              min="0"
              step="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              disabled={!connected}
            />
            <Select
              label="Currency"
              options={currencyOptions}
              value={formData.currency}
              onChange={(e) => setFormData({ ...formData, currency: e.target.value as AssetKey })}
              disabled={!connected}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Merchant Name (optional)"
              placeholder="Your Business Name"
              value={formData.merchantLabel}
              onChange={(e) => setFormData({ ...formData, merchantLabel: e.target.value })}
              disabled={!connected}
            />
            <Select
              label="Link Expires"
              options={expiryOptions}
              value={formData.expiryOption}
              onChange={(e) => setFormData({ ...formData, expiryOption: e.target.value })}
              disabled={!connected}
            />
          </div>

          <Input
            label="Order ID / Memo (optional)"
            placeholder="e.g., ORD-001, Invoice #123"
            value={formData.memo}
            onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
            disabled={!connected}
            hint="Appears in transaction metadata for reconciliation"
          />

          <Button
            fullWidth
            size="lg"
            onClick={handleGenerateLink}
            disabled={!isFormValid}
            loading={isLoading}
          >
            Generate Payment Link
          </Button>
        </div>
      </Card>

      {/* Step 3: Generated Link */}
      {generatedUrl && (
        <Card className="animate-fadeInUp" variant="accent">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 rounded-xl bg-success-muted flex items-center justify-center">
              <svg className="w-5 h-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Your Payment Link</h2>
              <p className="text-sm text-text-muted">Share this link to receive payments</p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-6">
            {/* QR Code */}
            <div className="flex-shrink-0 mx-auto md:mx-0">
              <div className="p-4 bg-white rounded-xl">
                <QRCodeSVG 
                  value={generatedUrl} 
                  size={160}
                  level="M"
                  includeMargin
                />
              </div>
            </div>

            {/* Link and Actions */}
            <div className="flex-1 space-y-4">
              <div>
                <p className="text-xs font-medium text-text-secondary uppercase tracking-wide mb-2">Payment URL</p>
                <div 
                  className="p-3 bg-bg-tertiary rounded-xl border border-border break-all cursor-pointer hover:border-border-hover transition-colors"
                  onClick={handleCopy}
                >
                  <p className="text-sm font-mono text-text-secondary">{generatedUrl}</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button onClick={handleCopy} fullWidth>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy Link
                </Button>
                <Button variant="secondary" onClick={handleReset} fullWidth>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Create New
                </Button>
              </div>

              <p className="text-sm text-text-muted">
                Share on WhatsApp, Twitter, or email — the preview will show your invoice details.
              </p>
            </div>
          </div>

          {/* OG Image Preview */}
          {ogImageUrl && (
            <div className="mt-6 pt-6 border-t border-border">
              <p className="text-xs font-medium text-text-secondary uppercase tracking-wide mb-3">Social Preview</p>
              <div className="rounded-xl overflow-hidden border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={ogImageUrl} 
                  alt="Social preview" 
                  className="w-full h-auto"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
