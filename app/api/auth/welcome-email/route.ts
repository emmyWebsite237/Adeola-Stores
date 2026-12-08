import { NextResponse } from 'next/server';
import { escapeHtml, getAuthenticatedCustomer } from '@/lib/auth/serverAuth';

export async function POST(req: Request) {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = await req.json();
    const { email, fullName, username } = body;

    const targetEmail = (customer?.email || email || '').trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      return NextResponse.json({ error: 'Valid email address is required.' }, { status: 400 });
    }

    if (!customer) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const brevoApiKey = process.env.BREVO_API_KEY;
    if (!brevoApiKey || brevoApiKey.includes('placeholder')) {
      return NextResponse.json(
        { success: false, error: 'Email service (Brevo) is not configured.' },
        { status: 503 }
      );
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || 'https://ladydeeminimartstores.vercel.app';
    const senderEmail =
      process.env.STORE_SENDER_EMAIL ||
      process.env.ADMIN_NOTIFY_EMAIL ||
      'support@ladydeestores.com';

    const displayName = String(fullName || username || 'Shopper').trim().slice(0, 60);
    const safeName = escapeHtml(displayName);
    const safeUsername = username ? escapeHtml(String(username).trim().slice(0, 40)) : '';

    const emailHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to Ladydee Minimart</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7faf7; margin: 0; padding: 24px; color: #1e293b; }
    .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; border: 1px solid #e2ebd8; overflow: hidden; }
    .header { background: linear-gradient(135deg, #14532d 0%, #166534 100%); padding: 32px; text-align: center; color: #ffffff; }
    .content { padding: 28px 24px; line-height: 1.6; }
    .cta-btn { display: block; text-align: center; background-color: #166534; color: #ffffff !important; font-weight: bold; text-decoration: none; padding: 14px 24px; border-radius: 99px; margin: 20px 0 12px 0; font-size: 14px; }
    .footer { background-color: #f8fafc; padding: 20px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #f1f5f9; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin: 0; font-size: 24px;">Welcome to Ladydee Minimart!</h1>
      <p style="margin: 8px 0 0 0; font-size: 13px; color: #bbf7d0;">Fresh Nigerian Groceries &amp; Pantry Staples Across Lagos</p>
    </div>
    <div class="content">
      <p>Hello <strong>${safeName}</strong>${safeUsername ? ` (@${safeUsername})` : ''},</p>
      <p>Thank you for joining <strong>Ladydee Minimart Stores</strong>. Your account is ready for fast same-day Lagos grocery delivery, one-tap recipe baskets, and Ladydee Wallet checkout.</p>
      <a href="${escapeHtml(siteUrl)}/shop" class="cta-btn" target="_blank">Start Shopping Fresh Groceries</a>
    </div>
    <div class="footer">
      <strong>Ladydee Minimart Stores</strong><br />
      Lagos, Nigeria &bull; Questions? Contact ${escapeHtml(senderEmail)}
    </div>
  </div>
</body>
</html>`;

    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': brevoApiKey,
      },
      body: JSON.stringify({
        sender: {
          name: 'Ladydee Minimart Stores',
          email: senderEmail,
        },
        to: [{ email: targetEmail, name: displayName }],
        subject: `Welcome to Ladydee Minimart Stores, ${displayName}!`,
        htmlContent: emailHtml,
      }),
    });

    if (!brevoResponse.ok) {
      const errBody = await brevoResponse.text();
      return NextResponse.json({ success: false, error: errBody }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Welcome email sent successfully' });
  } catch (err: any) {
    console.error('[Welcome Email Exception]:', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
