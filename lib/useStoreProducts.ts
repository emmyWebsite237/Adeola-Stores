'use client';

import { useState, useEffect } from 'react';
import { PRODUCTS } from '@/data/products';
import { Product } from '@/types/product';

let cachedLiveProducts: Product[] | null = null;
let fetchPromise: Promise<Product[]> | null = null;

async function loadLiveCatalog(): Promise<Product[]> {
  if (cachedLiveProducts) return cachedLiveProducts;
  if (fetchPromise) return fetchPromise;

  fetchPromise = fetch('/api/products', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        cachedLiveProducts = data.products as Product[];
        return cachedLiveProducts;
      }
      return PRODUCTS;
    })
    .catch(() => PRODUCTS)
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
