import { Resend } from "resend";
import { generateInvoiceEmailHtml, generateInvoiceEmailText } from "./invoice-email";

// Initialize Resend client
const resend = new Resend(process.env.RESEND_API_KEY);

// Default sender email - in production, use a verified domain
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "PayFlow <onboarding@resend.dev>";

export interface SendInvoiceEmailParams {
  to: string;
  invoiceId: string;
  invoiceNumber: number;
  itemName: string;
  amount: string;
  currency: string;
  merchantName: string;
  memo?: string;
  expiresAt?: string | null;
}

export interface SendInvoiceEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export async function sendInvoiceEmail(
  params: SendInvoiceEmailParams
): Promise<SendInvoiceEmailResult> {
  const {
    to,
    invoiceId,
    invoiceNumber,
    itemName,
    amount,
    currency,
    merchantName,
    memo,
    expiresAt,
  } = params;

  // Generate the payment URL
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const paymentUrl = `${appUrl}/pay/${invoiceId}`;

  // Generate email content
  const html = generateInvoiceEmailHtml({
    invoiceNumber,
    itemName,
    amount,
    currency,
    merchantName,
    memo,
    expiresAt,
    paymentUrl,
  });

  const text = generateInvoiceEmailText({
    invoiceNumber,
    itemName,
    amount,
    currency,
    merchantName,
    memo,
    expiresAt,
    paymentUrl,
  });

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: [to],
      subject: `Invoice #${invoiceNumber} from ${merchantName} - ${amount} ${currency}`,
      html,
      text,
      tags: [
        { name: "invoice_id", value: invoiceId },
        { name: "invoice_number", value: invoiceNumber.toString() },
      ],
    });

    if (error) {
      console.error("Resend error:", error);
      return {
        success: false,
        error: error.message || "Failed to send email",
      };
    }

    console.log("Invoice email sent successfully:", data?.id);
    return {
      success: true,
      messageId: data?.id,
    };
  } catch (err) {
    console.error("Error sending invoice email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error occurred",
    };
  }
}

