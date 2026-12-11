import Link from 'next/link';
import { ArrowRight, ChefHat, ShieldCheck, Truck } from 'lucide-react';
import { RECIPES } from '@/data/recipes';
import { BUNDLE_PACKS } from '@/data/bundles';
import { PRODUCTS, DELIVERY_ZONES } from '@/data/products';
import RecipeCard from '@/components/recipe/RecipeCard';
import BrevoNewsletter from '@/components/ui/BrevoNewsletter';
import HomeCategoryAisles from '@/components/home/HomeCategoryAisles';
import DeliveryZoneEstimator from '@/components/home/DeliveryZoneEstimator';
import HomeProductSections from '@/components/home/HomeProductSections';
import { formatNaira } from '@/lib/utils';

export default function HomePage() {
  return (
    <div className="space-y-12 sm:space-y-16">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#edf9f0] via-[#f7faf8] to-[#fafbf9] py-12 sm:py-20 border-b border-brand-line-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Copy */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#c1e7cb] text-brand-green text-xs font-bold shadow-sm">
                <Truck className="w-4 h-4 text-brand-amber" />
                <span>Same-Day Market Delivery Across Lagos</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-ink tracking-tight leading-[1.15]">
                Your market run, <br />
                <span className="text-brand-green italic font-serif">done in minutes.</span>
              </h1>

              <p className="text-sm sm:text-base text-brand-muted max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Rice by the bag, noodles, milk, pure vegetable oil, canned foods and baby essentials — all sealed, fairly priced, and brought straight to your door across Nigeria.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                <Link
                  href="/shop"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white font-bold text-sm shadow-md shadow-brand-green/25 transition-all text-center"
                >
                  Start Shopping
                </Link>
                <Link
                  href="/cook"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white hover:bg-brand-green-soft border border-brand-line text-brand-ink font-bold text-sm transition-all flex items-center justify-center gap-2"
                >
                  <ChefHat className="w-4 h-4 text-brand-green" />
                  <span>Cook Tonight (Recipes)</span>
                </Link>
              </div>

              {/* Stats Bar */}
              <div className="pt-6 border-t border-brand-line-2 flex items-center justify-center lg:justify-start gap-8 text-left">
                <div>
                  <span className="font-extrabold text-xl sm:text-2xl text-brand-ink block">{PRODUCTS.length}+</span>
                  <span className="text-xs text-brand-muted font-medium">Original Staples</span>
                </div>
                <div className="h-8 w-px bg-brand-line" />
                <div>
                  <span className="font-extrabold text-xl sm:text-2xl text-brand-ink block">{DELIVERY_ZONES.length}</span>
                  <span className="text-xs text-brand-muted font-medium">Delivery Zones</span>
                </div>
                <div className="h-8 w-px bg-brand-line" />
                <div>
                  <span className="font-extrabold text-xl sm:text-2xl text-brand-green block">₦50,000</span>
                  <span className="text-xs text-brand-muted font-medium">Free Delivery</span>
                </div>
              </div>
            </div>

            {/* Hero Artwork: Real Storefront & Stocked Interior */}
            <div className="lg:col-span-5 relative flex justify-center">
              <div className="relative w-full max-w-md aspect-square rounded-3xl overflow-hidden shadow-2xl border-4 border-white">
                <img
                  src="/images/shop-exterior.jpg"
                  alt="Ladydee Minimart Storefront in Lagos"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 p-2.5 rounded-2xl bg-white/92 backdrop-blur-md border border-white/40 shadow-lg flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-brand-green-soft text-brand-green flex items-center justify-center font-bold">
                    <Truck className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-brand-ink block leading-tight">Free Lagos Delivery</span>
                    <span className="text-[9px] text-brand-muted">Orders over ₦50,000</span>
                  </div>
                </div>

                {/* Inset card showing inside shelves */}
                <div className="absolute bottom-3 left-3 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-white shadow-xl">
                  <img
                    src="/images/shop-interior.jpg"
                    alt="Stocked inside shelves at Ladydee Minimart"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 inset-x-1 text-center bg-black/65 text-white text-[8px] font-bold py-0.5 rounded-md">
                    Inside Store
                  </span>
                </div>

                <div className="absolute bottom-3 right-3 p-2.5 rounded-2xl bg-white/92 backdrop-blur-md border border-white/40 shadow-lg flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-brand-amber-soft text-brand-amber-dark flex items-center justify-center font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-brand-ink block leading-tight">Sealed &amp; Fresh</span>
                    <span className="text-[9px] text-brand-muted">Checked before dispatch</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1.5 SHOP BY SUPERMARKET AISLE */}
      <HomeCategoryAisles />

      {/* 2. THE KILLER FEATURE: "COOK TONIGHT" (RECIPE-TO-CART HUB) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-green-soft text-brand-green text-xs font-bold mb-2">
              <ChefHat className="w-3.5 h-3.5" />
              <span>Nigerian Recipe-to-Cart Feature</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-ink tracking-tight">
              What are we cooking today?
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-1">
              Pick a dish. Check what you already have at home, and add all remaining fresh ingredients into your basket in one tap!
            </p>
          </div>
          <Link
            href="/cook"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-brand-green hover:underline flex-shrink-0"
          >
            <span>See All Recipes</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {RECIPES.slice(0, 2).map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      </section>

      {/* 3. EXTRA PLATE: "HOUSEHOLD BUNDLES & MARKET PACKS" */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-brand-ink via-[#16291f] to-brand-ink rounded-3xl p-6 sm:p-10 text-white shadow-card">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-extrabold tracking-wider uppercase text-brand-amber block mb-1">
                Value Bundles &amp; Packs
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Save Big with Ladydee Packs
              </h2>
              <p className="text-xs sm:text-sm text-gray-300 mt-1 max-w-xl">
                Curated monthly and weekend pantry packs assembled from our Lagos warehouse for easy household restocking.
              </p>
            </div>
            <Link
              href="/bundles"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-amber text-brand-ink text-xs font-bold hover:bg-brand-amber/90 transition-all flex-shrink-0"
            >
              <span>Explore All Bundles</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BUNDLE_PACKS.map((bundle) => (
              <div
                key={bundle.id}
                className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/15 flex flex-col justify-between hover:bg-white/15 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-brand-coral text-white text-[10px] font-extrabold uppercase">
                      {bundle.badge}
                    </span>
                    <span className="text-[11px] text-gray-300 font-medium">
                      {bundle.itemsCount} Items
                    </span>
                  </div>

                  <h3 className="font-extrabold text-base text-white mb-1.5 leading-snug">
                    {bundle.name}
                  </h3>
                  <p className="text-xs text-gray-300 leading-relaxed mb-4">
                    {bundle.tagline}
                  </p>

                  <div className="space-y-1.5 border-t border-white/10 pt-3 mb-4">
                    {bundle.items.slice(0, 3).map((it, idx) => (
                      <p key={idx} className="text-xs text-gray-300 flex items-center justify-between">
                        <span>• {it.name}</span>
                        <span className="text-brand-amber text-[11px]">{it.size}</span>
                      </p>
                    ))}
                    {bundle.items.length > 3 && (
                      <p className="text-[11px] text-gray-400 italic">
                        + {bundle.items.length - 3} more pantry staples
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-lg font-extrabold text-brand-amber block leading-none">
                      {formatNaira(bundle.price)}
                    </span>
                    <span className="text-[10px] text-gray-300">
                      {bundle.itemsCount}-item pack
                    </span>
                  </div>
                  <Link
                    href="/bundles"
                    className="px-4 py-2 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold transition-colors"
                  >
                    View Pack
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 & 5. FLASH DEALS & POPULAR EVERYDAY GROCERIES (Live Catalog Synced) */}
      <HomeProductSections />

      {/* 5.5 DELIVERY ZONES & TRUSTED BRANDS */}
      <DeliveryZoneEstimator />

      {/* 6. BREVO NEWSLETTER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <BrevoNewsletter />
      </section>
    </div>
  );
}
