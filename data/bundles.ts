export interface BundlePack {
  id: string;
  name: string;
  tagline: string;
  price: number;
  itemsCount: number;
  badge: string;
  image: string;
  idealFor: string;
  items: {
    name: string;
    size: string;
    qty: number;
  }[];
}

export interface StudentPack {
  id: string;
  name: string;
  tagline: string;
  price: number;
  badge: string;
  items: { name: string; size: string }[];
  accentColor: string;
}

export const BUNDLE_PACKS: BundlePack[] = [
  {
    id: 'monthly-family-staples',
    name: 'Ladydee Monthly Family Feast Kit',
    tagline: 'Complete household pantry restock for families of 3–6. All monthly staples in one delivery.',
    price: 68500,
    itemsCount: 8,
    badge: 'Family Value Pack',
    image: '/images/shop-interior.jpg',
    idealFor: 'Families of 3–6 people',
    items: [
      { name: 'Long Grain Parboiled Rice', size: '10kg Bag', qty: 1 },
      { name: 'Pure Vegetable Oil', size: '3L Canister', qty: 1 },
      { name: 'Golden Penny Spaghetti', size: 'Pack of 5', qty: 1 },
      { name: 'Indomie Onion Chicken', size: 'Carton of 40', qty: 1 },
      { name: 'Knorr Seasoning Cubes', size: 'Pack of 50', qty: 1 },
      { name: 'Gino Tomato Paste', size: 'Pack of 6', qty: 1 },
      { name: 'Peak Milk Refill Pouch', size: '850g Pouch', qty: 1 },
      { name: 'Dangote Refined Sugar', size: '1kg Pack', qty: 1 },
    ],
  },
  {
    id: 'student-campus-survival',
    name: 'Student & Youth Survival Bundle',
    tagline: 'Fast cooking, high yield, and pocket-friendly groceries for campus and single living.',
    price: 24500,
    itemsCount: 5,
    badge: 'Popular for Campus',
    image: '/images/products/super-pack-indomie-carton.webp',
    idealFor: 'Students & Single Professionals',
    items: [
      { name: 'Indomie Hungryman Noodles', size: 'Carton of 24', qty: 1 },
      { name: 'Checkers Custard Powder', size: '1kg Refill', qty: 1 },
      { name: 'Peak Full Cream Milk', size: 'Refill Pack', qty: 1 },
      { name: 'Golden Penny Spaghetti', size: '3 Packs', qty: 1 },
      { name: 'Golden Morn Cereal', size: 'Big Pack', qty: 1 },
    ],
  },
  {
    id: 'weekend-soup-stew-pot',
    name: 'Weekend Soup & Stew Master Pack',
    tagline: 'All core pantry condiments, oils, and spices needed to cook 2 large pots of stew and soup.',
    price: 36000,
    itemsCount: 6,
    badge: 'Weekend Cooking',
    image: '/images/products/kings-pure-vegetable-oil.webp',
    idealFor: 'Weekend Cooking & Meal Prep',
    items: [
      { name: 'Kings Pure Vegetable Cooking Oil', size: '2 Litres', qty: 1 },
      { name: 'Gino Party Jollof & Pepper Paste', size: 'Combo Pack', qty: 1 },
      { name: 'Knorr Chicken Stock Cubes', size: 'Pack of 50', qty: 1 },
      { name: 'Titus Sardines in Oil', size: '2 Tins', qty: 1 },
      { name: 'Exeter Corned Beef', size: '1 Tin (340g)', qty: 1 },
      { name: 'Ducros Curry, Thyme & Bay Leaves', size: 'Spice Trio', qty: 1 },
    ],
  },
];

export const STUDENT_PACKS: StudentPack[] = [
  {
    id: 'student-campus-survival',
    name: 'Student & Youth Campus Survival Pack',
    tagline: 'The ultimate monthly dorm restock. Fast cooking, high yield, and easy to store without refrigeration.',
    price: 24500,
    badge: 'Campus #1 Pick',
    accentColor: 'from-amber-500 to-emerald-600',
    items: [
      { name: 'Indomie Hungryman Noodles', size: 'Carton of 24' },
      { name: 'Checkers Custard Powder', size: '1kg Refill Pouch' },
      { name: 'Peak Full Cream Milk Refill', size: 'Standard Pack' },
      { name: 'Golden Penny Spaghetti', size: '3 Packs' },
      { name: 'Golden Morn Cereal', size: 'Big Pack' },
    ],
  },
  {
    id: 'student-quick-noodles-protein',
    name: 'Hostel Quick Noodles & Protein Booster',
    tagline: 'When lectures run late and you need dinner ready in 8 minutes flat with real protein.',
    price: 15200,
    badge: 'Quick 8-Min Meals',
    accentColor: 'from-orange-500 to-amber-600',
    items: [
      { name: 'Indomie Super Pack Onion Chicken', size: 'Carton of 40' },
      { name: 'Titus Sardines in Vegetable Oil', size: '4 Cans' },
      { name: 'Gino Pepper & Onion Paste', size: 'Pack of 5' },
    ],
  },
  {
    id: 'student-breakfast-fuel',
    name: 'Dorm Breakfast & Midnight Study Fuel',
    tagline: 'Power through 8:00 AM classes and late-night study sessions without skipping breakfast.',
    price: 12500,
    badge: 'Exam Study Fuel',
    accentColor: 'from-emerald-600 to-teal-700',
    items: [
      { name: 'Milo Chocolate Malt Energy Drink', size: 'Medium Tin' },
      { name: 'Peak Full Cream Milk Powder', size: 'Refill Pack' },
      { name: 'Kellogg’s Cornflakes', size: 'Roll Pack' },
      { name: 'St. Louis Sugar Cubes', size: '1 Box' },
    ],
  },
  {
    id: 'student-mini-pantry-starter',
    name: 'Single Hosteler Mini-Pantry Starter Kit',
    tagline: 'Real homemade Jollof and white rice & stew without spending a fortune at open markets.',
    price: 18900,
    badge: 'Cook Like Home',
    accentColor: 'from-teal-600 to-emerald-800',
    items: [
      { name: 'My Choice Long-Grain Parboiled Rice', size: '5kg Handy Bag' },
      { name: 'Kings Pure Vegetable Cooking Oil', size: '1.5 Litres' },
      { name: 'Gino Concentrated Tomato Paste', size: 'Pack of 10' },
      { name: 'Knorr Chicken Seasoning Cubes', size: 'Pack of 50' },
    ],
  },
];
