'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  Wallet,
  KeyRound,
  X,
  Loader2,
  User,
} from 'lucide-react';
import { useCartStore } from '@/lib/store/useCartStore';
import { DELIVERY_ZONES } from '@/data/products';
import { formatNaira } from '@/lib/utils';
import { openPaystackModal } from '@/lib/paystack';
import { supabase, upsertUserProfile } from '@/lib/db/supabase';
import { invalidateStoreProductsCache } from '@/lib/useStoreProducts';
import AuthModal from '@/components/ui/AuthModal';

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    zoneId,
    setZoneId,
    clearCart,
    getSubtotal,
    getDeliveryFee,
    getTotal,
    getTotalCount,
  } = useCartStore();

  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Lagos');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'paystack' | 'wallet'>('paystack');
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletPinModalOpen, setWalletPinModalOpen] = useState(false);
  const [walletPinInput, setWalletPinInput] = useState('');
  const [walletPinBusy, setWalletPinBusy] = useState(false);
  const [walletPinError, setWalletPinError] = useState('');

  const [termsAccepted, setTermsAccepted] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');

  const openCheckoutAuth = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const loadUserProfileData = async (userId: string) => {
    try {
      if (!supabase) return;
      const { data } = await supabase
        .from('profiles')
        .select('full_name,phone,default_address,default_zone,wallet_balance')
        .eq('id', userId)
        .single();

      if (data) {
        if (data.full_name) setName(data.full_name);
        if (data.phone) setPhone(data.phone);
        if (data.default_address) setAddress(data.default_address);
        if (data.wallet_balance !== undefined && data.wallet_balance !== null) {
          setWalletBalance(Number(data.wallet_balance));
        }
        if (data.default_zone) {
          const matched = DELIVERY_ZONES.find(
            (z) => z.name.toLowerCase() === data.default_zone?.toLowerCase()
          );
          if (matched) setZoneId(matched.id);
        }
      }
    } catch (e) {
      console.warn('[Checkout]: Could not load profile details', e);
    }
  };

  const handleAuthSuccess = async (authUser: any) => {
    setUser(authUser);
    setEmail(authUser.email || '');
    if (authUser.id) {
      await loadUserProfileData(authUser.id);
    }
  };

  const subtotal = getSubtotal();
  const deliveryFee = getDeliveryFee();
  const total = getTotal();
  const count = getTotalCount();
  const selectedZone = DELIVERY_ZONES.find((z) => z.id === zoneId) || DELIVERY_ZONES[0];

  useEffect(() => {
    async function loadUserSession() {
      if (!supabase) {
        setAuthLoading(false);
        return;
      }

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        setUser(user);

        if (user) {
          setEmail(user.email || '');
          await loadUserProfileData(user.id);
        }
      } catch (err) {
        console.warn('Checkout auth initialization notice:', err);
      } finally {
        setAuthLoading(false);
      }
    }

    loadUserSession();

    if (supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (_event, session) => {
        const currentUser = session?.user || null;
        setUser(currentUser);
        if (currentUser) {
          setEmail(currentUser.email || '');
          await loadUserProfileData(currentUser.id);
        } else {
          setPaymentMethod('paystack');
        }
      });
      return () => subscription.unsubscribe();
    }
  }, [setZoneId]);

  const getAccessToken = async (): Promise<string | null> => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || null;
  };

  const finalizeOrder = async (params: {
    reference: string;
    methodLabel: string;
    methodKey: 'paystack' | 'wallet';
    token: string | null;
  }) => {
    const orderPayload = {
      reference: params.reference,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      zoneId: selectedZone.id,
      zone: selectedZone.name,
      items: items.map((i) => ({
        id: i.product.id,
        name: i.product.name,
        size: i.product.size,
        qty: i.quantity,
        price: i.product.price,
      })),
      total,
      subtotal,
      deliveryFee,
      date: new Date().toISOString(),
      method: params.methodLabel,
      paymentMethod: params.methodKey,
    };

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.token) {
      headers.Authorization = `Bearer ${params.token}`;
    }

    const checkoutRes = await fetch('/api/checkout', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        reference: params.reference,
        orderData: orderPayload,
      }),
    });

    const checkoutData = await checkoutRes.json();
    if (!checkoutRes.ok || !checkoutData.success) {
      throw new Error(checkoutData.error || 'Order verification failed. Please contact support.');
    }

    const authoritativeOrder = {
      ...orderPayload,
      items: checkoutData.serverTotals?.items || orderPayload.items,
      subtotal: checkoutData.serverTotals?.subtotal ?? orderPayload.subtotal,
      deliveryFee: checkoutData.serverTotals?.deliveryFee ?? orderPayload.deliveryFee,
      total: checkoutData.serverTotals?.total ?? orderPayload.total,
    };

    sessionStorage.setItem('latest_order', JSON.stringify(authoritativeOrder));

    // Notify store admin using verified order reference
    fetch('/api/orders/notify-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: params.reference }),
    }).catch(() => {});

    invalidateStoreProductsCache();
    clearCart();
    router.push('/checkout/confirmation');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!name.trim() || !email.trim() || !phone.trim() || !address.trim()) {
      setErrorMessage('Please fill in all recipient and delivery details.');
      return;
    }

    if (!termsAccepted) {
      setErrorMessage('You must accept the terms & conditions before completing payment.');
      return;
    }

    if (items.length === 0) {
      setErrorMessage('Your basket is empty.');
      return;
    }

    if (paymentMethod === 'wallet' && !user) {
      setErrorMessage('Please sign in to pay with your Ladydee Wallet, or select Paystack.');
      openCheckoutAuth('signin');
      return;
    }

    setBusy(true);

    // Save address details to profile when logged in
    if (user && supabase) {
      try {
        await upsertUserProfile({
          id: user.id,
          full_name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          default_address: address.trim(),
          default_zone: selectedZone.name,
        });
      } catch (profileSaveErr) {
        console.warn('[Checkout]: Could not save profile for later:', profileSaveErr);
      }
    }

    const orderRef = 'LDM-' + Math.random().toString(36).substring(2, 9).toUpperCase();

    if (paymentMethod === 'wallet') {
      if (walletBalance < total) {
        setBusy(false);
        setErrorMessage(
          `Insufficient wallet balance (₦${walletBalance.toLocaleString()}). Your order total is ₦${total.toLocaleString()}. Please fund your wallet or select Paystack.`
        );
        return;
      }
      setBusy(false);
      setWalletPinError('');
      setWalletPinInput('');
      setWalletPinModalOpen(true);
      return;
    }

    openPaystackModal({
      email: email.trim(),
      amount: total,
      reference: orderRef,
      metadata: {
        customerName: name.trim(),
        phone: phone.trim(),
        zone: selectedZone.name,
        address: address.trim(),
      },
      onSuccess: async (resp) => {
        try {
          const token = await getAccessToken();
          await finalizeOrder({
            reference: resp.reference || orderRef,
            methodLabel: 'Paystack Online (Paid)',
            methodKey: 'paystack',
            token,
          });
        } catch (err: any) {
          setErrorMessage(err.message || 'Could not confirm order after payment.');
        } finally {
          setBusy(false);
        }
      },
      onClose: () => {
        setBusy(false);
      },
    });
  };

  const handleConfirmWalletPayment = async () => {
    if (!walletPinInput || walletPinInput.length !== 4) {
      setWalletPinError('Please enter your 4-digit security PIN.');
      return;
    }

    setWalletPinBusy(true);
    setWalletPinError('');

    const orderRef = 'LDM-WAL-' + Math.random().toString(36).substring(2, 9).toUpperCase();

    try {
      const token = await getAccessToken();
      if (!token) {
        setWalletPinError('Session expired. Please sign in again.');
        setWalletPinBusy(false);
        return;
      }

      const res = await fetch('/api/wallet/pay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pin: walletPinInput.trim(),
          amount: total,
          orderReference: orderRef,
          description: `Order payment for ${items.length} grocery items`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setWalletPinError(data.error || 'Wallet payment failed. Please check your PIN.');
        setWalletPinBusy(false);
        return;
      }

      setWalletPinModalOpen(false);
      await finalizeOrder({
        reference: orderRef,
        methodLabel: 'Ladydee Customer Wallet (Paid)',
        methodKey: 'wallet',
        token,
      });
    } catch (err: any) {
      setWalletPinError(err.message || 'Payment processing error');
    } finally {
      setWalletPinBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">Secure Checkout</h1>
        <p className="text-xs sm:text-sm text-brand-muted mt-1">
          Enter your delivery address in Lagos or nationwide, then pay securely online.
        </p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {!authLoading && !user && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <User className="w-4 h-4 text-brand-green shrink-0" />
                <span>
                  Checking out as a <strong>guest</strong>. Sign in to autofill your saved address, track orders, or use Ladydee Wallet.
                </span>
              </div>
              <button
                type="button"
                onClick={() => openCheckoutAuth('signin')}
                className="px-4 py-1.5 rounded-full bg-white border border-emerald-300 text-brand-green font-bold hover:bg-emerald-50 transition-colors shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </div>
          )}

          {!authLoading && user && (
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between text-xs text-emerald-900">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0" />
                <span>
                  Logged in as <strong>{user.email}</strong>. Details below are saved to your profile.
                </span>
              </div>
              <Link href="/account" className="font-bold text-brand-green hover:underline shrink-0 ml-2">
                Edit Profile
              </Link>
            </div>
          )}

          {/* Customer Details Form */}
          <div className="bg-white rounded-3xl border border-brand-line p-6 shadow-soft space-y-4">
            <h3 className="text-xs font-extrabold text-brand-ink uppercase tracking-wider">
              1. Recipient &amp; Delivery Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-brand-ink block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Chioma Adebayo"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-ink block mb-1">Phone Number (Calling/WhatsApp)</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="080 1234 5678"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-brand-ink block mb-1">Email Address (For Receipt)</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-brand-ink block mb-1">Street Address / Estate / Flat</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. House 4, Palmview Estate, Lekki"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-ink block mb-1">City / State</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-ink block mb-1">Delivery Zone</label>
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green cursor-pointer"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} ({z.fee === 0 ? 'FREE' : formatNaira(z.fee)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-brand-ink block mb-1">Delivery Instructions / Landmarks (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Call before coming, gate color is blue"
                  className="w-full px-3.5 py-2 rounded-xl border border-brand-line text-xs font-semibold outline-none bg-white text-brand-ink focus:border-brand-green"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-3xl border border-brand-line p-6 shadow-soft space-y-3">
            <h3 className="text-xs font-extrabold text-brand-ink uppercase tracking-wider">
              2. Select Payment Method
            </h3>

            <div className="space-y-3">
              <label
                className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${
                  paymentMethod === 'paystack'
                    ? 'border-brand-green bg-brand-green-soft text-brand-green-dark shadow-sm'
                    : 'border-brand-line bg-white hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === 'paystack'}
                    onChange={() => setPaymentMethod('paystack')}
                    className="accent-brand-green"
                  />
                  <div>
                    <span className="font-bold text-xs sm:text-sm block">Pay Online via Paystack</span>
                    <span className="text-[11px] text-brand-muted">Debit Card, Bank Transfer, USSD, OPay</span>
                  </div>
                </div>
                <CreditCard className="w-5 h-5 text-brand-green" />
              </label>

              <label
                className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                  !user
                    ? 'opacity-65 cursor-not-allowed border-brand-line bg-slate-50'
                    : paymentMethod === 'wallet'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm cursor-pointer ring-1 ring-emerald-500'
                    : 'border-brand-line bg-white hover:border-emerald-300 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payMethod"
                    disabled={!user}
                    checked={paymentMethod === 'wallet'}
                    onChange={() => setPaymentMethod('wallet')}
                    className="accent-brand-green"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm block">Pay with Ladydee Wallet</span>
                      {user && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                          Balance: ₦{walletBalance.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-brand-muted">
                      {!user ? (
                        'Sign in to pay using your Ladydee Wallet balance'
                      ) : walletBalance >= total ? (
                        <span className="text-emerald-700 font-semibold">Ready &bull; 4-Digit PIN required</span>
                      ) : (
                        <span className="text-amber-700 font-semibold">
                          Insufficient funds (Need ₦{(total - walletBalance).toLocaleString()} more &bull; Top up in Account)
                        </span>
                      )}
                    </span>
                  </div>
                </div>
                <Wallet className="w-5 h-5 text-emerald-700" />
              </label>
            </div>
          </div>

          <div className="p-4 bg-brand-cream rounded-2xl border border-brand-line-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-gray-700">
              <input
                type="checkbox"
                required
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 rounded text-brand-green focus:ring-brand-green accent-brand-green"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" className="text-brand-green font-bold underline" target="_blank">
                  Terms of Service
                </Link>
                , the{' '}
                <Link href="/privacy" className="text-brand-green font-bold underline" target="_blank">
                  Privacy Policy
                </Link>
                , and confirm I am <strong>18 years of age or older</strong>.
              </span>
            </label>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-28">
          <div className="bg-white rounded-3xl border border-brand-line p-6 shadow-soft space-y-4">
            <h3 className="text-xs font-extrabold text-brand-ink uppercase tracking-wider">
              Order Review ({count} Items)
            </h3>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {items.map((it) => (
                <div key={it.id} className="flex justify-between text-xs py-1.5 border-b border-brand-line-2">
                  <div className="truncate pr-2">
                    <span className="font-bold text-brand-ink block truncate">{it.product.name}</span>
                    <span className="text-[10px] text-brand-muted">
                      Qty: {it.quantity} &times; {formatNaira(it.product.price)}
                    </span>
                  </div>
                  <span className="font-bold text-brand-ink flex-shrink-0">
                    {formatNaira(it.product.price * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 space-y-2 text-xs">
              <div className="flex justify-between text-brand-muted">
                <span>Subtotal</span>
                <span className="font-bold text-brand-ink">{formatNaira(subtotal)}</span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>Delivery ({selectedZone.name})</span>
                <span className="font-bold text-brand-ink">
                  {deliveryFee === 0 ? <strong className="text-brand-green">FREE</strong> : formatNaira(deliveryFee)}
                </span>
              </div>
              <div className="pt-3 border-t border-brand-line-2 flex justify-between items-baseline text-base font-extrabold text-brand-ink">
                <span>Total Due</span>
                <span className="text-xl text-brand-green">{formatNaira(total)}</span>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-brand-coral-soft text-brand-coral text-xs rounded-xl font-medium">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || items.length === 0}
              className="w-full py-3.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-brand-green/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing Payment...</span>
                </>
              ) : paymentMethod === 'wallet' ? (
                <span>Pay {formatNaira(total)} from Wallet</span>
              ) : (
                <span>Pay {formatNaira(total)} via Paystack</span>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-brand-muted">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-green" />
              <span>Secured by Paystack &bull; Instant Confirmation</span>
            </div>
          </div>
        </div>
      </form>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
        onSuccess={handleAuthSuccess}
      />

      {walletPinModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enter Wallet Security PIN"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
        >
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-slate-100 relative space-y-5">
            <button
              type="button"
              onClick={() => setWalletPinModalOpen(false)}
              aria-label="Close PIN modal"
              className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">Enter 4-Digit Wallet PIN</h3>
              <p className="text-xs text-slate-500">
                Authorize deduction of <strong className="text-brand-green">{formatNaira(total)}</strong> from your Ladydee Wallet.
              </p>
            </div>

            <div className="space-y-4">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={walletPinInput}
                onChange={(e) => setWalletPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className="w-full text-center tracking-[1em] text-2xl font-extrabold py-3 px-4 rounded-2xl border-2 border-slate-200 focus:border-brand-green focus:ring-0 outline-none transition-all"
              />

              {walletPinError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-bold">
                  {walletPinError}
                </div>
              )}

              <button
                type="button"
                disabled={walletPinBusy || walletPinInput.length !== 4}
                onClick={handleConfirmWalletPayment}
                className="w-full py-3 rounded-2xl bg-brand-green hover:bg-brand-green-dark text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {walletPinBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying PIN…</span>
                  </>
                ) : (
                  <span>Confirm &amp; Deduct {formatNaira(total)}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setWalletPinModalOpen(false);
                  setWalletPinError('');
                }}
                className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
