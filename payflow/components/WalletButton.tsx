"use client";

import { CardanoWallet, useWallet } from "@meshsdk/react";

interface WalletButtonProps {
  label?: string;
  onConnected?: (address: string) => void;
}

export default function WalletButton({ label, onConnected }: WalletButtonProps) {
  const { connected, wallet } = useWallet();

  // When connected, get the address and call callback
  if (connected && wallet && onConnected) {
    wallet.getUsedAddresses().then((addresses) => {
      if (addresses.length > 0) {
        onConnected(addresses[0]);
      }
    });
  }

  return (
    <div className="wallet-button-wrapper">
      <CardanoWallet 
        label={label || "Connect Wallet"}
      />
      <style jsx global>{`
        .wallet-button-wrapper {
          display: flex;
          justify-content: center;
        }
        .wallet-button-wrapper button {
          background: linear-gradient(135deg, #ff6b4a 0%, #ff8a65 100%) !important;
          border: none !important;
          border-radius: 12px !important;
          padding: 14px 28px !important;
          font-weight: 500 !important;
          font-size: 15px !important;
          font-family: 'Outfit', system-ui, sans-serif !important;
          transition: all 0.3s ease !important;
          box-shadow: 0 0 30px rgba(255, 107, 74, 0.2) !important;
        }
        .wallet-button-wrapper button:hover {
          background: #ff8266 !important;
          box-shadow: 0 0 40px rgba(255, 107, 74, 0.3) !important;
          transform: translateY(-2px);
        }
        .wallet-button-wrapper button:active {
          transform: translateY(0);
        }
        /* Style the wallet dropdown */
        .wallet-button-wrapper [class*="menu"] {
          background: #12121a !important;
          border: 1px solid rgba(255, 255, 255, 0.08) !important;
          border-radius: 12px !important;
          overflow: hidden !important;
          box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5) !important;
        }
        .wallet-button-wrapper [class*="menu"] button {
          background: transparent !important;
          border-radius: 0 !important;
          padding: 12px 16px !important;
          box-shadow: none !important;
        }
        .wallet-button-wrapper [class*="menu"] button:hover {
          background: rgba(255, 255, 255, 0.05) !important;
          transform: none !important;
        }
      `}</style>
    </div>
  );
}

// Hook to get connected wallet address
export function useWalletAddress() {
  const { connected, wallet } = useWallet();
  
  const getAddress = async (): Promise<string | null> => {
    if (!connected || !wallet) return null;
    try {
      const addresses = await wallet.getUsedAddresses();
      return addresses.length > 0 ? addresses[0] : null;
    } catch {
      return null;
    }
  };

  return { connected, wallet, getAddress };
}
