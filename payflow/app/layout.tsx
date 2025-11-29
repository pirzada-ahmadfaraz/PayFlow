import type { Metadata } from "next";
import ClientProviders from "@/components/providers/ClientProviders";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { APP_NAME, APP_DESCRIPTION, APP_URL } from "@/lib/constants";
import "@meshsdk/react/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} - Accept Crypto Payments Instantly`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  keywords: ["cardano", "payment", "crypto", "ADA", "stablecoin", "USDM", "invoice", "payment link"],
  authors: [{ name: "PayFlow Team" }],
  openGraph: {
    title: `${APP_NAME} - Accept Crypto Payments Instantly`,
    description: APP_DESCRIPTION,
    url: APP_URL,
    siteName: APP_NAME,
    type: "website",
    images: [
      {
        url: `${APP_URL}/og-default.png`,
        width: 1200,
        height: 630,
        alt: `${APP_NAME} - Crypto Payment Links`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} - Accept Crypto Payments Instantly`,
    description: APP_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-bg-primary text-text-primary antialiased">
        <ClientProviders>
          <div className="min-h-screen flex flex-col relative">
            {/* Background grid pattern */}
            <div className="fixed inset-0 bg-grid pointer-events-none opacity-50" />
            
            {/* Header */}
            <Header />

            {/* Main content */}
            <main className="flex-1 relative z-10">{children}</main>

            {/* Footer - conditionally rendered based on route */}
            <Footer />
          </div>
        </ClientProviders>
      </body>
    </html>
  );
}
