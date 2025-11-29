"use client";

import Link from "next/link";

export default function HomePage() {
  return (
    <div className="relative">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background orbs */}
        <div className="orb orb-accent w-[600px] h-[600px] -top-80 -right-40" />
        <div className="orb orb-cyan w-[400px] h-[400px] top-40 -left-40" />
        
        <div className="container mx-auto px-6 pt-20 pb-32">
          {/* Badge */}
          <div className="flex justify-center mb-8 animate-fadeIn">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent-muted border border-accent/20">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span className="text-sm font-medium text-accent">Built for Cardano Hackathon 2025</span>
            </div>
          </div>

          {/* Main headline */}
          <div className="max-w-4xl mx-auto text-center mb-12">
            <h1 className="text-display-lg md:text-display-xl font-bold mb-6 animate-fadeIn">
              Accept Crypto
              <br />
              <span className="gradient-text">Payments Instantly</span>
            </h1>
            <p className="text-xl text-text-secondary max-w-2xl mx-auto animate-fadeIn delay-100">
              Generate shareable payment links for ADA and stablecoins. 
              Non-custodial, instant settlement, zero fees.
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20 animate-fadeIn delay-200">
            <Link
              href="/signup"
              className="group relative inline-flex items-center gap-3 px-8 py-4 text-base font-semibold rounded-xl overflow-hidden transition-all duration-300 shadow-glow hover:shadow-glow-lg"
            >
              <div className="absolute inset-0 bg-gradient-accent" />
              <span className="relative text-white">Start Accepting Payments</span>
              <svg className="relative w-5 h-5 text-white transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-8 py-4 text-base font-medium text-text-secondary hover:text-text-primary rounded-xl border border-border hover:border-border-hover hover:bg-bg-tertiary transition-all duration-300"
            >
              See How It Works
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </a>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto animate-fadeIn delay-300">
            {[
              { value: "0%", label: "Platform Fees" },
              { value: "<20s", label: "Settlement Time" },
              { value: "100%", label: "Non-Custodial" },
              { value: "∞", label: "Payment Links" },
            ].map((stat, i) => (
              <div key={i} className="text-center p-6 rounded-xl bg-bg-secondary/50 border border-border">
                <p className="text-3xl font-bold text-text-primary mb-1">{stat.value}</p>
                <p className="text-sm text-text-muted">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative py-24 bg-bg-secondary">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-display-md font-bold mb-4">
              Why Choose PayFlow?
            </h2>
            <p className="text-lg text-text-secondary">
              Built on Cardano for fast, secure, and transparent payments
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Feature 1 */}
            <div className="group p-8 rounded-2xl bg-bg-primary border border-border hover:border-accent/30 transition-all duration-300">
              <div className="w-14 h-14 rounded-xl bg-accent-muted flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-7 h-7 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-text-primary mb-3">Instant Settlement</h3>
              <p className="text-text-secondary leading-relaxed">
                Receive funds directly to your wallet within 20 seconds. No waiting periods, no intermediaries.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="group p-8 rounded-2xl bg-bg-primary border border-border hover:border-success/30 transition-all duration-300">
              <div className="w-14 h-14 rounded-xl bg-success-muted flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-7 h-7 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-text-primary mb-3">Non-Custodial</h3>
              <p className="text-text-secondary leading-relaxed">
                You control your funds. We never have access to your crypto. Your keys, your coins.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="group p-8 rounded-2xl bg-bg-primary border border-border hover:border-cyan/30 transition-all duration-300">
              <div className="w-14 h-14 rounded-xl bg-cyan-muted flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-7 h-7 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-text-primary mb-3">Unique Addresses</h3>
              <p className="text-text-secondary leading-relaxed">
                Each invoice gets a unique payment address. Track payments automatically, withdraw when ready.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="relative py-24">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-display-md font-bold mb-4">
              How It Works
            </h2>
            <p className="text-lg text-text-secondary">
              Get started in minutes with a simple signup
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {[
                { step: "01", title: "Create Account", desc: "Sign up with your email in seconds", icon: "user" },
                { step: "02", title: "Create Invoice", desc: "Set amount, currency, and item details", icon: "doc" },
                { step: "03", title: "Share Link", desc: "Send the payment link to your customer", icon: "share" },
                { step: "04", title: "Get Paid", desc: "Receive funds and withdraw to your wallet", icon: "check" },
              ].map((item, i) => (
                <div key={i} className="relative">
                  {/* Connector line */}
                  {i < 3 && (
                    <div className="hidden md:block absolute top-8 left-1/2 w-full h-px bg-gradient-to-r from-border to-transparent" />
                  )}
                  
                  <div className="relative text-center">
                    <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${
                      i === 3 ? 'bg-success-muted' : 'bg-bg-tertiary border border-border'
                    }`}>
                      <span className={`text-2xl font-bold ${i === 3 ? 'text-success' : 'text-accent'}`}>
                        {item.step}
                      </span>
                    </div>
                    <h4 className="font-semibold text-text-primary mb-2">{item.title}</h4>
                    <p className="text-sm text-text-muted">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard Preview Section */}
      <section className="relative py-24 bg-bg-secondary">
        <div className="orb orb-accent w-[500px] h-[500px] -bottom-40 right-0 opacity-20" />
        
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <h2 className="text-display-md font-bold mb-4">
              Powerful Dashboard
            </h2>
            <p className="text-lg text-text-secondary">
              Manage all your invoices, track payments, and withdraw funds in one place
            </p>
          </div>

          {/* Feature highlights */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
            {[
              { title: "Invoice Management", desc: "Create and track unlimited invoices", icon: "📄" },
              { title: "Payment Tracking", desc: "Real-time payment notifications", icon: "🔔" },
              { title: "Batch Withdrawals", desc: "Withdraw from multiple invoices at once", icon: "💸" },
              { title: "Analytics", desc: "View your payment history and stats", icon: "📊" },
            ].map((feature, i) => (
              <div key={i} className="p-6 rounded-xl bg-bg-primary border border-border hover:border-border-hover transition-colors">
                <span className="text-3xl mb-4 block">{feature.icon}</span>
                <h4 className="font-semibold text-text-primary mb-2">{feature.title}</h4>
                <p className="text-sm text-text-muted">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-32 overflow-hidden">
        <div className="orb orb-cyan w-[600px] h-[600px] -top-80 left-1/2 -translate-x-1/2" />
        
        <div className="container mx-auto px-6 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-display-md font-bold mb-6">
              Ready to Accept
              <br />
              <span className="gradient-text">Crypto Payments?</span>
            </h2>
            <p className="text-xl text-text-secondary mb-10">
              Join the future of payments. No setup fees, no monthly costs, no hidden charges.
            </p>
            <Link
              href="/signup"
              className="group relative inline-flex items-center gap-3 px-10 py-5 text-lg font-semibold rounded-xl overflow-hidden transition-all duration-300 shadow-glow hover:shadow-glow-lg"
            >
              <div className="absolute inset-0 bg-gradient-accent" />
              <span className="relative text-white">Create Free Account</span>
              <svg className="relative w-5 h-5 text-white transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
