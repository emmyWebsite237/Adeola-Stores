'use client';

import { useState, useEffect } from 'react';
import { PRODUCTS } from '@/data/products';
import { Product } from '@/types/product';

let cachedLiveProducts: Product[] | null = null;
let lastFetchedAt = 0;
let fetchPromise: Promise<Product[]> | null = null;

const CACHE_TTL_MS = 60 * 1000; // 1 minute

export function invalidateStoreProductsCache() {
  cachedLiveProducts = null;
  lastFetchedAt = 0;
}

async function loadLiveCatalog(force = false): Promise<Product[]> {
  const isFresh = cachedLiveProducts && Date.now() - lastFetchedAt < CACHE_TTL_MS;
  if (!force && isFresh && cachedLiveProducts) return cachedLiveProducts;
  if (fetchPromise) return fetchPromise;

  fetchPromise = fetch('/api/products', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        cachedLiveProducts = data.products as Product[];
        lastFetchedAt = Date.now();
        return cachedLiveProducts;
      }
      return PRODUCTS;
    })
    .catch(() => cachedLiveProducts || PRODUCTS)
    .finally(() => {
      fetchPromise = null;
    });

  return fetchPromise;
}

export function useStoreProducts() {
  const [products, setProducts] = useState<Product[]>(cachedLiveProducts || PRODUCTS);
  const [loading, setLoading] = useState<boolean>(!cachedLiveProducts);

  useEffect(() => {
    let active = true;
    loadLiveCatalog().then((live) => {
      if (active) {
        setProducts(live);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { products, loading };
}
