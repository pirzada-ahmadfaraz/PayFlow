"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSupabase } from "@/components/providers/SupabaseProvider";
export default function Header() {
  const {
    user,
    isLoading
  } = useSupabase();
  const pathname = usePathname();
  const isPaymentPage = pathname?.startsWith("/pay/");
  if (isPaymentPage) {
    return null;
  }
  return <header className="sticky top-0 z-50 w-full bg-bg-primary/95 backdrop-blur-lg border-b border-border">
      <div className="container mx-auto px-6 h-[72px] flex items-center justify-between">

        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-accent flex items-center justify-center shadow-glow transition-shadow group-hover:shadow-glow-lg">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold text-text-primary tracking-tight">
              PayFlow
            </span>
            <span className="text-[10px] uppercase tracking-widest text-text-muted font-medium">
              Cardano Payments
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          

          {isLoading ? <div className="w-24 h-10 rounded-xl bg-bg-tertiary animate-shimmer" /> : user ? <Link href="/dashboard" className="group relative inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl overflow-hidden transition-all duration-300">
              <div className="absolute inset-0 bg-gradient-accent opacity-100 group-hover:opacity-0 transition-opacity" />
              <div className="absolute inset-0 bg-accent-hover opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="relative flex items-center gap-2 text-white">
                Dashboard
                <svg className="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </Link> : <div className="flex items-center gap-3">
              <Link href="/login" className="px-4 py-2.5 text-sm font-medium text-text-secondary hover:text-text-primary transition-colors rounded-xl hover:bg-bg-tertiary">
                Sign In
              </Link>
              <Link href="/signup" className="group relative inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl overflow-hidden transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-accent opacity-100 group-hover:opacity-0 transition-opacity" />
                <div className="absolute inset-0 bg-accent-hover opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="relative text-white">Get Started</span>
              </Link>
            </div>}
        </nav>
      </div>
    </header>;
}