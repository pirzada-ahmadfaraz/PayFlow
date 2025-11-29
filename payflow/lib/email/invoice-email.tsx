// Invoice Email Template for Resend
// Uses inline styles for maximum email client compatibility

interface InvoiceEmailProps {
  invoiceNumber: number;
  itemName: string;
  amount: string;
  currency: string;
  merchantName: string;
  memo?: string;
  expiresAt?: string | null;
  paymentUrl: string;
}

export function generateInvoiceEmailHtml({
  invoiceNumber,
  itemName,
  amount,
  currency,
  merchantName,
  memo,
  expiresAt,
  paymentUrl,
}: InvoiceEmailProps): string {
  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Invoice #${invoiceNumber} from ${merchantName}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #0a0a0f; color: #ffffff;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0a0a0f;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; width: 100%;">
          
          <!-- Logo/Header -->
          <tr>
            <td align="center" style="padding-bottom: 32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="background: linear-gradient(135deg, #ff6b4a 0%, #ff8a65 100%); border-radius: 12px; padding: 12px 24px;">
                    <span style="font-size: 24px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px;">PayFlow</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Main Card -->
          <tr>
            <td>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #12121a; border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.08);">
                
                <!-- Card Header -->
                <tr>
                  <td style="padding: 32px 32px 0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td>
                          <p style="margin: 0 0 4px; font-size: 12px; color: #6b6b7b; text-transform: uppercase; letter-spacing: 1px;">Invoice Request</p>
                          <h1 style="margin: 0; font-size: 28px; font-weight: 700; color: #ffffff;">Invoice #${invoiceNumber}</h1>
                        </td>
                        <td align="right" valign="top">
                          <span style="display: inline-block; background-color: rgba(255, 171, 0, 0.15); color: #ffab00; font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.5px;">Pending</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                
                <!-- From Section -->
                <tr>
                  <td style="padding: 24px 32px 0;">
                    <p style="margin: 0 0 4px; font-size: 12px; color: #6b6b7b; text-transform: uppercase; letter-spacing: 1px;">From</p>
                    <p style="margin: 0; font-size: 18px; font-weight: 600; color: #ffffff;">${merchantName}</p>
                  </td>
                </tr>
                
                <!-- Divider -->
                <tr>
                  <td style="padding: 24px 32px;">
                    <hr style="border: none; border-top: 1px solid rgba(255, 255, 255, 0.08); margin: 0;">
                  </td>
                </tr>
                
                <!-- Invoice Details -->
                <tr>
                  <td style="padding: 0 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1a1a24; border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.05);">
                      <tr>
                        <td style="padding: 24px;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                            <!-- Item Name -->
                            <tr>
                              <td style="padding-bottom: 16px;">
                                <p style="margin: 0 0 4px; font-size: 12px; color: #6b6b7b; text-transform: uppercase; letter-spacing: 1px;">Item / Service</p>
                                <p style="margin: 0; font-size: 16px; color: #ffffff; font-weight: 500;">${itemName}</p>
                              </td>
                            </tr>
                            ${memo ? `
                            <!-- Memo -->
                            <tr>
                              <td style="padding-bottom: 16px;">
                                <p style="margin: 0 0 4px; font-size: 12px; color: #6b6b7b; text-transform: uppercase; letter-spacing: 1px;">Reference / Memo</p>
                                <p style="margin: 0; font-size: 14px; color: #a0a0b0;">${memo}</p>
                              </td>
                            </tr>
                            ` : ''}
                            ${formattedExpiry ? `
                            <!-- Expiry -->
                            <tr>
                              <td style="padding-bottom: 16px;">
                                <p style="margin: 0 0 4px; font-size: 12px; color: #6b6b7b; text-transform: uppercase; letter-spacing: 1px;">Due By</p>
                                <p style="margin: 0; font-size: 14px; color: #ffab00;">${formattedExpiry}</p>
                              </td>
                            </tr>
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                
                <!-- Amount -->
                <tr>
                  <td align="center" style="padding: 32px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #1a1a24; border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.05); width: 100%;">
                      <tr>
                        <td align="center" style="padding: 32px;">
                          <p style="margin: 0 0 8px; font-size: 12px; color: #6b6b7b; text-transform: uppercase; letter-spacing: 1px;">Amount Due</p>
                          <p style="margin: 0; font-size: 48px; font-weight: 700; color: #ffffff; line-height: 1;">
                            ${amount}
                            <span style="font-size: 24px; color: #a0a0b0; font-weight: 500; margin-left: 8px;">${currency}</span>
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                
                <!-- CTA Button -->
                <tr>
                  <td align="center" style="padding: 0 32px 32px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="border-radius: 12px; background: linear-gradient(135deg, #ff6b4a 0%, #ff8a65 100%);">
                          <a href="${paymentUrl}" target="_blank" style="display: inline-block; padding: 18px 48px; font-size: 16px; font-weight: 600; color: #ffffff; text-decoration: none; letter-spacing: 0.5px;">
                            View &amp; Pay Invoice
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                
                <!-- Alternative Link -->
                <tr>
                  <td style="padding: 0 32px 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: rgba(0, 212, 255, 0.1); border-radius: 8px; border: 1px solid rgba(0, 212, 255, 0.2);">
                      <tr>
                        <td style="padding: 16px;">
                          <p style="margin: 0 0 8px; font-size: 12px; color: #00d4ff;">Can't click the button? Copy this link:</p>
                          <p style="margin: 0; font-size: 12px; color: #a0a0b0; word-break: break-all; font-family: 'JetBrains Mono', 'Courier New', monospace;">${paymentUrl}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                
              </table>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td align="center" style="padding: 32px 20px;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b6b7b;">
                Powered by <span style="color: #ff6b4a; font-weight: 600;">PayFlow</span> — Cardano Payment Links
              </p>
              <p style="margin: 0; font-size: 12px; color: #4a4a5a;">
                This is an automated invoice notification. Please do not reply to this email.
              </p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// Plain text version for email clients that don't support HTML
export function generateInvoiceEmailText({
  invoiceNumber,
  itemName,
  amount,
  currency,
  merchantName,
  memo,
  expiresAt,
  paymentUrl,
}: InvoiceEmailProps): string {
  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return `
INVOICE #${invoiceNumber}
========================

From: ${merchantName}

DETAILS
-------
Item/Service: ${itemName}
${memo ? `Reference: ${memo}` : ''}
${formattedExpiry ? `Due By: ${formattedExpiry}` : ''}

AMOUNT DUE: ${amount} ${currency}

VIEW & PAY YOUR INVOICE
-----------------------
${paymentUrl}

---
Powered by PayFlow — Cardano Payment Links
This is an automated invoice notification.
  `.trim();
}

