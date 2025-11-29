import { products } from "@/lib/products";
import ProductCard from "@/components/ProductCard";

export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-8">
      {/* Hero Section */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-accent-muted text-accent rounded-full text-sm font-medium mb-4">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Powered by PayFlow
        </div>
        <h1 className="text-4xl md:text-5xl font-bold text-text-primary mb-4">
          Crypto Merch Store
        </h1>
        <p className="text-xl text-text-secondary max-w-2xl mx-auto">
          Shop premium merchandise and pay with Cardano (ADA). Fast, secure, and decentralized payments.
        </p>
      </div>

      {/* How it Works */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        {[
          { icon: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z", title: "1. Add to Cart", desc: "Browse products and add items" },
          { icon: "M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z", title: "2. Scan QR Code", desc: "Use any Cardano wallet" },
          { icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", title: "3. Done!", desc: "Payment confirmed on-chain" },
        ].map((step, i) => (
          <div key={i} className="card p-6 text-center">
            <div className="w-12 h-12 bg-accent-muted rounded-xl flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={step.icon} />
              </svg>
            </div>
            <h3 className="font-semibold text-text-primary mb-1">{step.title}</h3>
            <p className="text-sm text-text-muted">{step.desc}</p>
          </div>
        ))}
      </div>

      {/* Products Grid */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-text-primary mb-6">Featured Products</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>

      {/* Payment Methods */}
      <div className="card p-8 text-center bg-gradient-to-br from-bg-secondary to-bg-tertiary">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Pay with Cardano</h2>
        <p className="text-text-muted mb-6">
          We accept payments in ADA through any Cardano-compatible wallet
        </p>
        <div className="flex items-center justify-center gap-4 flex-wrap">
          {["Nami", "Eternl", "Flint", "Lace", "Yoroi"].map((wallet) => (
            <div
              key={wallet}
              className="px-4 py-2 bg-bg-elevated rounded-lg text-sm font-medium text-text-secondary border border-border"
            >
              {wallet}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
