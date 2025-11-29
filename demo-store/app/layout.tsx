import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/lib/cart-context";
import { Toaster } from "sonner";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Crypto Merch Store - Demo Store",
  description: "Demo e-commerce store powered by PayFlow - Accept Cardano payments",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <CartProvider>
          <Header />
          <main className="min-h-screen">{children}</main>
          <footer className="border-t border-border py-8 mt-16">
            <div className="container mx-auto px-4 text-center">
              <p className="text-text-secondary">
                Demo Store powered by{" "}
                <span className="gradient-text font-semibold">PayFlow</span>
              </p>
              <p className="text-sm text-text-muted mt-2">
                Accept Cardano payments on your website
              </p>
            </div>
          </footer>
          <Toaster
            position="bottom-right"
            richColors
            theme="dark"
            toastOptions={{
              style: {
                background: '#1a1a24',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#ffffff',
              },
            }}
          />
        </CartProvider>
      </body>
    </html>
  );
}
