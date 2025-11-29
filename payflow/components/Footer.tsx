"use client";

import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();

  // Check if we're on a payment page (customer-facing)
  const isPaymentPage = pathname?.startsWith("/pay/");

  // For payment pages, don't show the full footer (pay layout handles its own)
  if (isPaymentPage) {
    return null;
  }

  return (
    <footer className="relative z-10 border-t border-border py-12">
      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-accent flex items-center justify-center">
              <svg
                className="w-4 h-4 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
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

          {/* Links */}
          <div className="flex items-center gap-8">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-text-muted hover:text-text-secondary transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://docs.meshjs.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-text-muted hover:text-text-secondary transition-colors"
            >
              Documentation
            </a>
            <a
              href="#"
              className="text-sm text-text-muted hover:text-text-secondary transition-colors"
            >
              Support
            </a>
          </div>

          {/* Credits */}
          <div className="flex items-center gap-3">
            <span className="text-sm text-text-muted">Powered by</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-text-secondary">
                MeshJS
              </span>
              <span className="text-text-muted">×</span>
              <span className="text-sm font-medium text-cyan">Cardano</span>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 pt-8 border-t border-border">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-text-muted">
              Built for the Cardano Hackathon 2025 · Non-custodial crypto
              payments
            </p>
            <p className="text-xs text-text-muted">
              © {new Date().getFullYear()} PayFlow. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
