"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getAdaPrice, formatUsd, formatAda } from "@/lib/price";
import type { Database } from "@/lib/supabase/types";

type Invoice = Database["public"]["Tables"]["invoices"]["Row"] & {
  invoice_addresses?: { address: string }[];
  payments?: { id: string; amount: string; status: string }[];
};

export default function InvoicesPage() {
  const { supabase } = useSupabase();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [adaPrice, setAdaPrice] = useState<number>(0);
  const previousInvoicesRef = useRef<Invoice[]>([]);

  const fetchAdaPrice = async () => {
    try {
      const price = await getAdaPrice();
      setAdaPrice(price);
    } catch (error) {
      console.error("Failed to fetch ADA price:", error);
    }
  };

  // Load invoices on filter change and initial mount
  useEffect(() => {
    const loadInvoices = async (silent = false) => {
      if (!silent) {
        setIsLoading(true);
      }
      try {
        const response = await fetch(
          `/api/invoices${filter !== "all" ? `?status=${filter}` : ""}`
        );
        const data = await response.json();

        if (response.ok) {
          const newInvoices: Invoice[] = data.invoices || [];
          
          // Check for status changes and show notifications
          if (previousInvoicesRef.current.length > 0 && silent) {
            newInvoices.forEach((newInvoice) => {
              const oldInvoice = previousInvoicesRef.current.find(
                (inv) => inv.id === newInvoice.id
              );
              if (oldInvoice && oldInvoice.status !== newInvoice.status) {
                // Status changed, show notification
                if (newInvoice.status === "paid") {
                  toast.success(`Invoice #${newInvoice.invoice_number} has been paid!`);
                } else if (newInvoice.status === "overpaid") {
                  toast.success(`Invoice #${newInvoice.invoice_number} received overpayment!`);
                } else if (newInvoice.status === "partial") {
                  toast.info(`Invoice #${newInvoice.invoice_number} received partial payment`);
                }
              }
            });
          }
          
          previousInvoicesRef.current = newInvoices;
          setInvoices(newInvoices);
        } else if (!silent) {
          toast.error("Failed to load invoices");
        }
      } catch (err) {
        if (!silent) {
          toast.error("Failed to load invoices");
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    };

    // Initial load
    loadInvoices();
    fetchAdaPrice();

    // Auto-refresh every 15 seconds to catch payment updates
    const refreshInterval = setInterval(() => {
      loadInvoices(true); // Silent refresh
    }, 15000);

    return () => clearInterval(refreshInterval);
  }, [filter]);

  const filterOptions = [
    { value: "all", label: "All" },
    { value: "pending", label: "Pending" },
    { value: "paid", label: "Paid" },
    { value: "partial", label: "Partial" },
    { value: "overpaid", label: "Overpaid" },
    { value: "expired", label: "Expired" },
    { value: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between animate-fadeIn">
        <div>
          <h1 className="text-display-sm font-bold text-text-primary">Invoices</h1>
          <p className="text-text-secondary mt-1">Manage your payment invoices</p>
        </div>
        <Link href="/dashboard/create">
          <Button>
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Invoice
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide animate-fadeIn delay-100">
        {filterOptions.map((option) => (
          <button
            key={option.value}
            onClick={() => setFilter(option.value)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-200 ${
              filter === option.value
                ? "bg-accent-muted text-accent border border-accent/20"
                : "bg-bg-tertiary text-text-secondary border border-border hover:border-border-hover hover:text-text-primary"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* Invoice List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <div className="flex items-center justify-between">
                <div className="space-y-3">
                  <div className="h-5 w-32 bg-bg-tertiary rounded animate-shimmer" />
                  <div className="h-4 w-48 bg-bg-tertiary rounded animate-shimmer" />
                </div>
                <div className="h-6 w-20 bg-bg-tertiary rounded-full animate-shimmer" />
              </div>
            </Card>
          ))}
        </div>
      ) : invoices.length === 0 ? (
        <Card className="text-center py-16 animate-fadeIn">
          <div className="w-20 h-20 rounded-2xl bg-bg-tertiary flex items-center justify-center mx-auto mb-6">
            <svg
              className="w-10 h-10 text-text-muted"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
              />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-text-primary mb-2">No invoices yet</h3>
          <p className="text-text-muted mb-8 max-w-sm mx-auto">
            Create your first invoice to start accepting payments on Cardano
          </p>
          <Link href="/dashboard/create">
            <Button size="lg">Create Your First Invoice</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-4 animate-fadeIn delay-100">
          {invoices.map((invoice, index) => {
            const usdAmount = adaPrice > 0 ? parseFloat(invoice.amount) * adaPrice : 0;
            
            return (
              <Link key={invoice.id} href={`/dashboard/invoices/${invoice.id}`}>
                <Card 
                  hover 
                  className="group"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-text-primary group-hover:text-accent transition-colors">
                          Invoice #{invoice.invoice_number}
                        </h3>
                        <StatusBadge status={invoice.status} size="sm" />
                      </div>
                      <p className="text-text-secondary">{invoice.item_name}</p>
                      <div className="flex items-center gap-4 mt-3 text-sm text-text-muted">
                        <span className="flex items-center gap-1.5">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                          </svg>
                          {new Date(invoice.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </span>
                        {invoice.invoice_addresses?.[0]?.address && (
                          <span className="font-mono text-xs bg-bg-tertiary px-2 py-1 rounded-md">
                            {invoice.invoice_addresses[0].address.slice(0, 16)}...
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right pl-6">
                      <p className="text-xl font-bold text-text-primary">
                        {formatAda(parseFloat(invoice.amount))} <span className="text-sm font-medium text-text-muted">ADA</span>
                      </p>
                      {adaPrice > 0 && (
                        <p className="text-sm text-text-secondary">
                          ≈ {formatUsd(usdAmount)}
                        </p>
                      )}
                      {invoice.payments && invoice.payments.length > 0 && (
                        <p className="text-sm text-success mt-1">
                          {invoice.payments.length} payment{invoice.payments.length > 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                    <div className="ml-4">
                      <svg className="w-5 h-5 text-text-muted group-hover:text-accent group-hover:translate-x-1 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
