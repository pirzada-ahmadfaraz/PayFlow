"use client";

import { useState } from "react";
import { useWallet } from "@meshsdk/react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import WalletButton from "@/components/WalletButton";
import { EXPLORER_URL } from "@/lib/constants";
import { formatAda } from "@/lib/price";

interface WalletPayButtonProps {
  address: string;
  amount: string;
  currency: string;
  invoiceNumber: number;
  itemName: string;
  onPaymentSuccess: (txHash: string) => void;
}

export default function WalletPayButton({
  address,
  amount,
  currency,
  invoiceNumber,
  itemName,
  onPaymentSuccess,
}: WalletPayButtonProps) {
  const { connected, wallet } = useWallet();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePayWithWallet = async () => {
    if (!connected || !wallet || !address) {
      toast.error("Please connect your wallet first");
      return;
    }

    setIsSubmitting(true);
    try {
      const { Transaction } = await import("@meshsdk/core");
      const tx = new Transaction({ initiator: wallet });

      const amountNum = parseFloat(amount);

      if (currency === "ADA") {
        // Convert to lovelace
        const lovelace = Math.floor(amountNum * 1_000_000).toString();
        tx.sendLovelace(address, lovelace);
      } else {
        // Handle native tokens
        toast.error("Token payments not yet supported via wallet");
        setIsSubmitting(false);
        return;
      }

      // Add metadata
      tx.setMetadata(674, {
        msg: [
          `PayFlow Payment`,
          `Invoice: #${invoiceNumber}`,
          `Item: ${itemName}`,
        ],
      });

      const unsignedTx = await tx.build();
      const signedTx = await wallet.signTx(unsignedTx);
      const hash = await wallet.submitTx(signedTx);

      onPaymentSuccess(hash);
      toast.success("Payment submitted successfully!");
    } catch (err: any) {
      console.error("Payment error:", err);
      if (err.message?.includes("cancelled") || err.message?.includes("declined")) {
        toast.error("Transaction cancelled");
      } else if (err.message?.includes("insufficient")) {
        toast.error("Insufficient funds");
      } else {
        toast.error("Payment failed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!connected) {
    return <WalletButton label="Connect Wallet to Pay" />;
  }

  return (
    <Button
      fullWidth
      size="lg"
      onClick={handlePayWithWallet}
      loading={isSubmitting}
    >
      Pay {formatAda(parseFloat(amount))} ADA
    </Button>
  );
}







