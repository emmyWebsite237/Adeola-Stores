'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Bot, ChevronRight, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useStoreProducts } from '@/lib/useStoreProducts';
import { useSiteSettings } from '@/lib/useSiteSettings';
import { DELIVERY_ZONES } from '@/data/products';
import { RECIPES } from '@/data/recipes';
import { BUNDLE_PACKS, STUDENT_PACKS } from '@/data/bundles';
import { formatNaira } from '@/lib/utils';
import { Product } from '@/types/product';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  quickLink?: { text: string; href: string };
  matchedProducts?: Product[];
  suggestedPrompts?: string[];
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'how', 'much', 'does', 'cost', 'what', 'are',
  'you', 'have', 'sell', 'buy', 'can', 'need', 'want', 'some', 'any', 'price',
  'prices', 'please', 'tell', 'about', 'lagos', 'store', 'minimart', 'ladydee',
  'available', 'in', 'is', 'do', 'get', 'me', 'a', 'an', 'of', 'to', 'on',
]);

function scoreCatalogMatches(query: string, products: Product[]): Product[] {
  const q = query.toLowerCase().trim();
  const words = q
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  if (words.length === 0) return [];

  return products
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
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.product);
}

export default function AIAssistantWidget() {
  const { products } = useStoreProducts();
  const { settings } = useSiteSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [dockSide, setDockSide] = useState<'left' | 'right'>('right');
  const [isDragging, setIsDragging] = useState(false);
  const [dragCurrentX, setDragCurrentX] = useState<number | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    currentX: number;
    hasDragged: boolean;
  }>({
    startX: 0,
    startY: 0,
    currentX: 0,
    hasDragged: false,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Hello! I am DeeBot, your Ladydee Minimart shopping concierge. Ask me for live product prices, recipe ingredient lists, delivery zone rates, or wallet instructions.',
      timestamp: 'Just now',
      suggestedPrompts: [
        'How much is rice?',
        'Jollof rice ingredients',
        'Lagos delivery fees & timeline',
        'How does Ladydee Wallet work?',
      ],
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const savedSide = localStorage.getItem('deebot_dock') as 'left' | 'right' | null;
      if (savedSide === 'left' || savedSide === 'right') {
        setDockSide(savedSide);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen]);

  const handleStartDrag = (clientX: number, clientY: number) => {
    dragRef.current = {
      startX: clientX,
      startY: clientY,
      currentX: clientX,
      hasDragged: false,
    };
  };

  const handleMoveDrag = useCallback((clientX: number, clientY: number) => {
    const { startX, startY } = dragRef.current;
    if (Math.hypot(clientX - startX, clientY - startY) > 8 || dragRef.current.hasDragged) {
      dragRef.current.hasDragged = true;
      dragRef.current.currentX = clientX;
      setIsDragging(true);
      setDragCurrentX(clientX);
    }
  }, []);

  const handleEndDrag = () => {
    if (dragRef.current.hasDragged && typeof window !== 'undefined') {
      const mid = window.innerWidth / 2;
      const newSide: 'left' | 'right' = dragRef.current.currentX < mid ? 'left' : 'right';
      setDockSide(newSide);
      try {
        localStorage.setItem('deebot_dock', newSide);
      } catch {}
    } else {
      setIsOpen((prev) => !prev);
    }
    setIsDragging(false);
    setDragCurrentX(null);
    dragRef.current.hasDragged = false;
  };

  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    handleStartDrag(e.clientX, e.clientY);

    const onMouseMove = (moveEvt: MouseEvent) => handleMoveDrag(moveEvt.clientX, moveEvt.clientY);
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      handleEndDrag();
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      handleStartDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      handleMoveDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const onTouchEnd = () => handleEndDrag();

  const generateLocalResponse = (
    query: string
  ): Omit<ChatMessage, 'id' | 'timestamp' | 'sender'> => {
    const q = query.toLowerCase().trim();

    // 1. Greetings & small talk
    if (
      /\b(how far|wetin dey|bawo|kedu|e kaaro|e kaasan|e kale|hello|hi|hey|yo|sup|good morning|good afternoon|good evening|good day)\b/i.test(
        q
      )
    ) {
      return {
        text: `Welcome to Ladydee Minimart! I can check live item prices, suggest Nigerian recipes, explain Lagos delivery zones, or help with your wallet and orders. What would you like to shop for today?`,
        quickLink: { text: 'Browse All Groceries', href: '/shop' },
        suggestedPrompts: [
          'How much is rice?',
          'Jollof rice ingredients',
          'Lagos delivery fees & timeline',
        ],
      };
    }

    if (/\b(thank you|thanks|well done|welldone|daalu|ese|nagode|awesome|great)\b/i.test(q)) {
      return {
        text: `You're very welcome! Let me know anytime you want to check prices, recipes, or delivery details.`,
        quickLink: { text: 'Continue Shopping', href: '/shop' },
        suggestedPrompts: ['View household bundles', 'Track my order'],
      };
    }

    if (/\b(hungry|what should i cook|what can i cook|meal idea|dinner idea|lunch idea)\b/i.test(q)) {
      const topRecipes = RECIPES.slice(0, 3)
        .map((r, idx) => `${idx + 1}. **${r.name}** (${r.cookTime}, serves ${r.servings})`)
        .join('\n');
      return {
        text: `Here are popular Nigerian meals you can assemble in one tap:\n\n${topRecipes}`,
        quickLink: { text: 'Explore Cook Tonight Recipes', href: '/cook' },
        suggestedPrompts: ['Jollof rice ingredients', 'Indomie & Sardine recipe', 'Fried rice recipe'],
      };
    }

    // 2. Recipes
    const matchedRecipe = RECIPES.find((r) => {
      const name = r.name.toLowerCase();
      const headline = r.headline.toLowerCase();
      return (
        q.includes(r.slug) ||
        name.includes(q) ||
        q.split(/\s+/).some((w) => w.length > 3 && (name.includes(w) || headline.includes(w)))
      );
    });

    if (
      matchedRecipe ||
      /\b(cook|recipe|prepare|jollof|fried rice|custard|spaghetti)\b/i.test(q)
    ) {
      if (matchedRecipe) {
        const ingredientsList = matchedRecipe.ingredients
          .slice(0, 5)
          .map((i) => `• ${i.name} (${i.amount})`)
          .join('\n');
        return {
          text: `**${matchedRecipe.name}**\n${matchedRecipe.headline}\n\n**Key Ingredients:**\n${ingredientsList}`,
          quickLink: { text: 'Open Full Recipe & 1-Tap Cart', href: `/cook/${matchedRecipe.slug}` },
          suggestedPrompts: ['Lagos delivery fees & timeline', 'View household bundles'],
        };
      }
      return {
        text: `Check out our **Cook Tonight** hub—uncheck items you already have at home and add all remaining ingredients to your basket in one tap.`,
        quickLink: { text: 'Explore Cook Tonight', href: '/cook' },
        suggestedPrompts: ['Jollof rice ingredients', 'Party fried rice recipe'],
      };
    }

    // 3. Bundles & Student packs
    if (/\b(bundle|pack|student|campus|hostel|family kit|feast)\b/i.test(q)) {
      const bundleList = [...BUNDLE_PACKS, ...STUDENT_PACKS.slice(0, 2)]
        .map((b) => `• **${b.name}** — ${formatNaira(b.price)}`)
        .join('\n');
      return {
        text: `Here are our curated Household & Student Packs:\n\n${bundleList}`,
        quickLink: {
          text: q.includes('student') || q.includes('campus') || q.includes('hostel')
            ? 'View Student Campus Packs'
            : 'Explore Household Bundles',
          href: q.includes('student') || q.includes('campus') || q.includes('hostel')
            ? '/student'
            : '/bundles',
        },
        suggestedPrompts: ['Lagos delivery fees & timeline', 'How does Ladydee Wallet work?'],
      };
    }

    // 4. Delivery zones & fees (synced with DELIVERY_ZONES)
    if (/\b(delivery|deliver|shipping|dispatch|lagos|mainland|island|ikeja|lekki|abuja|pickup|how long)\b/i.test(q)) {
      const zoneLines = DELIVERY_ZONES.map(
        (z) => `• **${z.name}:** ${z.fee === 0 ? 'FREE' : formatNaira(z.fee)} (${z.eta})`
      ).join('\n');
      return {
        text: `**Delivery Zones & Rates:**\n\n${zoneLines}\n\n• **Same-Day Dispatch:** Orders placed before 12:00 PM WAT (Mainland & Island).\n• **Free Delivery:** Orders **₦50,000+** automatically qualify for free delivery.`,
        quickLink: { text: 'View Delivery Terms', href: '/terms' },
        suggestedPrompts: ['How does Ladydee Wallet work?', 'Browse groceries'],
      };
    }

    // 5. Wallet & Paystack payments
    if (/\b(wallet|pin|deposit|fund|balance|top ?up|paystack|payment|pay on delivery|pod|cash on delivery)\b/i.test(q)) {
      return {
        text: `**Payment Options at Ladydee Minimart:**\n\n1. **Paystack Online:** Pay as a guest or signed-in shopper with Debit Card, Bank Transfer, USSD, or OPay.\n2. **Ladydee Wallet:** Signed-in shoppers can top up via Paystack, set a 4-digit PIN in Account, and pay in 1 click.\n3. **Pay on Delivery:** Not currently offered—all orders are settled online prior to dispatch.`,
        quickLink: { text: 'Go to Account & Wallet', href: '/account' },
        suggestedPrompts: ['Lagos delivery fees & timeline', 'Track my order'],
      };
    }

    // 6. Track order & returns
    if (/\b(track|order status|return|refund|damaged|replace)\b/i.test(q)) {
      const isReturn = /\b(return|refund|damaged|replace)\b/i.test(q);
      return {
        text: isReturn
          ? `We offer a **48-hour replacement/refund policy** for damaged or wrong packaged items (and doorstep inspection on delivery). View full steps on our Return Policy page.`
          : `You can track your live order status and view line-by-line receipts inside your **Account** dashboard.`,
        quickLink: {
          text: isReturn ? 'View Return & Refund Policy' : 'Track Orders in Account',
          href: isReturn ? '/returns' : '/account',
        },
        suggestedPrompts: ['Contact customer support', 'Lagos delivery fees & timeline'],
      };
    }

    // 7. Store hours & contact (synced with useSiteSettings)
    if (/\b(contact|phone|whatsapp|call|open|hours|closing|location|address|support)\b/i.test(q)) {
      return {
        text: `**Ladydee Minimart Store:**\n\n• **Address:** ${settings.address}\n• **Phone / WhatsApp:** ${settings.phone}\n• **Email:** ${settings.email}\n• **Hours:** Monday – Saturday, 7:30 AM – 7:00 PM (Closed Sundays)`,
        quickLink: { text: 'Open Contact & Suggestions Desk', href: '/contact' },
        suggestedPrompts: ['Browse groceries', 'Lagos delivery fees & timeline'],
      };
    }

    // 8. Live catalog search
    const matched = scoreCatalogMatches(query, products);
    if (matched.length > 0) {
      const summary = matched
        .map(
          (p) =>
            `• **${p.name}** (${p.size}) — ${formatNaira(p.price)}${p.stock <= 0 ? ' [Out of stock]' : ''}`
        )
        .join('\n');
      return {
        text: `Here is what I found in our live catalog for "${query}":\n\n${summary}`,
        matchedProducts: matched,
        quickLink: {
          text: 'Search in Shop',
          href: `/shop?q=${encodeURIComponent(query)}`,
        },
        suggestedPrompts: ['Lagos delivery fees & timeline', 'How does Ladydee Wallet work?'],
      };
    }

    return {
      text: `I couldn't find an exact match for "${query}" in our current catalog. Try searching by product name (e.g. rice, oil, milk, noodles, diapers), or suggest an item for us to stock!`,
      quickLink: { text: 'Browse All Groceries', href: '/shop' },
      suggestedPrompts: [
        'How much is rice?',
        'Lagos delivery fees & timeline',
        'View household bundles',
      ],
    };
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query) return;

    const userMsg: ChatMessage = {
      id: 'usr-' + Date.now(),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          history: messages.slice(-4).map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.isLiveAI && data.reply) {
          setMessages((prev) => [
            ...prev,
            {
              id: 'bot-' + Date.now(),
              sender: 'bot',
              text: data.reply,
              matchedProducts: Array.isArray(data.matchedProducts) ? data.matchedProducts : undefined,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              suggestedPrompts: [
                'Lagos delivery fees & timeline',
                'View household bundles',
                'How does Ladydee Wallet work?',
              ],
            },
          ]);
          setIsTyping(false);
          return;
        }
      }
    } catch {}

    setTimeout(() => {
      const localResult = generateLocalResponse(query);
      setMessages((prev) => [
        ...prev,
        {
          id: 'bot-' + Date.now(),
          sender: 'bot',
          ...localResult,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setIsTyping(false);
    }, 250);
  };

  if (!mounted) return null;

  return (
    <>
      {!isOpen && (
        <div
          style={{
            position: 'fixed',
            bottom: '84px',
            ...(isDragging && dragCurrentX !== null && typeof window !== 'undefined'
              ? {
                  left: `${Math.max(12, Math.min(window.innerWidth - 68, dragCurrentX - 28))}px`,
                  right: 'auto',
                }
              : dockSide === 'left'
              ? { left: '16px', right: 'auto' }
              : { right: '16px', left: 'auto' }),
            zIndex: 49,
            touchAction: 'none',
            transition: isDragging
              ? 'none'
              : 'left 0.35s cubic-bezier(0.18, 0.89, 0.32, 1.28), right 0.35s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
          }}
          className="select-none cursor-pointer"
          onMouseDown={onMouseDown}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <button
            type="button"
            aria-label="Open DeeBot AI Assistant"
            className="relative w-14 h-14 min-w-[56px] min-h-[56px] rounded-full aspect-square shrink-0 bg-gradient-to-tr from-emerald-800 via-emerald-600 to-teal-700 text-white shadow-2xl shadow-emerald-950/40 border-2 border-emerald-300 hover:scale-110 active:scale-95 transition-transform flex items-center justify-center group focus:outline-none focus:ring-4 focus:ring-emerald-400/40"
          >
            <span className="absolute top-0 right-0 flex h-3.5 w-3.5 pointer-events-none">
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-400 border-2 border-white shadow-xs" />
            </span>
            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center pointer-events-none">
              <Bot className="w-5 h-5 text-white drop-shadow-sm transition-transform group-hover:scale-110" />
            </div>
          </button>
        </div>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="DeeBot AI Shopping Assistant"
          style={{ [dockSide]: '16px' }}
          className={`fixed bottom-4 sm:bottom-6 z-50 w-[94vw] sm:w-[400px] max-h-[85vh] h-[550px] bg-white rounded-3xl shadow-2xl border-2 border-emerald-200 flex flex-col overflow-hidden animate-bounceModal ${
            dockSide === 'left' ? 'left-3 sm:left-4' : 'right-3 sm:right-4'
          }`}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#14532d] to-[#166534] p-3.5 sm:p-4 text-white flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center border border-white/30 shadow-inner">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm tracking-tight text-white">DeeBot Assistant</h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[9px] font-black uppercase tracking-wider shadow-sm">
                    Live Catalog
                  </span>
                </div>
                <p className="text-[11px] text-emerald-200 font-medium">
                  Ladydee Minimart Concierge
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setMessages([
                    {
                      id: 'welcome-' + Date.now(),
                      sender: 'bot',
                      text: 'Conversation reset! What groceries or recipe ingredients can I help you find today?',
                      timestamp: 'Just now',
                      suggestedPrompts: [
                        'How much is rice?',
                        'Jollof rice ingredients',
                        'Lagos delivery fees & timeline',
                      ],
                    },
                  ]);
                }}
                title="Restart chat"
                aria-label="Restart chat"
                className="p-1.5 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition-colors"
                aria-label="Close assistant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Category Chips */}
          <div className="px-3 py-2 bg-emerald-50/80 border-b border-emerald-100 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px]">
            <button
              type="button"
              onClick={() => handleSend('How much is rice?')}
              className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 font-bold whitespace-nowrap hover:bg-emerald-100/70 transition-colors shadow-2xs"
            >
              Price of Rice
            </button>
            <button
              type="button"
              onClick={() => handleSend('Jollof rice ingredients')}
              className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 font-bold whitespace-nowrap hover:bg-emerald-100/70 transition-colors shadow-2xs"
            >
              Jollof Recipe
            </button>
            <button
              type="button"
              onClick={() => handleSend('Lagos delivery fees & timeline')}
              className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 font-bold whitespace-nowrap hover:bg-emerald-100/70 transition-colors shadow-2xs"
            >
              Delivery Rates
            </button>
            <button
              type="button"
              onClick={() => handleSend('How does Ladydee Wallet work?')}
              className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 font-bold whitespace-nowrap hover:bg-emerald-100/70 transition-colors shadow-2xs"
            >
              Wallet &amp; PIN
            </button>
            <button
              type="button"
              onClick={() => handleSend('Show me household bundles')}
              className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 font-bold whitespace-nowrap hover:bg-emerald-100/70 transition-colors shadow-2xs"
            >
              Bundles
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#fbfdfb] text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-3.5 leading-relaxed whitespace-pre-line shadow-xs ${
                    m.sender === 'user'
                      ? 'bg-brand-green text-white rounded-tr-none shadow-emerald-900/10'
                      : 'bg-white border border-emerald-100 text-slate-800 rounded-tl-none'
                  }`}
                >
                  <p className="font-normal">{m.text}</p>

                  {m.matchedProducts && m.matchedProducts.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-emerald-100 pt-2.5">
                      {m.matchedProducts.map((p) => (
                        <Link
                          key={p.id}
                          href={`/product/${p.id}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-emerald-50/60 hover:bg-emerald-100/60 border border-emerald-200/60 transition-colors group"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                              <img
                                src={p.image}
                                alt={p.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-slate-900 truncate group-hover:text-emerald-800">
                                {p.name}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {p.size} {p.stock <= 0 ? '• Out of stock' : ''}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[11px] font-extrabold text-brand-green">
                              {formatNaira(p.price)}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {m.quickLink && (
                    <div className="mt-2.5 pt-2 border-t border-emerald-100/70">
                      <Link
                        href={m.quickLink.href}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1.5 font-bold text-emerald-800 hover:text-emerald-950 bg-emerald-100/60 hover:bg-emerald-100 px-3 py-1.5 rounded-lg text-[11px] transition-colors"
                      >
                        <span>{m.quickLink.text}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>

                {m.suggestedPrompts && m.suggestedPrompts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[88%]">
                    {m.suggestedPrompts.map((prmt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSend(prmt)}
                        className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100/70 border border-emerald-200 rounded-full px-2.5 py-0.5 transition-colors cursor-pointer text-left"
                      >
                        {prmt}
                      </button>
                    ))}
                  </div>
                )}

                <span className="text-[9px] text-slate-400 mt-1 px-1">{m.timestamp}</span>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-1.5 p-3 rounded-2xl bg-white border border-emerald-100 w-24 text-slate-400 shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.4s]" />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-emerald-100 flex items-center gap-2 shadow-inner"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about prices, recipes, or delivery..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-green focus:bg-white transition-all"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2.5 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white disabled:opacity-40 transition-all cursor-pointer shadow-sm active:scale-95"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
