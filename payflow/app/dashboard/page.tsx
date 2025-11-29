import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Get invoice stats
  const { data: invoicesData } = await supabase
    .from("invoices")
    .select("id, amount, currency, status, created_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });

  // Cast to any to bypass TypeScript type issues
  const invoices = invoicesData as any[];

  const stats = {
    total: invoices?.length || 0,
    pending: invoices?.filter((i: any) => i.status === "pending").length || 0,
    paid: invoices?.filter((i: any) => i.status === "paid").length || 0,
    totalReceived:
      invoices
        ?.filter((i: any) => i.status === "paid" && i.currency === "ADA")
        .reduce((sum: number, i: any) => sum + parseFloat(i.amount), 0) || 0,
  };

  const recentInvoices = invoices?.slice(0, 5) || [];

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="animate-fadeIn">
        <h1 className="text-display-sm font-bold text-text-primary">Dashboard</h1>
        <p className="text-text-secondary mt-1">
          Welcome back! Here&apos;s an overview of your invoices.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 animate-fadeIn delay-100">
        <Card hover className="group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-muted flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-text-muted">Total Invoices</p>
              <p className="text-2xl font-bold text-text-primary">{stats.total}</p>
            </div>
          </div>
        </Card>

        <Card hover className="group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-warning-muted flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-text-muted">Pending</p>
              <p className="text-2xl font-bold text-text-primary">{stats.pending}</p>
            </div>
          </div>
        </Card>

        <Card hover className="group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-success-muted flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-text-muted">Paid</p>
              <p className="text-2xl font-bold text-text-primary">{stats.paid}</p>
            </div>
          </div>
        </Card>

        <Card hover className="group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-accent-muted flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-text-muted">Total Received</p>
              <p className="text-2xl font-bold text-text-primary">
                {stats.totalReceived.toFixed(2)} <span className="text-base font-medium text-text-muted">ADA</span>
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Actions & Recent Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fadeIn delay-200">
        {/* Quick Actions */}
        <Card>
          <h2 className="text-lg font-semibold text-text-primary mb-5">Quick Actions</h2>
          <div className="space-y-3">
            <Link
              href="/dashboard/create"
              className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-accent/30 hover:bg-accent-muted/50 transition-all duration-300"
            >
              <div className="w-12 h-12 rounded-xl bg-accent-muted flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="font-medium text-text-primary group-hover:text-accent transition-colors">Create Invoice</p>
                <p className="text-sm text-text-muted">Generate a new payment link</p>
              </div>
              <svg className="w-5 h-5 text-text-muted group-hover:text-accent group-hover:translate-x-1 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>

            <Link
              href="/dashboard/withdrawals"
              className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-success/30 hover:bg-success-muted/50 transition-all duration-300"
            >
              <div className="w-12 h-12 rounded-xl bg-success-muted flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="font-medium text-text-primary group-hover:text-success transition-colors">Withdraw Funds</p>
                <p className="text-sm text-text-muted">Transfer received payments</p>
              </div>
              <svg className="w-5 h-5 text-text-muted group-hover:text-success group-hover:translate-x-1 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </Card>

        {/* Recent Invoices */}
        <Card>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-text-primary">Recent Invoices</h2>
            <Link
              href="/dashboard/invoices"
              className="text-sm text-accent hover:text-accent-hover transition-colors"
            >
              View all
            </Link>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-bg-tertiary flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              </div>
              <p className="text-text-muted mb-2">No invoices yet</p>
              <Link
                href="/dashboard/create"
                className="text-accent hover:text-accent-hover text-sm font-medium"
              >
                Create your first invoice →
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentInvoices.map((invoice) => (
                <Link
                  key={invoice.id}
                  href={`/dashboard/invoices/${invoice.id}`}
                  className="flex items-center justify-between p-4 rounded-xl hover:bg-bg-tertiary transition-colors group"
                >
                  <div>
                    <p className="font-medium text-text-primary group-hover:text-accent transition-colors">
                      {invoice.amount} {invoice.currency}
                    </p>
                    <p className="text-sm text-text-muted">
                      {new Date(invoice.created_at).toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full uppercase tracking-wide ${
                      invoice.status === "paid"
                        ? "bg-success-muted text-success"
                        : invoice.status === "pending"
                        ? "bg-warning-muted text-warning"
                        : "bg-bg-elevated text-text-muted"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      invoice.status === "paid"
                        ? "bg-success"
                        : invoice.status === "pending"
                        ? "bg-warning animate-pulse"
                        : "bg-text-muted"
                    }`} />
                    {invoice.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
