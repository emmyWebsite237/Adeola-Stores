import { NextResponse } from 'next/server';
import { RECIPES } from '@/data/recipes';
import { Recipe } from '@/types/recipe';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ recipes: RECIPES, source: 'static' });
  }

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/store_recipes?select=*&order=created_at.desc`,
      {
        headers: supabaseServiceHeaders(),
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      return NextResponse.json({ recipes: RECIPES, source: 'static' });
    }

    const dbRows = await res.json();
    if (!Array.isArray(dbRows) || dbRows.length === 0) {
      return NextResponse.json({ recipes: RECIPES, source: 'static' });
    }

    const dbMap = new Map<string, Recipe>();
    for (const row of dbRows) {
      if (!row?.id || !row?.name) continue;
      dbMap.set(row.id, {
        id: row.id,
        slug: row.slug || row.id,
        name: row.name,
        headline: row.headline || '',
        image: row.image || '/images/shop-interior.jpg',
        prepTime: row.prep_time || '15 mins',
        cookTime: row.cook_time || '30 mins',
        servings: Number(row.servings || 4),
        difficulty: (row.difficulty as Recipe['difficulty']) || 'Medium',
        category: row.category || 'Nigerian Classics',
        description: row.description || '',
        instructions: Array.isArray(row.instructions) ? row.instructions : [],
        ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
      });
    }

    // Merge DB overrides with static recipes, then append DB-only recipes
    const merged: Recipe[] = RECIPES.map((base) => {
      const override = dbMap.get(base.id);
      if (override) {
        dbMap.delete(base.id);
        return override;
      }
      return base;
    });

    for (const extra of dbMap.values()) {
      merged.unshift(extra);
    }

    return NextResponse.json({ recipes: merged, source: 'live' });
  } catch {
    return NextResponse.json({ recipes: RECIPES, source: 'fallback' });
  }
}
