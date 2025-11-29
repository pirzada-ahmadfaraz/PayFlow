"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, Suspense } from "react";
import { useCart } from "@/lib/cart-context";

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order");
  const sessionId = searchParams.get("session");
  const { clearCart } = useCart();

  // Clear cart on successful payment
  useEffect(() => {
    clearCart();
  }, [clearCart]);

  return (
    <div className="container mx-auto px-4 py-16 text-center">
      {/* Success Icon */}
      <div className="w-24 h-24 bg-success-muted rounded-full flex items-center justify-center mx-auto mb-6 animate-fadeIn glow-accent">
        <svg
          className="w-12 h-12 text-success"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>

      <h1 className="text-3xl font-bold text-text-primary mb-2 animate-fadeIn">
        Order Confirmed!
      </h1>
      <p className="text-xl text-text-secondary mb-8 animate-fadeIn">
        Thank you for your purchase. Your payment has been received.
      </p>

      {/* Order Details */}
      <div className="card p-6 max-w-md mx-auto mb-8 animate-fadeIn">
        <h2 className="text-lg font-semibold text-text-primary mb-4">Order Details</h2>
        <div className="space-y-3 text-left">
          {orderId && (
            <div className="flex justify-between">
              <span className="text-text-muted">Order ID:</span>
              <span className="font-mono text-sm text-text-primary">
                {orderId.slice(-12)}
              </span>
            </div>
          )}
          {sessionId && (
            <div className="flex justify-between">
              <span className="text-text-muted">Payment Ref:</span>
              <span className="font-mono text-sm text-text-primary">
                {sessionId.slice(0, 12)}...
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-text-muted">Status:</span>
            <span className="px-2 py-1 bg-success-muted text-success text-sm font-medium rounded-lg">
              Confirmed
            </span>
          </div>
        </div>
      </div>

      {/* What's Next */}
      <div className="card p-6 max-w-md mx-auto mb-8 animate-fadeIn bg-bg-tertiary">
        <h3 className="font-semibold text-text-primary mb-3">What happens next?</h3>
        <ul className="text-sm text-text-secondary space-y-2 text-left">
          <li className="flex items-start gap-2">
            <svg className="w-5 h-5 text-success mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Your payment has been verified on the Cardano blockchain
          </li>
          <li className="flex items-start gap-2">
            <svg className="w-5 h-5 text-cyan mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            You will receive an email confirmation shortly
          </li>
          <li className="flex items-start gap-2">
            <svg className="w-5 h-5 text-accent mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
            Your order will be processed and shipped
          </li>
        </ul>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fadeIn">
        <Link
          href="/"
          className="px-6 py-3 bg-gradient-to-r from-accent to-accent-hover text-white font-medium rounded-xl hover:shadow-lg hover:shadow-accent/30 transition-all inline-flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          Continue Shopping
        </Link>
        <Link
          href="/cart"
          className="px-6 py-3 bg-bg-tertiary text-text-primary font-medium rounded-xl border border-border hover:bg-bg-elevated hover:border-border-hover transition-all inline-flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          View Cart
        </Link>
      </div>

      {/* Powered by */}
      <p className="text-sm text-text-muted mt-12 animate-fadeIn">
        Secure payment processed by{" "}
        <span className="gradient-text font-medium">PayFlow</span>
      </p>
    </div>
  );
}

function LoadingFallback() {
  return (
    <div className="container mx-auto px-4 py-16 text-center">
      <div className="w-24 h-24 bg-bg-tertiary rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
        <svg
          className="w-12 h-12 text-text-muted"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>
      <div className="h-8 bg-bg-tertiary rounded w-64 mx-auto mb-4 animate-pulse" />
      <div className="h-6 bg-bg-secondary rounded w-96 mx-auto animate-pulse" />
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SuccessContent />
    </Suspense>
  );
}
