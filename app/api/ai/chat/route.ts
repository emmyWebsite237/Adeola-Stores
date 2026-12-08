import { NextRequest, NextResponse } from 'next/server';
import { DELIVERY_ZONES } from '@/data/products';
import { RECIPES } from '@/data/recipes';
import { BUNDLE_PACKS, STUDENT_PACKS } from '@/data/bundles';
import { getServerCatalog } from '@/lib/catalog/serverCatalog';
import { Product } from '@/types/product';

export const dynamic = 'force-dynamic';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'how', 'much', 'does', 'cost', 'what', 'are',
  'you', 'have', 'sell', 'buy', 'can', 'need', 'want', 'some', 'any', 'price',
  'prices', 'please', 'tell', 'about', 'lagos', 'store', 'minimart', 'ladydee',
]);

function findRelevantProducts(query: string, catalog: Product[]): Product[] {
  const q = query.toLowerCase().trim();
  const words = q
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  if (words.length === 0) return [];

  const scored = catalog
    .map((p) => {
      const name = p.name.toLowerCase();
      const cat = p.category.toLowerCase();
      const short = (p.short || '').toLowerCase();
      const desc = (p.description || '').toLowerCase();
      let score = 0;

      if (name.includes(q)) score += 10;
      for (const w of words) {
        if (name.includes(w)) score += 5;
        else if (short.includes(w)) score += 3;
        else if (cat.includes(w)) score += 2;
        else if (desc.includes(w)) score += 1;
      }
      return { product: p, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 4).map((s) => s.product);
}

function buildLiveSystemInstruction(catalog: Product[]): string {
  const zonesSummary = DELIVERY_ZONES.map(
    (z) => `  - ${z.name} (${z.coverage}): ₦${z.fee.toLocaleString()} — ETA: ${z.eta}`
  ).join('\n');

  const catalogSummary = catalog
    .map(
      (p) =>
        `  - ${p.name} [${p.size}] — ₦${p.price.toLocaleString()} (${p.stock > 0 ? `In stock: ${p.stock}` : 'Out of stock'})`
    )
    .join('\n');

  const bundlesSummary = [
    ...BUNDLE_PACKS.map((b) => `  - ${b.name}: ₦${b.price.toLocaleString()} (${b.itemsCount} items)`),
    ...STUDENT_PACKS.map((s) => `  - ${s.name}: ₦${s.price.toLocaleString()} (${s.items.length} items)`),
  ].join('\n');

  const recipesSummary = RECIPES.map(
    (r) => `  - ${r.name} (slug: /cook/${r.slug}, ${r.cookTime}, serves ${r.servings})`
  ).join('\n');

  return `You are DeeBot, the helpful, accurate AI shopping concierge for "Ladydee Minimart Stores" in Lagos, Nigeria.

CRITICAL ACCURACY RULES:
1. Only quote prices, pack sizes, and stock statuses that appear in the LIVE CATALOG below. If an item is NOT in the catalog, clearly say you do not see it listed right now and offer to let them suggest it on /contact.
2. NEVER invent, mention, or promise discount codes, promo codes, or coupons—this store does not use coupon codes.
3. Keep answers warm, concise, and practical (Nigerian English is welcome when natural). Use Naira (₦) formatting.
4. No VAT surcharge is added at checkout; customers pay item prices plus delivery fee (or FREE delivery at ₦50,000+).

STORE POLICIES & INFO:
- Store Name: Ladydee Minimart Stores (Lagos, Nigeria)
- Operating Hours: Monday to Saturday, 7:30 AM – 7:00 PM (Closed Sundays)
- Same-Day Lagos Dispatch: Orders placed before 12:00 PM WAT (Mainland/Island); orders after 12:00 PM arrive next morning.
- Free Delivery: Orders ₦50,000 and above qualify for FREE delivery.
- Payment Methods:
  1. Paystack Online (Debit Cards, Bank Transfer, USSD, OPay). Guest checkout & signed-in checkout are both supported.
  2. Ladydee Customer Wallet (Signed-in users can fund via Paystack, set a 4-digit PIN in /account, and pay at checkout).
  3. Pay on Delivery is NOT currently offered.
- Referrals: Signed-in customers can share their referral link from /account; when a friend signs up and completes their first Paystack order, the referrer earns ₦100 in their Ladydee Wallet.

DELIVERY ZONES & FEES:
${zonesSummary}

COOK TONIGHT RECIPES (1-Tap Ingredient Bundles):
${recipesSummary}

HOUSEHOLD & STUDENT BUNDLES:
${bundlesSummary}

LIVE STORE CATALOG (${catalog.length} items):
${catalogSummary}`;
}

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json();

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    if (message.length > 1000) {
      return NextResponse.json({ error: 'Message is too long (max 1000 chars).' }, { status: 400 });
    }

    const catalog = await getServerCatalog();
    const matchedProducts = findRelevantProducts(message, catalog);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          reply: null,
          isLiveAI: false,
          reason: 'NO_API_KEY',
          matchedProducts: matchedProducts.slice(0, 3),
        },
        { status: 200 }
      );
    }

    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
    if (Array.isArray(history)) {
      for (const h of history.slice(-6)) {
        if (h?.sender === 'user' && typeof h.text === 'string') {
          contents.push({ role: 'user', parts: [{ text: h.text.slice(0, 1000) }] });
        } else if (h?.sender === 'bot' && typeof h.text === 'string') {
          contents.push({ role: 'model', parts: [{ text: h.text.slice(0, 1000) }] });
        }
      }
    }
    contents.push({ role: 'user', parts: [{ text: message.trim() }] });

    const systemInstruction = buildLiveSystemInstruction(catalog);
    const apiUrl =
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

    const geminiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 500,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error('[Gemini API Error]:', errText);
      return NextResponse.json(
        {
          reply: null,
          isLiveAI: false,
          reason: 'API_ERROR',
          matchedProducts: matchedProducts.slice(0, 3),
        },
        { status: 200 }
      );
    }

    const geminiData = await geminiRes.json();
    const botReply =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;

    if (!botReply) {
      return NextResponse.json(
        {
          reply: null,
          isLiveAI: false,
          reason: 'EMPTY_RESPONSE',
          matchedProducts: matchedProducts.slice(0, 3),
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      reply: botReply,
      isLiveAI: true,
      matchedProducts: matchedProducts.slice(0, 3),
    });
  } catch (error: any) {
    console.error('[AI Chat Route Error]:', error);
    return NextResponse.json(
      { reply: null, isLiveAI: false, reason: error.message },
      { status: 200 }
    );
  }
}
