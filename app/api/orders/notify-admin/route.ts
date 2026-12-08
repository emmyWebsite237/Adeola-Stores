import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { escapeHtml } from '@/lib/auth/serverAuth';

export async function POST(req: Request) {
  try {
    const { reference } = await req.json();

    if (!reference) {
      return NextResponse.json({ error: 'Order reference is required.' }, { status: 400 });
    }

    const brevoApiKey = process.env.BREVO_API_KEY;
    const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || 'support@ladydeestores.com';
    const senderEmail = process.env.STORE_SENDER_EMAIL || adminEmail;

    if (!brevoApiKey || brevoApiKey.includes('placeholder')) {
      return NextResponse.json(
        { success: false, error: 'Email service (Brevo) is not configured.' },
        { status: 503 }
      );
    }

    if (!isServerSupabaseConfigured) {
      return NextResponse.json({ success: false, error: 'Database not configured.' }, { status: 503 });
    }

    // Fetch authoritative order directly from Supabase (prevents forged email spam)
    const ordRes = await fetch(
      `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(String(reference))}&select=*&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );

    if (!ordRes.ok) {
      return NextResponse.json({ success: false, error: 'Failed to verify order.' }, { status: 500 });
    }

    const rows = await ordRes.json();
    const order = Array.isArray(rows) ? rows[0] : null;
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
    }

    const items = Array.isArray(order.items) ? order.items : [];
    const itemsRows = items
      .map(
        (i: any) => `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e2ebd8;">${escapeHtml(i.name)}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2ebd8; text-align: center;">${Number(i.qty || 1)}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2ebd8; text-align: right;">₦${Number(i.price || 0).toLocaleString()}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2ebd8; text-align: right; font-weight: bold;">₦${(Number(i.price || 0) * Number(i.qty || 1)).toLocaleString()}</td>
          </tr>`
      )
      .join('');

    const emailHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>New Order Alert - Ladydee Minimart</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f7faf7; margin: 0; padding: 20px; color: #1e293b; }
    .card { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 18px; border: 1px solid #e2ebd8; overflow: hidden; }
    .header { background: #166534; padding: 24px; color: #ffffff; text-align: center; }
    .badge { background: #fef08a; color: #713f12; padding: 4px 10px; border-radius: 99px; font-size: 11px; font-weight: bold; }
    .content { padding: 24px; }
    .info-table td { padding: 6px 0; font-size: 13px; }
    .items-table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    .items-table th { background: #f0fdf4; padding: 10px; text-align: left; font-size: 11px; color: #166534; text-transform: uppercase; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">NEW CUSTOMER ORDER</span>
      <h2 style="margin: 8px 0 0 0; font-size: 22px;">₦${Number(order.total || 0).toLocaleString()}</h2>
      <p style="margin: 4px 0 0 0; font-size: 12px; color: #bbf7d0;">Ref: <strong>${escapeHtml(order.reference)}</strong></p>
    </div>

    <div class="content">
      <h3 style="font-size: 14px; color: #166534; margin-top: 0;">Customer &amp; Delivery Details:</h3>
      <table class="info-table" style="width: 100%;">
        <tr><td><strong>Customer Name:</strong></td><td>${escapeHtml(order.customer_name || 'Customer')}</td></tr>
        <tr><td><strong>Phone Number:</strong></td><td>${escapeHtml(order.customer_phone || 'N/A')}</td></tr>
        <tr><td><strong>Email:</strong></td><td>${escapeHtml(order.customer_email || 'N/A')}</td></tr>
        <tr><td><strong>Delivery Zone:</strong></td><td>${escapeHtml(order.delivery_zone || 'Lagos')}</td></tr>
        <tr><td><strong>Full Address:</strong></td><td>${escapeHtml(order.delivery_address || 'N/A')}</td></tr>
        <tr><td><strong>Payment Method:</strong></td><td>${escapeHtml(order.payment_method || 'Paid Online')}</td></tr>
      </table>

      <h3 style="font-size: 14px; color: #166534; margin-top: 24px; margin-bottom: 8px;">Order Items:</h3>
      <table class="items-table">
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Unit</th>
            <th style="text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <div style="margin-top: 20px; padding: 16px; background: #f8fafc; border-radius: 12px; text-align: right; font-size: 13px;">
        <div>Subtotal: <strong>₦${Number(order.subtotal || 0).toLocaleString()}</strong></div>
        <div style="margin-top: 4px;">Delivery Fee: <strong>₦${Number(order.delivery_fee || 0).toLocaleString()}</strong></div>
        <div style="margin-top: 8px; font-size: 16px; color: #166534; font-weight: bold;">Grand Total: ₦${Number(order.total || 0).toLocaleString()}</div>
      </div>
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
          name: 'Ladydee Minimart Alert',
          email: senderEmail,
        },
        to: [{ email: adminEmail, name: 'Store Admin' }],
        subject: `New Order: ${order.reference} - ₦${Number(order.total || 0).toLocaleString()} (${order.customer_name || 'Customer'})`,
        htmlContent: emailHtml,
      }),
    });

    if (!brevoResponse.ok) {
      const err = await brevoResponse.text();
      return NextResponse.json({ success: false, error: err }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Admin order notification sent' });
  } catch (error: any) {
    console.error('[Notify Admin Exception]:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
