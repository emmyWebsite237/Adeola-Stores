import { NextResponse } from 'next/server';
import { getSettingJson, getSettingsByPrefix, setSettingJson } from '@/lib/db/serverAdmin';

export const dynamic = 'force-dynamic';

export interface ProductComment {
  id: string;
  author: string;
  userId?: string;
  text: string;
  createdAt: string;
}

export interface ProductFeedbackData {
  likedBy: string[]; // array of voter keys (userId or anonymous browser visitorId)
  comments: ProductComment[];
}

const PREFIX = 'product_feedback_';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('productId');
    const voterKey = searchParams.get('voterKey') || '';

    if (productId) {
      const data = await getSettingJson<ProductFeedbackData>(`${PREFIX}${productId}`, {
        likedBy: [],
        comments: [],
      });
      return NextResponse.json({
        productId,
        likeCount: data.likedBy.length,
        likedByMe: voterKey ? data.likedBy.includes(voterKey) : false,
        comments: data.comments,
      });
    }

    // Summary mode across all products (used on cards)
    const rows = await getSettingsByPrefix<ProductFeedbackData>(PREFIX);
    const summary: Record<string, { likeCount: number; commentCount: number; likedByMe: boolean }> = {};

    for (const row of rows) {
      const pid = row.key.slice(PREFIX.length);
      const likedBy = Array.isArray(row.value?.likedBy) ? row.value.likedBy : [];
      const comments = Array.isArray(row.value?.comments) ? row.value.comments : [];
      summary[pid] = {
        likeCount: likedBy.length,
        commentCount: comments.length,
        likedByMe: voterKey ? likedBy.includes(voterKey) : false,
      };
    }

    return NextResponse.json({ summary });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, productId, voterKey, author, userId, text } = body;

    if (!productId || !action) {
      return NextResponse.json({ error: 'productId and action are required' }, { status: 400 });
    }

    const key = `${PREFIX}${productId}`;
    const current = await getSettingJson<ProductFeedbackData>(key, {
      likedBy: [],
      comments: [],
    });

    if (action === 'toggle_like') {
      if (!voterKey) {
        return NextResponse.json({ error: 'voterKey is required' }, { status: 400 });
      }
      const exists = current.likedBy.includes(voterKey);
      const nextLikedBy = exists
        ? current.likedBy.filter((v) => v !== voterKey)
        : [...current.likedBy, voterKey];

      const updated: ProductFeedbackData = {
        ...current,
        likedBy: nextLikedBy,
      };

      await setSettingJson(key, updated, voterKey);

      return NextResponse.json({
        success: true,
        likeCount: nextLikedBy.length,
        likedByMe: !exists,
        commentCount: current.comments.length,
      });
    }

    if (action === 'add_comment') {
      const cleanText = String(text || '').trim();
      if (!cleanText) {
        return NextResponse.json({ error: 'Comment cannot be empty' }, { status: 400 });
      }
      if (cleanText.length > 400) {
        return NextResponse.json({ error: 'Comment must be 400 characters or fewer' }, { status: 400 });
      }

      const newComment: ProductComment = {
        id: 'cmt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        author: String(author || 'Ladydee Shopper').trim().slice(0, 40) || 'Ladydee Shopper',
        userId: userId || undefined,
        text: cleanText,
        createdAt: new Date().toISOString(),
      };

      const nextComments = [newComment, ...current.comments].slice(0, 100);
      const updated: ProductFeedbackData = {
        ...current,
        comments: nextComments,
      };

      await setSettingJson(key, updated, userId || 'customer');

      return NextResponse.json({
        success: true,
        comment: newComment,
        comments: nextComments,
        likeCount: current.likedBy.length,
      });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
