'use client';

import { useState, useEffect } from 'react';
import { ChefHat, Sparkles, MessageSquarePlus, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { RECIPES } from '@/data/recipes';
import { Recipe } from '@/types/recipe';
import RecipeCard from '@/components/recipe/RecipeCard';

export default function CookTonightPage() {
  const [recipes, setRecipes] = useState<Recipe[]>(RECIPES);

  useEffect(() => {
    fetch('/api/recipes', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.recipes) && data.recipes.length > 0) {
          setRecipes(data.recipes);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="bg-gradient-to-r from-brand-green via-brand-green-dark to-brand-green rounded-3xl p-6 sm:p-10 text-white shadow-card relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold backdrop-blur-sm">
            <ChefHat className="w-4 h-4 text-brand-amber" />
            <span>Recipe-to-Cart Experience</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Cook Tonight, Stress-Free
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
            Every authentic Nigerian meal comes with its full ingredient checklist matched directly to our store inventory. Uncheck items you already have in your kitchen, and click once to drop the rest in your basket!
          </p>
        </div>

        <div className="absolute -right-10 -bottom-10 opacity-10">
          <ChefHat className="w-64 h-64" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
        {recipes.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>

      <div className="bg-gradient-to-br from-emerald-50 via-white to-amber-50/40 rounded-3xl border-2 border-emerald-200/80 p-6 sm:p-10 shadow-soft flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-brand-green" />
            <span>Community Kitchen</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Want a custom recipe or Nigerian food combo?
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl leading-relaxed">
            Tell us your favorite meal or family recipe! Our team will source the ingredients and publish it as a one-click bundle right here.
          </p>
        </div>

        <Link
          href="/suggestions"
          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-800 via-brand-green to-teal-800 hover:brightness-110 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-900/20 whitespace-nowrap transition-all hover:scale-[1.02]"
        >
          <MessageSquarePlus className="w-4 h-4 text-amber-300" />
          <span>Suggest a Combo / Recipe</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
