export interface Category {
  slug: string;
  name: string;
  description: string;
  image: string;
  alt: string;
  diet: "veg" | "non-veg" | "both";
  badge?: string;
}

export const categories: Category[] = [
  {
    slug: "fresh-fruit-bowls",
    name: "Fresh Fruit Bowls",
    description: "Seasonal fruit, cut to order and packed the moment you buy it.",
    image: "/images/cat-fruit-bowls.jpg",
    alt: "Two flat-lay bowls of freshly cut fruit and vegetable salad on a table",
    diet: "veg",
    badge: "Bestseller",
  },
  {
    slug: "custom-fruit-bowls",
    name: "Custom Fruit Bowls",
    description: "Choose every fruit, topping and portion — built exactly your way.",
    image: "/images/cat-custom-bowls.jpg",
    alt: "Strawberry smoothie bowl topped with dried fruit and sprouted buckwheat",
    diet: "veg",
    badge: "Build your own",
  },
  {
    slug: "vegetarian-salads",
    name: "Vegetarian Salads",
    description: "Leafy greens, crunchy vegetables and wholesome house dressings.",
    image: "/images/cat-veg-salads.jpg",
    alt: "Caprese salad with sliced tomato, basil and olives in a white bowl",
    diet: "veg",
  },
  {
    slug: "non-vegetarian-salads",
    name: "Non-Vegetarian Salads",
    description: "Grilled chicken, eggs and lean protein tossed through fresh greens.",
    image: "/images/cat-nonveg-salads.jpg",
    alt: "Sliced grilled meat and vegetable salad served on a white plate",
    diet: "non-veg",
  },
  {
    slug: "healthy-meals",
    name: "Healthy Meals",
    description: "Balanced plates for lunch and dinner that never feel like a compromise.",
    image: "/images/cat-healthy-meals.jpg",
    alt: "Healthy bowl with salmon, rice, avocado and vegetables in a glass bowl",
    diet: "both",
  },
  {
    slug: "protein-rich-foods",
    name: "Protein-Rich Foods",
    description: "High-protein bowls and sides designed to keep you fuller for longer.",
    image: "/images/cat-protein-foods.jpg",
    alt: "Bowl of chicken, lettuce, carrots and dressing on a wooden table",
    diet: "both",
    badge: "High protein",
  },
  {
    slug: "fresh-juices-drinks",
    name: "Fresh Juices & Drinks",
    description: "Cold-pressed juices, detox blends and refreshing healthy drinks.",
    image: "/images/cat-juices-drinks.jpg",
    alt: "Tall glass of fresh orange juice with a straw on a wooden table",
    diet: "veg",
  },
  {
    slug: "healthy-snacks-addons",
    name: "Healthy Snacks & Add-ons",
    description: "Nuts, seeds, extra paneer, boiled eggs and dressings to round off your plate.",
    image: "/images/cat-snacks-addons.jpg",
    alt: "Five small bowls filled with assorted nuts, seeds and healthy add-ons",
    diet: "both",
  },
];

export const getCategory = (slug?: string) => categories.find((c) => c.slug === slug);
