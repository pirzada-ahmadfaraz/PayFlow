"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card, Input } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EXPLORER_URL } from "@/lib/constants";
import type { Database } from "@/lib/supabase/types";

type Invoice = Database["public"]["Tables"]["invoices"]["Row"] & {
  invoice_addresses?: { address: string }[];
};

type Withdrawal = Database["public"]["Tables"]["withdrawals"]["Row"];

type BalanceInfo = {
  balance: number;
  error?: string;
  hasAddress?: boolean;
};

// Function to generate address for an invoice
async function generateAddressForInvoice(invoiceId: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/pay/${invoiceId}/generate-address`, {
      method: 'POST',
    });
    const data = await response.json();
    if (response.ok && data.address) {
      return data.address;
    }
    console.error('Failed to generate address:', data.error);
    return null;
  } catch (err) {
    console.error('Error generating address:', err);
    return null;
  }
}

export default function WithdrawalsPage() {
  const searchParams = useSearchParams();
  const { supabase, user, isLoading: isAuthLoading } = useSupabase();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);
  const [destinationAddress, setDestinationAddress] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [balances, setBalances] = useState<Record<string, BalanceInfo>>({});
  const [isGeneratingAddresses, setIsGeneratingAddresses] = useState(false);

  // Pre-select invoice from URL param
  const preselectedInvoice = searchParams.get("invoice");

  // Generate addresses for all invoices that don't have one
  const generateMissingAddresses = async () => {
    const invoicesWithoutAddress = invoices.filter(
      (inv) => !inv.invoice_addresses || inv.invoice_addresses.length === 0 || !inv.invoice_addresses[0]?.address
    );
    
    if (invoicesWithoutAddress.length === 0) {
      toast.info("All invoices already have addresses");
      return;
    }

    setIsGeneratingAddresses(true);
    let generated = 0;
    
    for (const invoice of invoicesWithoutAddress) {
      const address = await generateAddressForInvoice(invoice.id);
      if (address) {
        generated++;
      }
    }

    setIsGeneratingAddresses(false);
    
    if (generated > 0) {
      toast.success(`Generated ${generated} address(es). Refreshing...`);
      loadData(); // Reload to get updated data
    } else {
      toast.error("Failed to generate addresses");
    }
  };

  useEffect(() => {
    // Only load data when user is available (authenticated)
    if (user) {
      loadData();
    }
  }, [user]);

  // Poll for withdrawal status updates every 30 seconds
  useEffect(() => {
    if (!user) return;

    const pollWithdrawalStatus = async () => {
      // Check if there are any pending withdrawals
      const hasPending = withdrawals.some((w) => w.status === "pending" && w.tx_hash);
      if (!hasPending) return;

      try {
        // Trigger the withdrawal check endpoint
        await fetch("/api/cron/check-withdrawals", { method: "POST" });

        // Reload withdrawal history to get updated statuses
        const { data: updatedWithdrawals, error } = await supabase
          .from("withdrawals")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (!error && updatedWithdrawals) {
          setWithdrawals(updatedWithdrawals);
        }
      } catch (err) {
        console.error("[Withdrawals] Error polling withdrawal status:", err);
      }
    };

    // Initial check
    pollWithdrawalStatus();

    // Poll every 30 seconds
    const interval = setInterval(pollWithdrawalStatus, 30000);

    return () => clearInterval(interval);
  }, [user, withdrawals.length, supabase]);

  useEffect(() => {
    if (preselectedInvoice && invoices.length > 0) {
      setSelectedInvoices([preselectedInvoice]);
    }
  }, [preselectedInvoice, invoices]);

  useEffect(() => {
    // Load user's default wallet address
    if (user) {
      supabase
        .from("profiles")
        .select("default_wallet_address")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          const profileData = data as any;
          if (profileData?.default_wallet_address) {
            setDestinationAddress(profileData.default_wallet_address);
          }
        });
    }
  }, [user]);

  const loadData = async () => {
    if (!user) {
      console.log("[Withdrawals] No user, skipping data load");
      return;
    }
    
    setIsLoading(true);
    console.log("[Withdrawals] Loading data for user:", user.id);
    
    try {
      // PRIMARY METHOD: Fetch invoices WITHOUT JOIN (more reliable with RLS)
      const { data: paidInvoices, error: invoicesError } = await supabase
        .from("invoices")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["paid", "overpaid"])
        .order("created_at", { ascending: false });

      if (invoicesError) {
        console.error("[Withdrawals] Error loading invoices:", invoicesError);
        toast.error("Failed to load invoices: " + invoicesError.message);
        setIsLoading(false);
        return;
      }

      console.log("[Withdrawals] Found invoices:", paidInvoices?.length || 0);
      
      // PRIMARY METHOD: Fetch ALL addresses separately for these invoices
      let addressesMap = new Map<string, string>();
      
      if (paidInvoices && paidInvoices.length > 0) {
        const invoiceIds = paidInvoices.map((inv: any) => inv.id);
        
        console.log("[Withdrawals] Fetching addresses for", invoiceIds.length, "invoices");
        
        const { data: addresses, error: addressError } = await supabase
          .from("invoice_addresses")
          .select("invoice_id, address")
          .in("invoice_id", invoiceIds);
        
        if (addressError) {
          console.error("[Withdrawals] Error fetching addresses:", addressError);
          toast.error("Failed to load addresses: " + addressError.message);
        } else {
          console.log("[Withdrawals] Fetched addresses:", addresses?.length || 0);
          
          // Create map for quick lookup
          if (addresses && addresses.length > 0) {
            addresses.forEach((addr: any) => {
              addressesMap.set(addr.invoice_id, addr.address);
            });
          }
        }
      }
      
      // Merge addresses into invoices
      const invoicesWithAddresses = (paidInvoices || []).map((inv: any) => {
        const address = addressesMap.get(inv.id);
        return {
          ...inv,
          invoice_addresses: address ? [{ address }] : []
        };
      });
      
      // Debug: Log final state of addresses
      invoicesWithAddresses.forEach((inv: any) => {
        const hasAddr = inv.invoice_addresses && inv.invoice_addresses.length > 0;
        const addr = hasAddr ? inv.invoice_addresses[0].address : null;
        console.log(`[Withdrawals] Invoice #${inv.invoice_number}: ${addr ? addr.slice(0, 20) + '...' : 'NO ADDRESS'}`);
      });
      
      setInvoices(invoicesWithAddresses);

      // Load withdrawal history
      const { data: withdrawalHistory, error: withdrawalsError } = await supabase
        .from("withdrawals")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (withdrawalsError) {
        console.error("[Withdrawals] Error loading withdrawals:", withdrawalsError);
      }

      console.log("[Withdrawals] Found withdrawal history:", withdrawalHistory?.length || 0);
      setWithdrawals(withdrawalHistory || []);

      // Check balances for each invoice
      if (invoicesWithAddresses && invoicesWithAddresses.length > 0) {
        // Use invoicesWithAddresses so we actually have the address data when checking balances
        const invoicesList = invoicesWithAddresses as any[];
        const balancePromises = invoicesList.map(async (inv: any) => {
          try {
            // Check if invoice has an address first
            const hasAddress = inv.invoice_addresses && inv.invoice_addresses.length > 0;
            if (!hasAddress) {
              console.log(`Invoice ${inv.id} has no payment address`);
              return { id: inv.id, balance: 0, error: "No payment address", hasAddress: false };
            }

            const response = await fetch(`/api/invoices/${inv.id}/withdraw`);
            const data = await response.json();
            
            if (!response.ok) {
              console.error(`Error fetching balance for invoice ${inv.id}:`, data.error);
              return { id: inv.id, balance: 0, error: data.error || data.details, hasAddress: true };
            }
            
            return { id: inv.id, balance: data.balance || 0, hasAddress: true };
          } catch (err) {
            console.error(`Error checking balance for invoice ${inv.id}:`, err);
            return { id: inv.id, balance: 0, error: "Failed to check balance", hasAddress: true };
          }
        });

        const balanceResults = await Promise.all(balancePromises);
        const balanceMap: Record<string, BalanceInfo> = {};
        balanceResults.forEach((r) => {
          balanceMap[r.id] = { balance: r.balance, error: r.error, hasAddress: r.hasAddress };
        });
        setBalances(balanceMap);
        // Drop any selected invoices that are no longer withdrawable
        setSelectedInvoices((prev) =>
          prev.filter((id) => (balanceMap[id]?.balance || 0) > 0.5)
        );
      }
    } catch (err) {
      console.error("Error in loadData:", err);
      toast.error("Failed to load data");
    } finally {
      setIsLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (selectedInvoices.length === 0) {
      toast.error("Please select at least one invoice");
      return;
    }

    if (!destinationAddress) {
      toast.error("Please enter a destination address");
      return;
    }

    setIsWithdrawing(true);
    try {
      // Withdraw from each selected invoice
      for (const invoiceId of selectedInvoices) {
        const response = await fetch(`/api/invoices/${invoiceId}/withdraw`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ destinationAddress }),
        });

        const data = await response.json();

        if (response.ok) {
          toast.success(
            `Withdrawal submitted! TX: ${data.txHash.slice(0, 16)}...`
          );
        } else {
          toast.error(`Failed to withdraw: ${data.error}`);
        }
      }

      // Reload data
      loadData();
      setSelectedInvoices([]);
    } catch (err) {
      toast.error("Withdrawal failed");
    } finally {
      setIsWithdrawing(false);
    }
  };

  const toggleInvoice = (id: string) => {
    setSelectedInvoices((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const totalSelected = selectedInvoices.reduce(
    (sum, id) => sum + (balances[id]?.balance || 0),
    0
  );

  const withdrawableInvoices = invoices.filter(
    (inv) => (balances[inv.id]?.balance || 0) > 0.5
  );

  // Show loading while auth is being resolved
  if (isAuthLoading) {
    return (
      <div className="space-y-8">
        <div className="animate-fadeIn">
          <h1 className="text-display-sm font-bold text-text-primary">Withdrawals</h1>
          <p className="text-text-secondary mt-1">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="animate-fadeIn">
        <h1 className="text-display-sm font-bold text-text-primary">Withdrawals</h1>
        <p className="text-text-secondary mt-1">
          Withdraw funds from paid invoices to your wallet
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Invoice Selection */}
        <div className="lg:col-span-2 animate-fadeIn delay-100">
          <Card>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-muted flex items-center justify-center">
                  <svg className="w-5 h-5 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">Select Invoices</h2>
                  <p className="text-sm text-text-muted">Choose paid invoices to withdraw</p>
                </div>
              </div>
              <button
                onClick={loadData}
                disabled={isLoading}
                className="p-2 rounded-lg hover:bg-bg-tertiary transition-colors text-text-muted hover:text-text-primary disabled:opacity-50"
                title="Refresh balances"
              >
                <svg className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
              </button>
            </div>

            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-bg-tertiary rounded-xl animate-shimmer" />
                ))}
              </div>
            ) : withdrawableInvoices.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-bg-tertiary flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
                  </svg>
                </div>
                <p className="text-text-secondary font-medium">No withdrawable invoices</p>
                <p className="text-sm text-text-muted mt-1">
                  Invoices with on-chain balance will appear here
                </p>
              </div>
            ) : (
              <>
              {/* Info banner if all balances are 0 */}
              {withdrawableInvoices.length === 0 && invoices.length > 0 && (
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 mb-4">
                  <div className="flex items-start gap-3">
                    <svg className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                    </svg>
                    <div className="text-sm">
                      <p className="font-medium text-blue-300 mb-1">Why is the available balance 0?</p>
                      <ul className="text-blue-300/80 space-y-1 list-disc list-inside">
                        <li>The actual balance is checked on the Cardano blockchain</li>
                        <li>If status was manually changed, funds may not exist on-chain</li>
                        <li>Funds may have already been withdrawn</li>
                        <li>Payments might be to a different address</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-3">
                {withdrawableInvoices.map((invoice) => {
                  const balanceInfo = balances[invoice.id] || { balance: 0 };
                  const balance = balanceInfo.balance;
                  const isSelected = selectedInvoices.includes(invoice.id);
                  const hasBalance = balance > 0.5;
                  const invoiceAmount = parseFloat(invoice.amount);
                  const hasAddress = invoice.invoice_addresses && invoice.invoice_addresses.length > 0;

                  return (
                    <div
                      key={invoice.id}
                      onClick={() => hasBalance && toggleInvoice(invoice.id)}
                      className={`p-4 rounded-xl border-2 transition-all duration-200 ${
                        isSelected
                          ? "border-accent bg-accent-muted"
                          : hasBalance
                          ? "border-border hover:border-border-hover cursor-pointer"
                          : "border-border bg-bg-tertiary/50 opacity-60 cursor-not-allowed"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                              isSelected
                                ? "border-accent bg-accent"
                                : hasBalance
                                ? "border-text-muted"
                                : "border-text-muted/50"
                            }`}
                          >
                            {isSelected && (
                              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-text-primary">
                              Invoice #{invoice.invoice_number}
                            </p>
                            <p className="text-sm text-text-muted">{invoice.item_name}</p>
                            <p className="text-xs text-text-secondary mt-1">
                              Invoice amount: {invoiceAmount.toFixed(2)} ADA
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold ${hasBalance ? 'text-success' : 'text-text-muted'}`}>
                            {balance.toFixed(2)} ADA
                          </p>
                          <p className="text-xs text-text-muted uppercase tracking-wide">
                            {hasBalance ? 'Available' : 'On-chain balance'}
                          </p>
                          {!hasBalance && (
                            <p className="text-xs text-warning mt-1">
                              {!hasAddress 
                                ? "No address" 
                                : balanceInfo.error 
                                ? balanceInfo.error 
                                : balance === 0 
                                ? "No UTXOs found" 
                                : "Below min (0.5 ADA)"}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              </>
            )}
          </Card>
        </div>

        {/* Withdrawal Form */}
        <div className="animate-fadeIn delay-200">
          <Card className="sticky top-32" variant="elevated">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-success-muted flex items-center justify-center">
                <svg className="w-5 h-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Withdraw</h2>
                <p className="text-sm text-text-muted">Send to your wallet</p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-bg-tertiary border border-border">
                <p className="text-xs uppercase tracking-wide text-text-muted mb-1">Total to Withdraw</p>
                <p className="text-3xl font-bold text-text-primary">
                  {totalSelected.toFixed(2)} <span className="text-lg font-medium text-text-muted">ADA</span>
                </p>
                <p className="text-sm text-text-muted mt-2">
                  {selectedInvoices.length} invoice{selectedInvoices.length !== 1 ? 's' : ''} selected
                </p>
              </div>

              <Input
                label="Destination Address"
                placeholder="addr1... or addr_test1..."
                value={destinationAddress}
                onChange={(e) => setDestinationAddress(e.target.value)}
                hint="Your Cardano wallet address"
              />

              <div className="p-3 rounded-xl bg-warning-muted border border-warning/20">
                <p className="text-sm text-warning">
                  <strong>Note:</strong> A network fee of ~0.3 ADA will be deducted from each withdrawal.
                </p>
              </div>

              <Button
                fullWidth
                size="lg"
                onClick={handleWithdraw}
                loading={isWithdrawing}
                disabled={selectedInvoices.length === 0 || !destinationAddress || isWithdrawing}
              >
                Withdraw {totalSelected.toFixed(2)} ADA
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Withdrawal History */}
      <Card className="animate-fadeIn delay-300">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-bg-tertiary flex items-center justify-center">
            <svg className="w-5 h-5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Withdrawal History</h2>
            <p className="text-sm text-text-muted">Your past withdrawals</p>
          </div>
        </div>

        {withdrawals.length === 0 ? (
          <p className="text-text-muted text-center py-12">No withdrawals yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-xs font-medium text-text-muted uppercase tracking-wide">Date</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-text-muted uppercase tracking-wide">Amount</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-text-muted uppercase tracking-wide">Destination</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-text-muted uppercase tracking-wide">Status</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-text-muted uppercase tracking-wide">Transaction</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((withdrawal) => {
                  const txHashClean = withdrawal.tx_hash
                    ? withdrawal.tx_hash.replace(/"/g, "").trim()
                    : "";
                  const hasTx = Boolean(txHashClean);
                  const displayStatus = hasTx ? "completed" : withdrawal.status;

                  return (
                    <tr key={withdrawal.id} className="border-b border-border hover:bg-bg-tertiary/50 transition-colors">
                      <td className="py-4 px-4 text-sm text-text-secondary">
                        {new Date(withdrawal.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </td>
                      <td className="py-4 px-4 text-sm font-medium text-text-primary">
                        {withdrawal.amount} {withdrawal.currency}
                      </td>
                      <td className="py-4 px-4 text-sm font-mono text-text-muted">
                        {withdrawal.destination_address.slice(0, 16)}...
                      </td>
                      <td className="py-4 px-4">
                        <StatusBadge status={displayStatus as any} size="sm" />
                      </td>
                      <td className="py-4 px-4">
                        {hasTx ? (
                          <a
                            href={`${EXPLORER_URL}/transaction/${txHashClean}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-accent hover:text-accent-hover font-mono transition-colors"
                          >
                            {txHashClean.slice(0, 12)}...
                          </a>
                        ) : (
                          <span className="text-text-muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
