import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Product } from '@/types/product';
import { CartItem } from '@/types/cart';
import { DELIVERY_ZONES } from '@/data/products';

interface CartState {
  items: CartItem[];
  wishlist: string[];
  zoneId: string;
  lastAdded: { name: string; quantity: number; ts: number } | null;

  // Cart Actions
  addItem: (product: Product, quantity?: number) => void;
  clearLastAdded: () => void;
  removeItem: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;

  // Wishlist Actions
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;

  // Zone Actions
  setZoneId: (zoneId: string) => void;

  // Computed / Getter methods
  getItemQuantity: (productId: string) => number;
  getSubtotal: () => number;
  getDeliveryFee: () => number;
  getFreeDeliveryThreshold: () => number;
  getFreeDeliveryGap: () => number;
  getTotal: () => number;
  getTotalCount: () => number;
}

const FREE_DELIVERY_THRESHOLD = 50000; // ₦50,000 across Lagos

function clampQuantity(qty: number, stock?: number): number {
  const maxAllowed = typeof stock === 'number' && stock > 0 ? Math.min(99, stock) : 99;
  return Math.max(0, Math.min(maxAllowed, Math.floor(qty)));
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      wishlist: [],
      zoneId: 'mainland',
      lastAdded: null,

      addItem: (product, quantity = 1) => {
        if (typeof product.stock === 'number' && product.stock <= 0) {
          return;
        }
        const { items } = get();
        const existing = items.find((it) => it.id === product.id);
        const now = Date.now();
        if (existing) {
          const nextQty = clampQuantity(existing.quantity + quantity, product.stock);
          const addedCount = Math.max(0, nextQty - existing.quantity);
          set({
            items: items.map((it) =>
              it.id === product.id ? { ...it, product, quantity: nextQty } : it
            ),
            lastAdded: addedCount > 0 ? { name: product.name, quantity: addedCount, ts: now } : get().lastAdded,
          });
        } else {
          const nextQty = clampQuantity(quantity, product.stock);
          if (nextQty <= 0) return;
          set({
            items: [...items, { id: product.id, product, quantity: nextQty }],
            lastAdded: { name: product.name, quantity: nextQty, ts: now },
          });
        }
      },

      clearLastAdded: () => set({ lastAdded: null }),

      removeItem: (productId) => {
        set({ items: get().items.filter((it) => it.id !== productId) });
      },

      setQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId);
          return;
        }
        set({
          items: get().items.map((it) => {
            if (it.id !== productId) return it;
            const nextQty = clampQuantity(quantity, it.product.stock);
            return { ...it, quantity: Math.max(1, nextQty) };
          }),
        });
      },

      clearCart: () => set({ items: [] }),

      toggleWishlist: (productId) => {
        const { wishlist } = get();
        const on = wishlist.includes(productId);
        set({
          wishlist: on
            ? wishlist.filter((id) => id !== productId)
            : [...wishlist, productId],
        });
      },

      isInWishlist: (productId) => get().wishlist.includes(productId),

      setZoneId: (zoneId) => set({ zoneId }),

      getItemQuantity: (productId) => {
        const item = get().items.find((it) => it.id === productId);
        return item ? item.quantity : 0;
      },

      getSubtotal: () => {
        return get().items.reduce((sum, it) => sum + it.product.price * it.quantity, 0);
      },

      getDeliveryFee: () => {
        const { zoneId } = get();
        const sub = get().getSubtotal();
        if (sub <= 0 || sub >= FREE_DELIVERY_THRESHOLD) return 0;
        const z = DELIVERY_ZONES.find((zn) => zn.id === zoneId) || DELIVERY_ZONES[0];
        return z.fee;
      },

      getFreeDeliveryThreshold: () => FREE_DELIVERY_THRESHOLD,

      getFreeDeliveryGap: () => {
        const sub = get().getSubtotal();
        return Math.max(0, FREE_DELIVERY_THRESHOLD - sub);
      },

      getTotal: () => {
        const sub = get().getSubtotal();
        const fee = get().getDeliveryFee();
        return Math.max(0, sub + fee);
      },

      getTotalCount: () => {
        return get().items.reduce((count, it) => count + it.quantity, 0);
      },
    }),
    {
      name: 'ladydee_cart_v1',
      partialize: (state) => ({
        items: state.items,
        wishlist: state.wishlist,
        zoneId: state.zoneId,
      }),
    }
  )
);
