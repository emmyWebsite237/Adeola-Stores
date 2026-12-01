'use client';

import { useState, useEffect, useCallback } from 'react';

export interface FeedbackSummaryItem {
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}

let cachedSummary: Record<string, FeedbackSummaryItem> | null = null;
let summaryPromise: Promise<Record<string, FeedbackSummaryItem>> | null = null;
const listeners = new Set<(map: Record<string, FeedbackSummaryItem>) => void>();

export function getOrCreateVisitorKey(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let vid = localStorage.getItem('ladydee_visitor_id');
    if (!vid) {
      vid = 'vis_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      localStorage.setItem('ladydee_visitor_id', vid);
    }
    return vid;
  } catch {
    return 'guest_browser';
  }
}

function broadcast(nextMap: Record<string, FeedbackSummaryItem>) {
  cachedSummary = nextMap;
  listeners.forEach((fn) => fn(nextMap));
}

async function fetchFeedbackSummary(): Promise<Record<string, FeedbackSummaryItem>> {
  if (cachedSummary) return cachedSummary;
  if (summaryPromise) return summaryPromise;

  const voterKey = getOrCreateVisitorKey();
  summaryPromise = fetch(`/api/products/feedback?voterKey=${encodeURIComponent(voterKey)}`, {
    cache: 'no-store',
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const map = (data?.summary || {}) as Record<string, FeedbackSummaryItem>;
      broadcast(map);
      return map;
    })
    .catch(() => ({}))
    .finally(() => {
      summaryPromise = null;
    });

  return summaryPromise;
}

export function useProductFeedbackSummary(productId: string) {
  const [summary, setSummary] = useState<FeedbackSummaryItem>(
    cachedSummary?.[productId] || { likeCount: 0, commentCount: 0, likedByMe: false }
  );

  useEffect(() => {
    let active = true;
    const listener = (map: Record<string, FeedbackSummaryItem>) => {
      if (active) {
        setSummary(map[productId] || { likeCount: 0, commentCount: 0, likedByMe: false });
      }
    };
    listeners.add(listener);

    fetchFeedbackSummary().then((map) => {
      if (active && map[productId]) {
        setSummary(map[productId]);
      }
    });

    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, [productId]);

  const toggleLike = useCallback(async () => {
    const voterKey = getOrCreateVisitorKey();
    const prev = cachedSummary?.[productId] || { likeCount: 0, commentCount: 0, likedByMe: false };

    // Optimistic update
    const optimistic: FeedbackSummaryItem = {
      ...prev,
      likedByMe: !prev.likedByMe,
      likeCount: Math.max(0, prev.likeCount + (prev.likedByMe ? -1 : 1)),
    };
    broadcast({ ...(cachedSummary || {}), [productId]: optimistic });

    try {
      const res = await fetch('/api/products/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_like',
          productId,
          voterKey,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        broadcast({
          ...(cachedSummary || {}),
          [productId]: {
            likeCount: Number(data.likeCount ?? optimistic.likeCount),
            likedByMe: Boolean(data.likedByMe),
            commentCount: Number(data.commentCount ?? optimistic.commentCount),
          },
        });
      }
    } catch {}
  }, [productId]);

  const updateSummaryFromDetail = useCallback(
    (patch: Partial<FeedbackSummaryItem>) => {
      const prev = cachedSummary?.[productId] || { likeCount: 0, commentCount: 0, likedByMe: false };
      broadcast({ ...(cachedSummary || {}), [productId]: { ...prev, ...patch } });
    },
    [productId]
  );

  return { ...summary, toggleLike, updateSummaryFromDetail };
}
