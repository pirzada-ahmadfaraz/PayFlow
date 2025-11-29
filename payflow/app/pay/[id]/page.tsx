import { Metadata } from "next";
import { notFound } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import PaymentWrapper from "./PaymentWrapper";
import { APP_NAME, APP_URL } from "@/lib/constants";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createServiceClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select(
      `
      *,
      invoice_addresses (address),
      profiles!invoices_user_id_fkey (business_name)
    `
    )
    .eq("id", id)
    .single();

  if (!invoice) {
    return {
      title: "Invoice Not Found",
    };
  }

  // Cast invoice to any to access nested relations
  const invoiceMetadata = invoice as any;
  const merchantName =
    invoiceMetadata.profiles?.business_name || "PayFlow Merchant";

  return {
    title: `Pay ${invoiceMetadata.amount} ${invoiceMetadata.currency} - ${merchantName}`,
    description: `Payment request for ${invoiceMetadata.item_name}`,
    openGraph: {
      title: `Pay ${invoiceMetadata.amount} ${invoiceMetadata.currency}`,
      description: `Payment request from ${merchantName} for ${invoiceMetadata.item_name}`,
      url: `${APP_URL}/pay/${id}`,
      siteName: APP_NAME,
      type: "website",
    },
  };
}

export default async function PaymentPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createServiceClient();

  const { data: invoice, error } = await supabase
    .from("invoices")
    .select(
      `
      *,
      invoice_addresses (address, derivation_path),
      profiles!invoices_user_id_fkey (business_name, display_name)
    `
    )
    .eq("id", id)
    .single();

  if (error || !invoice) {
    notFound();
  }

  // Cast to any to bypass TypeScript's strict type narrowing
  const invoiceData = invoice as any;
  const address = invoiceData.invoice_addresses?.[0]?.address as string | undefined;

  const merchantName =
    invoiceData.profiles?.business_name ||
    invoiceData.profiles?.display_name ||
    "Merchant";

  // Fetch checkout session to get success_url for redirect
  let successUrl: string | null = null;
  let cancelUrl: string | null = null;

  const { data: checkoutSession } = await supabase
    .from("checkout_sessions")
    .select("id, success_url, cancel_url")
    .eq("invoice_id", id)
    .single();

  if (checkoutSession) {
    const sessionData = checkoutSession as any;
    successUrl = sessionData.success_url || null;
    cancelUrl = sessionData.cancel_url || null;

    // Replace {CHECKOUT_SESSION_ID} placeholder with actual session ID
    if (successUrl && sessionData.id) {
      successUrl = successUrl.replace("{CHECKOUT_SESSION_ID}", sessionData.id);
    }
  }

  return (
    <PaymentWrapper
      invoice={{
        id: invoiceData.id,
        invoiceNumber: invoiceData.invoice_number,
        amount: invoiceData.amount,
        currency: invoiceData.currency,
        itemName: invoiceData.item_name,
        memo: invoiceData.memo,
        status: invoiceData.status,
        expiresAt: invoiceData.expires_at,
        createdAt: invoiceData.created_at,
      }}
      address={address || null}
      merchantName={merchantName}
      successUrl={successUrl}
      cancelUrl={cancelUrl}
    />
  );
}
