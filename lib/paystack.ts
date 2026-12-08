export const PAYSTACK_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '';

export const isPaystackConfigured = Boolean(
  PAYSTACK_PUBLIC_KEY &&
  !PAYSTACK_PUBLIC_KEY.includes('placeholder') &&
  !PAYSTACK_PUBLIC_KEY.includes('sample_key')
);

export interface PaystackPaymentArgs {
  email: string;
  amount: number; // in Naira (converted to Kobo for Paystack)
  reference: string;
  metadata?: Record<string, any>;
  onSuccess: (response: { reference: string }) => void;
  onClose: () => void;
}

export function loadPaystackScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).PaystackPop) return resolve(true);

    const script = document.createElement('script');
    script.src = 'https://js.paystack.co/v1/inline.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function openPaystackModal(args: PaystackPaymentArgs) {
  if (!isPaystackConfigured) {
    alert('Online payment is not configured yet. Please contact store support.');
    args.onClose();
    return;
  }

  const loaded = await loadPaystackScript();
  if (!loaded || !(window as any).PaystackPop) {
    alert('Could not initialize Paystack payment gateway. Please check your internet connection.');
    args.onClose();
    return;
  }

  const handler = (window as any).PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email: args.email,
    amount: Math.round(args.amount * 100),
    currency: 'NGN',
    ref: args.reference,
    metadata: args.metadata || {},
    callback: function (response: { reference: string }) {
      args.onSuccess(response);
    },
    onClose: function () {
      args.onClose();
    },
  });

  handler.openIframe();
}
