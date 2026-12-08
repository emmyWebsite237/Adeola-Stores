'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Heart,
  ShoppingBag,
  ShieldCheck,
  Truck,
  RefreshCw,
  Plus,
  Minus,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  ThumbsUp,
  MessageSquare,
  Send,
  ChevronDown,
  ArrowLeft,
} from 'lucide-react';
import { formatNaira, generateWhatsAppLink } from '@/lib/utils';
import { useCartStore } from '@/lib/store/useCartStore';
import { useStoreProducts } from '@/lib/useStoreProducts';
import { useSiteSettings } from '@/lib/useSiteSettings';
import { BUNDLE_PACKS, STUDENT_PACKS } from '@/data/bundles';
import { useProductFeedbackSummary, getOrCreateVisitorKey } from '@/lib/useProductFeedback';
import { supabase, isSupabaseConfigured } from '@/lib/db/supabase';
import { Product } from '@/types/product';
import ProductCard from '@/components/product/ProductCard';

interface ProductComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id as string;

  const { products, loading: productsLoading } = useStoreProducts();
  const { settings } = useSiteSettings();

  const product = useMemo<Product | null>(() => {
    const found = products.find((p) => p.id === productId);
    if (found) return found;

    // Resolve bundle-* items from BUNDLE_PACKS / STUDENT_PACKS
    if (productId?.startsWith('bundle-')) {
      const slug = productId.slice('bundle-'.length);
      const b = BUNDLE_PACKS.find((x) => x.id === slug);
      if (b) {
        return {
          id: productId,
          name: b.name,
          category: 'household-bundles',
          price: b.price,
          size: `${b.items.length}-Item Bundle Pack`,
          image: b.image || '/images/shop-interior.jpg',
          rating: 4.9,
          reviewCount: 0,
          stock: 50,
          short: b.tagline,
          description: b.tagline,
          features: b.items.map((it) => `${it.name} — ${it.size}`),
          specs: { 'Pack Contents': `${b.items.length} items`, 'Ideal For': b.idealFor },
        };
      }
      const s = STUDENT_PACKS.find((x) => x.id === slug);
      if (s) {
        return {
          id: productId,
          name: s.name,
          category: 'student-campus-deals',
          price: s.price,
          size: `${s.items.length}-Item Campus Pack`,
          image: '/images/products/super-pack-indomie-carton.webp',
          rating: 4.9,
          reviewCount: 0,
          stock: 50,
          short: s.tagline,
          description: s.tagline,
          features: s.items.map((it) => `${it.name} — ${it.size}`),
          specs: { 'Pack Contents': `${s.items.length} items` },
        };
      }
    }

    return null;
  }, [products, productId]);

  const { addItem, toggleWishlist, isInWishlist } = useCartStore();
  const { likeCount, likedByMe, toggleLike, updateSummaryFromDetail } =
    useProductFeedbackSummary(product?.id || productId || '');

  const [qty, setQty] = useState<number>(1);
  const [added, setAdded] = useState<boolean>(false);

  const [comments, setComments] = useState<ProductComment[]>([]);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [showAllComments, setShowAllComments] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;
    supabase.auth.getUser().then(({ data }) => {
      const u = data?.user;
      if (u) {
        setCurrentUserId(u.id);
        const fallbackName =
          u.user_metadata?.username ||
          u.user_metadata?.full_name ||
          u.email?.split('@')[0] ||
          '';
        if (fallbackName) setCommentAuthor((prev) => prev || fallbackName);
      }
    });
  }, []);

  useEffect(() => {
    if (!product) return;
    const voterKey = getOrCreateVisitorKey();
    fetch(
      `/api/products/feedback?productId=${encodeURIComponent(product.id)}&voterKey=${encodeURIComponent(voterKey)}`,
      { cache: 'no-store' }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.comments)) {
          setComments(data.comments);
          updateSummaryFromDetail({
            likeCount: Number(data.likeCount || 0),
            commentCount: data.comments.length,
            likedByMe: Boolean(data.likedByMe),
          });
        }
      })
      .catch(() => {});
  }, [product?.id]);

  if (!product) {
    if (productsLoading) {
      return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center text-xs font-bold text-brand-muted">
          Loading product details...
        </div>
      );
    }

    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-brand-ink">Product Not Found</h1>
        <p className="text-xs sm:text-sm text-brand-muted">
          We couldn&apos;t find the item you&apos;re looking for. It may have been updated or removed.
        </p>
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-green text-white text-xs font-bold hover:bg-brand-green-dark transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Browse All Groceries</span>
        </Link>
      </div>
    );
  }

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean) return;
    setPostingComment(true);
    setCommentError(null);
    try {
      const res = await fetch('/api/products/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_comment',
          productId: product.id,
          author: commentAuthor.trim() || 'Ladydee Shopper',
          userId: currentUserId,
          text: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentError(data.error || 'Could not post comment.');
      } else if (Array.isArray(data.comments)) {
        setComments(data.comments);
        setCommentText('');
        updateSummaryFromDetail({ commentCount: data.comments.length });
      }
    } catch {
      setCommentError('Network error posting comment.');
    } finally {
      setPostingComment(false);
    }
  };

  const isWished = isInWishlist(product.id);
  const isOutOfStock = product.stock <= 0;
  const maxQty = product.stock > 0 ? Math.min(99, product.stock) : 1;

  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem(product, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addItem(product, qty);
    router.push('/checkout');
  };

  const cleanWa = (settings.whatsapp || settings.phone || '').replace(/[^0-9]/g, '');
  const whatsappMessage = `Hello Ladydee Minimart, I would like to order: ${product.name} (${product.size}) - ${formatNaira(product.price * qty)} (Qty: ${qty})`;
  const waLink = cleanWa ? generateWhatsAppLink(cleanWa, whatsappMessage) : null;

  const displayedComments = showAllComments ? comments : comments.slice(0, 3);
  const specEntries = Object.entries(product.specs || {});

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <nav className="flex items-center gap-2 text-xs text-brand-muted">
        <Link href="/" className="hover:text-brand-green">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-brand-green">Shop</Link>
        <span>/</span>
        <span className="text-brand-ink font-bold truncate max-w-xs">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 bg-white rounded-3xl border border-brand-line p-8 flex items-center justify-center relative aspect-square shadow-soft">
          <img
            src={product.image}
            alt={product.name}
            className="max-h-full max-w-full object-contain"
          />
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label="Wishlist toggle"
            title={isWished ? 'Saved in Wishlist' : 'Save to Wishlist'}
            className={`absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center border transition-all ${
              isWished
                ? 'bg-brand-coral text-white border-brand-coral'
                : 'bg-white text-brand-muted hover:text-brand-coral border-brand-line'
            }`}
          >
            <Heart className={`w-5 h-5 ${isWished ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div>
            <span className="text-xs font-bold text-brand-green uppercase tracking-wider block mb-1">
              {product.category.replace(/-/g, ' ')}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink leading-tight">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-brand-muted mt-2">
              <span className="font-semibold text-brand-ink">{product.size}</span>
              <span>·</span>
              {isOutOfStock ? (
                <span className="text-brand-coral font-bold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Out of Stock
                </span>
              ) : (
                <span className="text-brand-green font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  In Stock ({product.stock} available)
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-brand-line-2">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-brand-green">
                {formatNaira(product.price)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLike}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                  likedByMe
                    ? 'bg-emerald-100 border-emerald-300 text-brand-green'
                    : 'bg-white border-brand-line text-slate-600 hover:border-brand-green hover:text-brand-green'
                }`}
              >
                <ThumbsUp className={`w-3.5 h-3.5 ${likedByMe ? 'fill-current' : ''}`} />
                <span>{likedByMe ? 'Liked' : 'Like'} ({likeCount})</span>
              </button>
              <a
                href="#comments"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-white border border-brand-line text-slate-600 hover:text-brand-ink"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{comments.length}</span>
              </a>
            </div>
          </div>

          <p className="text-sm text-brand-muted leading-relaxed">
            {product.description}
          </p>

          {(product.features?.length > 0 || specEntries.length > 0) && (
            <div className="bg-[#fbfcfb] rounded-2xl border border-brand-line-2 p-4 space-y-2 text-xs">
              {product.features?.length > 0 && (
                <ul className="space-y-1 text-slate-700 list-disc list-inside">
                  {product.features.map((feat, i) => (
                    <li key={i}>{feat}</li>
                  ))}
                </ul>
              )}
              {specEntries.length > 0 && (
                <div className="pt-2 border-t border-brand-line-2 grid grid-cols-2 gap-2">
                  {specEntries.map(([k, v]) => (
                    <div key={k}>
                      <span className="text-brand-muted">{k}: </span>
                      <span className="font-bold text-brand-ink">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-4 pt-1">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold text-brand-ink">Quantity:</span>
              <div className="inline-flex items-center bg-[#f4f6f4] rounded-full border border-brand-line h-10 px-1">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-brand-ink hover:bg-white disabled:opacity-40"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4 stroke-[2.5]" />
                </button>
                <span className="w-10 text-center text-sm font-extrabold">{qty}</span>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQty(Math.min(maxQty, qty + 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-brand-ink hover:bg-white disabled:opacity-40"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isOutOfStock}
                className={`py-3.5 px-6 rounded-full font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                  added
                    ? 'bg-brand-amber text-brand-ink'
                    : 'bg-brand-green hover:bg-brand-green-dark text-white shadow-brand-green/20'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isOutOfStock ? 'Out of Stock' : added ? 'Added to Cart!' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                disabled={isOutOfStock}
                className="py-3.5 px-6 rounded-full font-bold text-sm bg-white hover:bg-brand-green-soft text-brand-ink border border-brand-line transition-all text-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Buy Now (Checkout)
              </button>
            </div>

            {waLink && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-6 rounded-full font-bold text-xs bg-[#25D366]/10 text-[#128C7E] hover:bg-[#25D366]/20 border border-[#25D366]/30 flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Order on WhatsApp directly</span>
              </a>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-5 border-t border-brand-line-2 text-xs text-brand-muted">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-brand-green" />
              <span>Free delivery on orders over ₦50,000</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand-amber" />
              <span>100% Sealed &amp; Quality Checked</span>
            </div>
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-brand-green" />
              <span>48-Hour Replacement on damaged goods</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-500" />
              <span>Instant Paystack &amp; Wallet Checkout</span>
            </div>
          </div>
        </div>
      </div>

      {/* Comments Section */}
      <section id="comments" className="bg-white rounded-3xl border border-brand-line p-5 sm:p-6 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-line-2 pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-brand-green" />
            <h2 className="font-extrabold text-sm sm:text-base text-brand-ink">
              Shopper Comments &amp; Reactions ({comments.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={toggleLike}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
              likedByMe
                ? 'bg-emerald-100 text-brand-green'
                : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-brand-green'
            }`}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${likedByMe ? 'fill-current' : ''}`} />
            <span>{likeCount} {likeCount === 1 ? 'Like' : 'Likes'}</span>
          </button>
        </div>

        <form onSubmit={handlePostComment} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={commentAuthor}
            onChange={(e) => setCommentAuthor(e.target.value)}
            placeholder="Your name (optional)"
            className="sm:w-44 px-3 py-2 rounded-xl border border-brand-line bg-[#fbfcfb] text-xs font-semibold text-brand-ink outline-none focus:border-brand-green"
          />
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a quick comment or review about this product..."
              maxLength={400}
              className="flex-1 px-3.5 py-2 rounded-xl border border-brand-line bg-[#fbfcfb] text-xs font-medium text-brand-ink outline-none focus:border-brand-green focus:bg-white"
            />
            <button
              type="submit"
              disabled={postingComment || !commentText.trim()}
              className="px-4 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{postingComment ? 'Posting...' : 'Post'}</span>
            </button>
          </div>
        </form>

        {commentError && (
          <p className="text-[11px] font-bold text-red-600">{commentError}</p>
        )}

        {comments.length === 0 ? (
          <p className="text-xs text-brand-muted py-2">
            No comments yet. Be the first shopper to leave a reaction or comment!
          </p>
        ) : (
          <div className="divide-y divide-brand-line-2">
            {displayedComments.map((cmt) => (
              <div key={cmt.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <span className="font-extrabold text-brand-ink mr-2">{cmt.author}</span>
                  <span className="text-slate-600 break-words">{cmt.text}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
                  {new Date(cmt.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}

        {comments.length > 3 && (
          <button
            type="button"
            onClick={() => setShowAllComments((prev) => !prev)}
            className="text-xs font-bold text-brand-green hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{showAllComments ? 'Show fewer comments' : `View all ${comments.length} comments`}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAllComments ? 'rotate-180' : ''}`} />
          </button>
        )}
      </section>

      {relatedProducts.length > 0 && (
        <section className="pt-8 border-t border-brand-line-2">
          <h2 className="text-xl sm:text-2xl font-extrabold text-brand-ink mb-6">
            Frequently Bought Together in this Aisle
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
