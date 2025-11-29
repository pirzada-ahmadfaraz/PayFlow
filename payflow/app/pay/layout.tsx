import type { Metadata } from "next";
import ClientProviders from "@/components/providers/ClientProviders";
import { APP_NAME, APP_DESCRIPTION } from "@/lib/constants";

export const metadata: Metadata = {
  title: {
    default: `Pay with ${APP_NAME}`,
    template: `%s | ${APP_NAME}`,
  },
  description: "Secure Cardano payment",
};

export default function PaymentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Background grid pattern */}
      <div className="fixed inset-0 bg-grid pointer-events-none opacity-50" />

      {/* Minimal Header - Just branding, no navigation */}
      <header className="relative z-10 py-4">
        <div className="container mx-auto px-6">
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-accent flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </div>
              <span className="text-lg font-semibold text-text-primary">
                PayFlow
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 relative z-10">{children}</main>

      {/* Minimal Footer - No external links */}
      <footer className="relative z-10 py-6">
        <div className="container mx-auto px-6">
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <span>Secure payment powered by Cardano blockchain</span>
            </div>
            <p className="text-xs text-text-muted">
              Your payment is processed securely. Never share your seed phrase.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
