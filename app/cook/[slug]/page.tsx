'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { RECIPES } from '@/data/recipes';
import { Recipe } from '@/types/recipe';
import RecipeCard from '@/components/recipe/RecipeCard';

export default function RecipeDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const [recipes, setRecipes] = useState<Recipe[]>(RECIPES);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/recipes', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.recipes) && data.recipes.length > 0) {
          setRecipes(data.recipes);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const recipe = recipes.find((r) => r.slug === slug || r.id === slug);

  if (!recipe) {
    if (!loaded) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-20 text-center text-xs font-bold text-brand-muted">
          Loading recipe...
        </div>
      );
    }

    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-brand-ink">Recipe Not Found</h1>
        <p className="text-xs text-brand-muted">
          We couldn&apos;t find that recipe. Explore all our Nigerian Recipe-to-Cart bundles below.
        </p>
        <Link
          href="/cook"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-green text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>View All Recipes</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <Link
        href="/cook"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-muted hover:text-brand-green"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Cook Tonight</span>
      </Link>

      <RecipeCard recipe={recipe} />
    </div>
  );
}
