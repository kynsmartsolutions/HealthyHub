import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv() {
  const values = {};
  for (const file of [".env", ".env.local"]) {
    const fullPath = path.join(root, file);
    if (!fs.existsSync(fullPath)) continue;
    for (const line of fs.readFileSync(fullPath, "utf8").split(/\r?\n/)) {
      const match = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (!match) continue;
      let value = match[2];
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      values[match[1]] = value;
    }
  }
  return values;
}

const env = { ...loadEnv(), ...process.env };
const supabaseUrl = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
const anonKey =
  env.VITE_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.SUPABASE_ANON_KEY;
const adminEmail = env.ADMIN_EMAIL;
const adminPassword = env.ADMIN_PASSWORD;

if (!supabaseUrl || !anonKey || !adminEmail || !adminPassword) {
  throw new Error("Supabase URL, anon key, ADMIN_EMAIL and ADMIN_PASSWORD are required.");
}

const supabase = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const categories = [
  ["Fresh Fruit & Fruit Bowls", "fruit-bowls", "Seasonal fruit and fruit bowls cut fresh to order.", "/images/cat-fruit-bowls.jpg", 1],
  ["Healthy Food & Meals", "healthy-food-meals", "Balanced meals made with fresh, wholesome ingredients.", "/images/cat-healthy-meals.jpg", 2],
  ["Vegetarian Food", "vegetarian-food", "Vegetarian bowls, salads and meals prepared to order.", "/images/cat-veg-salads.jpg", 3],
  ["Non-Vegetarian Food", "non-vegetarian-food", "Lean chicken, egg and protein-forward non-vegetarian dishes.", "/images/cat-nonveg-salads.jpg", 4],
  ["Salads", "salads", "Crisp greens, vegetables and house dressings.", "/images/cat-veg-salads.jpg", 5],
  ["Protein Food", "protein-foods", "High-protein bowls and meals built for lasting energy.", "/images/cat-protein-foods.jpg", 6],
  ["Fresh Juice & Beverages", "juices", "Cold-pressed juices, smoothies and refreshing drinks.", "/images/cat-juices-drinks.jpg", 7],
  ["Healthy Snacks", "healthy-snacks", "Nuts, seeds, snack boxes and wholesome add-ons.", "/images/cat-snacks-addons.jpg", 8],
  ["Custom Food & Bowls", "custom-food-bowls", "Build-your-own bowls with your preferred ingredients.", "/images/cat-custom-bowls.jpg", 9],
];

const shops = [
  {
    slug: "fresh-bowl-studio",
    name: "Fresh Bowl Studio",
    category: "Fresh Fruit & Fruit Bowls",
    ownerEmail: "demo.fresh-bowl@healthyhub.demo",
    ownerName: "Ananya Rao",
    phone: "+91 90000 00001",
    description: "Seasonal fruit bowls, smoothie bowls and fresh-cut fruit boxes prepared after you order.",
    image: "cat-fruit-bowls.jpg",
    latitude: 12.9042,
    longitude: 78.368,
    rating: 4.9,
    prep: 18,
    minOrder: 99,
    radius: 6,
  },
  {
    slug: "healthy-meals-kitchen",
    name: "Healthy Meals Kitchen",
    category: "Healthy Food & Meals",
    ownerEmail: "demo.healthy-meals@healthyhub.demo",
    ownerName: "Vikram Shetty",
    phone: "+91 90000 00002",
    description: "Balanced lunch and dinner plates with whole grains, vegetables and clean protein.",
    image: "cat-healthy-meals.jpg",
    latitude: 12.9018,
    longitude: 78.3645,
    rating: 4.8,
    prep: 28,
    minOrder: 149,
    radius: 8,
  },
  {
    slug: "green-plate-kitchen",
    name: "Green Plate Kitchen",
    category: "Vegetarian Food",
    ownerEmail: "demo.green-plate@healthyhub.demo",
    ownerName: "Meera Nair",
    phone: "+91 90000 00003",
    description: "Vegetarian bowls built around paneer, tofu, sprouts and fresh seasonal produce.",
    image: "promo-build-bowl.jpg",
    latitude: 12.906,
    longitude: 78.365,
    rating: 4.8,
    prep: 24,
    minOrder: 129,
    radius: 7,
  },
  {
    slug: "protein-feast-kitchen",
    name: "Protein Feast Kitchen",
    category: "Non-Vegetarian Food",
    ownerEmail: "demo.protein-feast@healthyhub.demo",
    ownerName: "Rahul Menon",
    phone: "+91 90000 00004",
    description: "Grilled chicken, egg and lean-protein meals for a filling, high-protein plate.",
    image: "cat-nonveg-salads.jpg",
    latitude: 12.9005,
    longitude: 78.3701,
    rating: 4.7,
    prep: 30,
    minOrder: 199,
    radius: 8,
  },
  {
    slug: "fresh-salad-corner",
    name: "Fresh Salad Corner",
    category: "Salads",
    ownerEmail: "demo.fresh-salad@healthyhub.demo",
    ownerName: "Ishita Kapoor",
    phone: "+91 90000 00005",
    description: "Crisp salads tossed to order with fresh greens, crunchy vegetables and light dressings.",
    image: "cat-veg-salads.jpg",
    latitude: 12.9028,
    longitude: 78.3694,
    rating: 4.8,
    prep: 16,
    minOrder: 119,
    radius: 6,
  },
  {
    slug: "power-protein-kitchen",
    name: "Power Protein Kitchen",
    category: "Protein Food",
    ownerEmail: "demo.power-protein@healthyhub.demo",
    ownerName: "Arjun Patel",
    phone: "+91 90000 00006",
    description: "Protein-first bowls for gym days, busy workdays and post-workout recovery.",
    image: "cat-protein-foods.jpg",
    latitude: 12.9052,
    longitude: 78.3712,
    rating: 4.9,
    prep: 26,
    minOrder: 179,
    radius: 9,
  },
  {
    slug: "fresh-sip-bar",
    name: "Fresh Sip Bar",
    category: "Fresh Juice & Beverages",
    ownerEmail: "demo.fresh-sip@healthyhub.demo",
    ownerName: "Kavya Reddy",
    phone: "+91 90000 00007",
    description: "Cold-pressed juices, fruit smoothies and refreshing drinks with no artificial syrups.",
    image: "cat-juices-drinks.jpg",
    latitude: 12.8998,
    longitude: 78.3659,
    rating: 4.7,
    prep: 12,
    minOrder: 99,
    radius: 5,
  },
  {
    slug: "healthy-bites-store",
    name: "Healthy Bites Store",
    category: "Healthy Snacks",
    ownerEmail: "demo.healthy-bites@healthyhub.demo",
    ownerName: "Neha Joshi",
    phone: "+91 90000 00008",
    description: "Roasted snacks, nut mixes, seed boxes and wholesome grab-and-go bites.",
    image: "cat-snacks-addons.jpg",
    latitude: 12.9071,
    longitude: 78.3689,
    rating: 4.8,
    prep: 10,
    minOrder: 99,
    radius: 7,
  },
  {
    slug: "custom-bowl-studio",
    name: "Custom Bowl Studio",
    category: "Custom Food & Bowls",
    ownerEmail: "demo.custom-bowl@healthyhub.demo",
    ownerName: "Siddharth Verma",
    phone: "+91 90000 00009",
    description: "Build your own bowl with your favourite base, vegetables, protein and dressing.",
    image: "cat-custom-bowls.jpg",
    latitude: 12.903,
    longitude: 78.362,
    rating: 4.9,
    prep: 22,
    minOrder: 149,
    radius: 8,
  },
  {
    slug: "sunrise-fruit-cart",
    name: "Sunrise Fruit Cart",
    category: "Fresh Fruit & Fruit Bowls",
    ownerEmail: "demo.sunrise-fruit@healthyhub.demo",
    ownerName: "Aarav Iyer",
    phone: "+91 90000 00010",
    description: "Bright morning fruit bowls, yogurt bowls and fresh-cut fruit boxes made to order.",
    image: "hero-fruit-bowl.jpg",
    latitude: 12.9021,
    longitude: 78.3662,
    rating: 4.8,
    prep: 15,
    minOrder: 99,
    radius: 6,
  },
  {
    slug: "daily-bowl-kitchen",
    name: "Daily Bowl Kitchen",
    category: "Healthy Food & Meals",
    ownerEmail: "demo.daily-bowl@healthyhub.demo",
    ownerName: "Priya Sharma",
    phone: "+91 90000 00011",
    description: "Everyday homestyle meals with balanced portions, whole grains and fresh vegetables.",
    image: "promo-nutrition.jpg",
    latitude: 12.9048,
    longitude: 78.3673,
    rating: 4.7,
    prep: 26,
    minOrder: 139,
    radius: 8,
  },
  {
    slug: "sprout-and-spice",
    name: "Sprout & Spice",
    category: "Vegetarian Food",
    ownerEmail: "demo.sprout-spice@healthyhub.demo",
    ownerName: "Diya Menon",
    phone: "+91 90000 00012",
    description: "Vegetarian bowls with sprouts, paneer, tofu and fresh Indian-inspired dressings.",
    image: "prod-garden-veg-salad.jpg",
    latitude: 12.8993,
    longitude: 78.3691,
    rating: 4.8,
    prep: 22,
    minOrder: 119,
    radius: 7,
  },
  {
    slug: "lean-grill-house",
    name: "Lean Grill House",
    category: "Non-Vegetarian Food",
    ownerEmail: "demo.lean-grill@healthyhub.demo",
    ownerName: "Karan Malhotra",
    phone: "+91 90000 00013",
    description: "Char-grilled chicken, egg and fish bowls with clean sides and bold house marinades.",
    image: "prod-grilled-chicken-salad.jpg",
    latitude: 12.9076,
    longitude: 78.3638,
    rating: 4.9,
    prep: 30,
    minOrder: 199,
    radius: 9,
  },
  {
    slug: "crisp-and-green-co",
    name: "Crisp & Green Co.",
    category: "Salads",
    ownerEmail: "demo.crisp-green@healthyhub.demo",
    ownerName: "Sanya Bhat",
    phone: "+91 90000 00014",
    description: "Fresh salad bowls with crisp greens, crunchy toppings and dressings made in-house.",
    image: "prod-fresh-seasonal-bowl.jpg",
    latitude: 12.9011,
    longitude: 78.3613,
    rating: 4.7,
    prep: 14,
    minOrder: 109,
    radius: 6,
  },
  {
    slug: "macro-meal-lab",
    name: "Macro Meal Lab",
    category: "Protein Food",
    ownerEmail: "demo.macro-meal@healthyhub.demo",
    ownerName: "Rohan Gupta",
    phone: "+91 90000 00015",
    description: "Macro-balanced protein bowls with clear portions for training and recovery days.",
    image: "prod-healthy-protein-meal.jpg",
    latitude: 12.9063,
    longitude: 78.372,
    rating: 4.9,
    prep: 28,
    minOrder: 189,
    radius: 10,
  },
  {
    slug: "pure-press-juicery",
    name: "Pure Press Juicery",
    category: "Fresh Juice & Beverages",
    ownerEmail: "demo.pure-press@healthyhub.demo",
    ownerName: "Tara Krishnan",
    phone: "+91 90000 00016",
    description: "Cold-pressed juices, protein smoothies and fruit blends with no artificial syrups.",
    image: "prod-tropical-fruit-bowl.jpg",
    latitude: 12.8987,
    longitude: 78.3677,
    rating: 4.8,
    prep: 12,
    minOrder: 89,
    radius: 5,
  },
  {
    slug: "wholesome-snack-co",
    name: "Wholesome Snack Co.",
    category: "Healthy Snacks",
    ownerEmail: "demo.wholesome-snack@healthyhub.demo",
    ownerName: "Aditi Rao",
    phone: "+91 90000 00017",
    description: "Roasted snacks, trail mixes, energy boxes and portioned dry-fruit bites.",
    image: "cat-snacks-addons.jpg",
    latitude: 12.908,
    longitude: 78.3667,
    rating: 4.7,
    prep: 9,
    minOrder: 79,
    radius: 7,
  },
  {
    slug: "bowl-builder-bar",
    name: "Bowl Builder Bar",
    category: "Custom Food & Bowls",
    ownerEmail: "demo.bowl-builder@healthyhub.demo",
    ownerName: "Nikhil Jain",
    phone: "+91 90000 00018",
    description: "Create a custom bowl from fresh bases, vegetables, proteins and house dressings.",
    image: "cat-custom-bowls.jpg",
    latitude: 12.9026,
    longitude: 78.3704,
    rating: 4.8,
    prep: 20,
    minOrder: 129,
    radius: 8,
  },
];

const productSeed = {
  "fresh-bowl-studio": [
    ["tropical-fruit-bowl", "Tropical Fruit Bowl", 179, 10, "prod-tropical-fruit-bowl.jpg", 320, 4, 3, 58, 1, "veg", "Mango, pineapple, papaya, banana and coconut flakes.", true],
    ["premium-mixed-fruit-bowl", "Premium Mixed Fruit Bowl", 229, 0, "prod-premium-mixed-fruit.jpg", 380, 5, 4, 72, 1, "veg", "Seasonal premium fruit with kiwi, dragon fruit and pomegranate.", true],
    ["classic-fruit-bowl", "Classic Fruit Bowl", 149, 0, "prod-classic-fruit-bowl.jpg", 280, 3, 2, 48, 1, "veg", "Apple, banana, papaya and sweet lime with a light lime finish.", false],
    ["seasonal-fruit-bowl", "Seasonal Fresh Fruit Bowl", 169, 5, "prod-fresh-seasonal-bowl.jpg", 300, 4, 3, 54, 1, "veg", "Whatever is freshest today, cut to order and packed immediately.", false],
  ],
  "healthy-meals-kitchen": [
    ["grilled-protein-meal", "Grilled Protein Meal", 299, 15, "prod-healthy-protein-meal.jpg", 480, 38, 12, 42, 11, "non-veg", "Grilled chicken, brown rice, roasted vegetables and house sauce.", true],
    ["balanced-quinoa-plate", "Balanced Quinoa Plate", 269, 0, "promo-nutrition.jpg", 420, 18, 16, 52, 14, "veg", "Quinoa, paneer, greens, chickpeas and a lemon-herb dressing.", true],
    ["home-style-veg-thali", "Home-Style Veg Thali", 239, 10, "cat-healthy-meals.jpg", 520, 16, 17, 68, 15, "veg", "Dal, seasonal sabzi, brown rice, roti and salad.", false],
    ["seasonal-grain-bowl", "Seasonal Grain Bowl", 249, 0, "prod-fresh-seasonal-bowl.jpg", 450, 15, 14, 60, 13, "veg", "Whole grains, roasted vegetables, greens and a sesame drizzle.", false],
  ],
  "green-plate-kitchen": [
    ["garden-veg-bowl", "Garden Veg Bowl", 219, 0, "prod-garden-veg-salad.jpg", 360, 12, 9, 48, 12, "veg", "Mixed greens, cucumber, tomato, carrot and a light vinaigrette.", true],
    ["paneer-power-bowl", "Paneer Power Bowl", 259, 10, "cat-veg-salads.jpg", 420, 26, 12, 38, 18, "veg", "Grilled paneer, quinoa, greens, peppers and mint dressing.", true],
    ["tofu-sesame-bowl", "Tofu Sesame Bowl", 239, 0, "cat-custom-bowls.jpg", 400, 22, 12, 36, 16, "veg", "Firm tofu, brown rice, broccoli, carrots and sesame soy dressing.", false],
    ["sprout-chaat-bowl", "Sprout Chaat Bowl", 179, 5, "promo-build-bowl.jpg", 280, 14, 8, 38, 6, "veg", "Mixed sprouts, onion, tomato, coriander and tangy chaat dressing.", false],
  ],
  "protein-feast-kitchen": [
    ["grilled-chicken-bowl", "Grilled Chicken Bowl", 329, 10, "prod-grilled-chicken-salad.jpg", 460, 42, 10, 32, 14, "non-veg", "Grilled chicken breast, greens, quinoa and roasted vegetables.", true],
    ["egg-protein-salad", "Egg Protein Salad", 249, 0, "prod-egg-protein-salad.jpg", 340, 24, 9, 18, 16, "non-veg", "Boiled eggs, mixed greens, cucumber, corn and mustard dressing.", true],
    ["chicken-protein-meal", "Chicken Protein Meal", 349, 15, "prod-healthy-protein-meal.jpg", 520, 46, 12, 46, 15, "non-veg", "Herb chicken, brown rice, sauteed greens and house gravy.", false],
    ["lean-chicken-caesar", "Lean Chicken Caesar", 299, 0, "cat-nonveg-salads.jpg", 380, 34, 8, 20, 18, "non-veg", "Chicken, romaine, parmesan-style topping and a lighter Caesar dressing.", false],
  ],
  "fresh-salad-corner": [
    ["garden-veg-salad", "Garden Veg Salad", 199, 0, "prod-garden-veg-salad.jpg", 300, 9, 8, 26, 12, "veg", "Lettuce, cucumber, tomato, carrot, corn and lemon dressing.", true],
    ["egg-protein-salad", "Egg Protein Salad", 239, 5, "prod-egg-protein-salad.jpg", 340, 23, 9, 18, 15, "non-veg", "Boiled eggs, salad greens, cucumber and a creamy herb dressing.", false],
    ["grilled-chicken-salad", "Grilled Chicken Salad", 289, 10, "prod-grilled-chicken-salad.jpg", 380, 35, 8, 20, 16, "non-veg", "Grilled chicken, crisp greens, cherry tomato and vinaigrette.", true],
    ["seasonal-green-salad", "Seasonal Green Salad", 219, 0, "prod-fresh-seasonal-bowl.jpg", 320, 10, 9, 30, 13, "veg", "Seasonal greens, avocado-style dressing, seeds and crunchy vegetables.", false],
  ],
  "power-protein-kitchen": [
    ["high-protein-chicken-bowl", "High-Protein Chicken Bowl", 349, 15, "cat-protein-foods.jpg", 480, 48, 11, 38, 14, "non-veg", "Double chicken, quinoa, greens and roasted vegetables.", true],
    ["paneer-protein-bowl", "Paneer Protein Bowl", 289, 0, "cat-custom-bowls.jpg", 420, 28, 12, 34, 20, "veg", "Paneer, chickpeas, greens, brown rice and mint dressing.", true],
    ["egg-white-protein-bowl", "Egg White Protein Bowl", 259, 5, "prod-egg-protein-salad.jpg", 360, 30, 8, 26, 10, "non-veg", "Egg whites, sweet potato, greens and pepper dressing.", false],
    ["tofu-protein-bowl", "Tofu Protein Bowl", 279, 0, "prod-healthy-protein-meal.jpg", 400, 24, 13, 34, 16, "veg", "Tofu, edamame-style beans, brown rice and sesame greens.", false],
  ],
  "fresh-sip-bar": [
    ["cold-pressed-orange", "Cold-Pressed Orange Juice", 129, 0, "cat-juices-drinks.jpg", 0, 0, 1, 30, 0, "veg", "Fresh oranges, cold-pressed to order with no added sugar.", true],
    ["mixed-fruit-smoothie", "Mixed Fruit Smoothie", 159, 10, "hero-fruit-bowl.jpg", 0, 0, 4, 42, 2, "veg", "Banana, mango, papaya and yogurt blended fresh.", true],
    ["berry-banana-smoothie", "Berry Banana Smoothie", 169, 0, "cat-fruit-bowls.jpg", 0, 0, 3, 38, 1, "veg", "Strawberry, banana, milk and chia seeds.", false],
    ["tropical-detox-juice", "Tropical Detox Juice", 149, 5, "prod-tropical-fruit-bowl.jpg", 0, 0, 1, 28, 0, "veg", "Pineapple, cucumber, lime and mint, cold-pressed fresh.", false],
  ],
  "healthy-bites-store": [
    ["roasted-makhana-box", "Roasted Makhana Box", 149, 10, "cat-snacks-addons.jpg", 0, 6, 3, 24, 4, "veg", "Lightly roasted fox nuts with rock salt and pepper.", true],
    ["protein-nut-mix", "Protein Nut Mix", 179, 0, "cat-protein-foods.jpg", 0, 8, 4, 18, 12, "veg", "Almonds, cashews, walnuts and pumpkin seeds.", true],
    ["fruit-and-nut-box", "Fruit & Nut Box", 199, 5, "prod-classic-fruit-bowl.jpg", 0, 5, 5, 30, 8, "veg", "Fresh fruit portions with almonds and raisins.", false],
    ["seed-energy-box", "Seed Energy Box", 159, 0, "cat-fruit-bowls.jpg", 0, 7, 3, 18, 9, "veg", "Chia, flax, sunflower and pumpkin seeds in a snack box.", false],
  ],
  "custom-bowl-studio": [
    ["build-your-own-veg-bowl", "Build-Your-Own Veg Bowl", 249, 0, "cat-custom-bowls.jpg", 380, 14, 10, 48, 12, "veg", "Choose your base, vegetables, toppings and dressing.", true],
    ["build-your-own-protein-bowl", "Build-Your-Own Protein Bowl", 329, 10, "promo-build-bowl.jpg", 460, 38, 11, 40, 15, "non-veg", "Choose a protein, grain, vegetables and dressing.", true],
    ["custom-grain-bowl", "Custom Grain Bowl", 279, 0, "cat-healthy-meals.jpg", 420, 18, 14, 52, 12, "veg", "Build a grain bowl with two vegetables, a topping and dressing.", false],
    ["custom-fruit-bowl", "Custom Fruit Bowl", 199, 5, "prod-fresh-seasonal-bowl.jpg", 320, 4, 3, 52, 1, "veg", "Pick your fruits and finish with seeds or coconut.", false],
  ],
  "sunrise-fruit-cart": [
    ["sunrise-mango-bowl", "Sunrise Mango Bowl", 189, 5, "prod-tropical-fruit-bowl.jpg", 360, 4, 4, 62, 1, "veg", "Mango, papaya, banana, kiwi and fresh coconut.", true],
    ["berry-yogurt-bowl", "Berry Yogurt Bowl", 209, 0, "hero-fruit-bowl.jpg", 320, 10, 4, 44, 6, "veg", "Mixed berries, yogurt, oats and chia seeds.", true],
    ["citrus-fruit-box", "Citrus Fruit Box", 159, 0, "prod-premium-mixed-fruit.jpg", 300, 3, 3, 50, 1, "veg", "Orange, sweet lime, kiwi and pomegranate portions.", false],
    ["watermelon-mint-bowl", "Watermelon Mint Bowl", 149, 10, "prod-classic-fruit-bowl.jpg", 280, 2, 2, 44, 1, "veg", "Juicy watermelon, mint and a squeeze of lime.", false],
  ],
  "daily-bowl-kitchen": [
    ["homestyle-dal-bowl", "Homestyle Dal Bowl", 219, 0, "promo-nutrition.jpg", 480, 18, 14, 66, 10, "veg", "Dal, brown rice, seasonal sabzi and a fresh salad.", true],
    ["chicken-rice-bowl", "Chicken Rice Bowl", 299, 10, "prod-healthy-protein-meal.jpg", 520, 36, 10, 62, 12, "non-veg", "Grilled chicken, rice, sauteed vegetables and house gravy.", true],
    ["rajma-brown-rice", "Rajma Brown Rice Bowl", 239, 0, "cat-healthy-meals.jpg", 500, 16, 16, 70, 8, "veg", "Kidney beans, brown rice, cucumber and onion salad.", false],
    ["veg-pulao-bowl", "Vegetable Pulao Bowl", 209, 5, "prod-fresh-seasonal-bowl.jpg", 460, 12, 10, 64, 9, "veg", "Fragrant rice, mixed vegetables, peanuts and raita.", false],
  ],
  "sprout-and-spice": [
    ["paneer-tikka-bowl", "Paneer Tikka Bowl", 279, 10, "cat-veg-salads.jpg", 420, 26, 12, 36, 18, "veg", "Tandoori-style paneer, quinoa, greens and mint dressing.", true],
    ["sprout-masala-bowl", "Sprout Masala Bowl", 189, 0, "promo-build-bowl.jpg", 300, 14, 10, 42, 6, "veg", "Mixed sprouts, onion, tomato and tangy masala dressing.", true],
    ["tofu-tikka-bowl", "Tofu Tikka Bowl", 259, 0, "cat-custom-bowls.jpg", 400, 22, 12, 38, 14, "veg", "Spiced tofu, brown rice, peppers and sesame greens.", false],
    ["veggie-corn-bowl", "Veggie Corn Bowl", 199, 5, "prod-garden-veg-salad.jpg", 340, 10, 9, 46, 8, "veg", "Sweet corn, cucumber, tomato, greens and lemon dressing.", false],
  ],
  "lean-grill-house": [
    ["grilled-chicken-steak-bowl", "Grilled Chicken Steak Bowl", 359, 10, "prod-grilled-chicken-salad.jpg", 520, 46, 9, 34, 16, "non-veg", "Grilled chicken steak, greens, quinoa and roasted vegetables.", true],
    ["chicken-tikka-protein-bowl", "Chicken Tikka Protein Bowl", 329, 0, "cat-nonveg-salads.jpg", 480, 42, 10, 36, 15, "non-veg", "Chicken tikka, brown rice, onion salad and mint dip.", true],
    ["egg-keema-bowl", "Egg Keema Bowl", 279, 5, "prod-egg-protein-salad.jpg", 400, 28, 8, 28, 16, "non-veg", "Spiced egg keema, greens, tomato and a light dressing.", false],
    ["grilled-fish-bowl", "Grilled Fish Bowl", 389, 0, "prod-healthy-protein-meal.jpg", 460, 38, 8, 32, 14, "non-veg", "Herb-grilled fish, brown rice, greens and lemon butter.", false],
  ],
  "crisp-and-green-co": [
    ["classic-garden-salad", "Classic Garden Salad", 189, 0, "prod-garden-veg-salad.jpg", 300, 8, 8, 26, 12, "veg", "Lettuce, cucumber, tomato, carrot and lemon dressing.", true],
    ["caesar-chicken-salad", "Caesar Chicken Salad", 299, 10, "prod-grilled-chicken-salad.jpg", 380, 34, 8, 22, 18, "non-veg", "Grilled chicken, romaine, parmesan-style topping and Caesar dressing.", true],
    ["corn-crunch-salad", "Corn Crunch Salad", 209, 5, "prod-fresh-seasonal-bowl.jpg", 320, 9, 9, 36, 10, "veg", "Sweet corn, peppers, cucumber, greens and herb dressing.", false],
    ["beetroot-feta-salad", "Beetroot Feta Salad", 239, 0, "cat-veg-salads.jpg", 320, 12, 8, 28, 14, "veg", "Roasted beetroot, feta-style cubes, greens and balsamic.", false],
  ],
  "macro-meal-lab": [
    ["macro-chicken-bowl", "Macro Chicken Bowl", 369, 10, "cat-protein-foods.jpg", 520, 50, 12, 40, 16, "non-veg", "Double chicken, quinoa, greens and roasted vegetables.", true],
    ["macro-veg-bowl", "Macro Veg Bowl", 299, 0, "cat-custom-bowls.jpg", 440, 28, 14, 44, 18, "veg", "Paneer, chickpeas, greens, grains and mint dressing.", true],
    ["egg-white-macro-bowl", "Egg White Macro Bowl", 279, 5, "prod-egg-protein-salad.jpg", 380, 32, 8, 30, 10, "non-veg", "Egg whites, sweet potato, greens and pepper dressing.", false],
    ["lentil-protein-bowl", "Lentil Protein Bowl", 269, 0, "prod-healthy-protein-meal.jpg", 420, 24, 16, 48, 10, "veg", "Lentils, brown rice, roasted vegetables and tahini.", false],
  ],
  "pure-press-juicery": [
    ["pure-orange-juice", "Pure Orange Juice", 129, 0, "cat-juices-drinks.jpg", 0, 0, 1, 30, 0, "veg", "Fresh oranges, cold-pressed with no added sugar.", true],
    ["green-detox-juice", "Green Detox Juice", 159, 5, "prod-tropical-fruit-bowl.jpg", 0, 1, 2, 26, 1, "veg", "Spinach, cucumber, green apple, lime and mint.", true],
    ["mango-protein-smoothie", "Mango Protein Smoothie", 189, 10, "hero-fruit-bowl.jpg", 0, 12, 4, 42, 4, "veg", "Mango, yogurt, oats and plant protein blended fresh.", false],
    ["berry-chia-smoothie", "Berry Chia Smoothie", 169, 0, "cat-fruit-bowls.jpg", 0, 8, 5, 34, 5, "veg", "Strawberry, banana, yogurt and chia seeds.", false],
  ],
  "wholesome-snack-co": [
    ["trail-mix-box", "Trail Mix Box", 179, 10, "cat-snacks-addons.jpg", 0, 6, 5, 22, 12, "veg", "Almonds, cashews, raisins and pumpkin seeds.", true],
    ["baked-veggie-chips", "Baked Veggie Chips", 129, 0, "cat-fruit-bowls.jpg", 0, 3, 4, 20, 6, "veg", "Baked beetroot, carrot and sweet-potato chips.", true],
    ["peanut-energy-box", "Peanut Energy Box", 199, 5, "cat-protein-foods.jpg", 0, 9, 5, 24, 14, "veg", "Peanut butter bites, oats and roasted seeds.", false],
    ["dry-fruit-mini-box", "Dry Fruit Mini Box", 219, 0, "prod-classic-fruit-bowl.jpg", 0, 4, 4, 26, 11, "veg", "Almonds, pistachios, walnuts and dried cranberries.", false],
  ],
  "bowl-builder-bar": [
    ["build-your-own-classic-bowl", "Build-Your-Own Classic Bowl", 259, 0, "cat-custom-bowls.jpg", 400, 16, 12, 50, 12, "veg", "Choose a base, two vegetables, a topping and dressing.", true],
    ["build-your-own-chicken-bowl", "Build-Your-Own Chicken Bowl", 339, 10, "promo-build-bowl.jpg", 480, 40, 10, 46, 14, "non-veg", "Choose grilled chicken, a grain, vegetables and dressing.", true],
    ["build-your-own-paneer-bowl", "Build-Your-Own Paneer Bowl", 299, 0, "cat-veg-salads.jpg", 440, 28, 12, 44, 16, "veg", "Choose paneer, a base, fresh vegetables and house dressing.", false],
    ["build-your-own-breakfast-bowl", "Build-Your-Own Breakfast Bowl", 229, 5, "prod-fresh-seasonal-bowl.jpg", 360, 12, 10, 52, 8, "veg", "Choose fruit, yogurt, oats and a crunchy topping.", false],
  ],
};

async function uploadImage(bucket, objectPath, localFile) {
  const fullPath = path.join(root, "public", "images", localFile);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing local image: ${localFile}`);
  }
  const blob = new Blob([fs.readFileSync(fullPath)], { type: "image/jpeg" });
  const { error } = await supabase.storage.from(bucket).upload(objectPath, blob, {
    upsert: true,
    contentType: "image/jpeg",
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Upload failed for ${objectPath}: ${error.message}`);
  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}

async function main() {
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  });
  if (authError || !authData.session) {
    throw new Error(`Admin sign-in failed: ${authError?.message || "no session"}`);
  }
  if (authData.user?.user_metadata?.role && authData.user.user_metadata.role !== "admin") {
    // The database profile remains the source of truth; the admin RPC will reject non-admins.
  }

  console.log("Synchronising the nine shop categories...");
  const categoryRows = categories.map(([name, slug, description, image_url, sort_order]) => ({
    name,
    slug,
    description,
    image_url,
    sort_order,
    is_active: true,
  }));
  const { error: categoryError } = await supabase
    .from("shop_categories")
    .upsert(categoryRows, { onConflict: "slug" });
  if (categoryError) throw new Error(`Category seed failed: ${categoryError.message}`);

  const requiredSlugs = categories.map((row) => row[1]);
  const { data: allCategories, error: categoryReadError } = await supabase
    .from("shop_categories")
    .select("id, slug, is_active");
  if (categoryReadError) throw new Error(`Category read failed: ${categoryReadError.message}`);
  const extraCategoryIds = (allCategories || [])
    .filter((row) => !requiredSlugs.includes(row.slug) && row.is_active)
    .map((row) => row.id);
  if (extraCategoryIds.length > 0) {
    const { error } = await supabase
      .from("shop_categories")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .in("id", extraCategoryIds);
    if (error) throw new Error(`Category deactivation failed: ${error.message}`);
  }

  console.log("Provisioning demo shop owner accounts through the secure admin function...");
  const ownerPayload = shops.map((shop) => ({
    email: shop.ownerEmail,
    fullName: shop.ownerName,
    phone: shop.phone,
  }));
  const { data: ownerResult, error: ownerError } = await supabase.functions.invoke(
    "admin-shop-owner-accounts",
    { body: { action: "provision_demo_owners", owners: ownerPayload } },
  );
  if (ownerError) throw new Error(`Owner provisioning failed: ${ownerError.message}`);
  if (ownerResult?.error) throw new Error(`Owner provisioning failed: ${ownerResult.error}`);
  const ownerByEmail = new Map(
    (ownerResult?.owners || []).map((entry) => [entry.email.toLowerCase(), entry.userId]),
  );

  console.log(`Upserting ${shops.length} demo shops...`);
  const shopRows = shops.map((shop) => ({
    owner_id: ownerByEmail.get(shop.ownerEmail.toLowerCase()),
    name: shop.name,
    slug: shop.slug,
    owner_name: shop.ownerName,
    owner_email: shop.ownerEmail,
    description: shop.description,
    locality: "Kuppam",
    address: `Demo kitchen, Kuppam, Chittoor, Andhra Pradesh`,
    phone: shop.phone,
    country: "India",
    state: "Andhra Pradesh",
    district: "Chittoor",
    city: "Kuppam",
    area: "Kuppam",
    pincode: "517425",
    latitude: shop.latitude,
    longitude: shop.longitude,
    min_order_amount: shop.minOrder,
    delivery_radius_km: shop.radius,
    opening_hours: "7:00 AM \u2013 10:00 PM",
    status: "approved",
    availability_status: "open",
    is_accepting_orders: true,
    estimated_prep_time_minutes: shop.prep,
    commission_rate: 15,
    food_categories: [shop.category],
    rating: shop.rating,
    is_demo: true,
  }));

  const { data: savedShops, error: shopError } = await supabase
    .from("shops")
    .upsert(shopRows, { onConflict: "slug" })
    .select("id, slug");
  if (shopError) throw new Error(`Shop seed failed: ${shopError.message}`);
  const shopBySlug = new Map((savedShops || []).map((row) => [row.slug, row.id]));

  console.log("Uploading demo imagery to Supabase Storage...");
  const shopImages = new Map();
  const productImages = new Map();
  for (const shop of shops) {
    const shopId = shopBySlug.get(shop.slug);
    if (!shopId) throw new Error(`Shop id missing after upsert: ${shop.slug}`);
    const coverUrl = await uploadImage("shop-images", `${shopId}/cover.jpg`, shop.image);
    shopImages.set(shop.slug, coverUrl);

    for (const row of productSeed[shop.slug]) {
      const productSlug = row[0];
      const localImage = row[4];
      const productUrl = await uploadImage(
        "product-images",
        `${shopId}/products/${productSlug}.jpg`,
        localImage,
      );
      productImages.set(`${shop.slug}/${productSlug}`, productUrl);
    }
  }

  for (const shop of shops) {
    const { error: shopImageError } = await supabase
      .from("shops")
      .update({
        image_url: shopImages.get(shop.slug),
        cover_image_url: shopImages.get(shop.slug),
        logo_url: shopImages.get(shop.slug),
        updated_at: new Date().toISOString(),
      })
      .eq("slug", shop.slug);
    if (shopImageError) throw new Error(`Shop image update failed: ${shopImageError.message}`);
  }

  console.log("Upserting demo products...");
  const productRows = [];
  for (const shop of shops) {
    const shopId = shopBySlug.get(shop.slug);
    if (!shopId) throw new Error(`Shop id missing after upsert: ${shop.slug}`);
    for (const row of productSeed[shop.slug]) {
      const [slug, name, price, discount, , weight, protein, fiber, carbs, fats, diet, description, featured] = row;
      const menuCategory = shop.category;
      const foodType = diet === "non-veg" ? "non-vegetarian" : "vegetarian";
      productRows.push({
        shop_id: shopId,
        name,
        slug,
        category: menuCategory,
        diet,
        food_type: foodType,
        price,
        discount_percent: discount,
        offer_label: discount > 0 ? `${discount}% OFF` : null,
        serving_size: weight > 0 ? `${weight} g` : "1 glass",
        total_bowl_weight: weight > 0 ? weight : null,
        calories: weight > 0 ? Math.max(90, Math.round(weight * 0.95)) : 110,
        protein,
        carbs,
        fats,
        fiber,
        sugar: Math.max(1, Math.round(carbs / 4)),
        stock_quantity: 40,
        stock_unit: weight > 0 ? "bowl" : "glass",
        low_stock_threshold: 5,
        is_available: true,
        image_url: productImages.get(`${shop.slug}/${slug}`),
        description,
        short_description: description,
        detailed_description: description,
        ingredients: description.replace(/\.$/, "").split(",").map((item) => item.trim()),
        dietary_tags: protein >= 20 ? ["High Protein", "Healthy Eating"] : ["Healthy Eating"],
        prep_time_minutes: shop.prep,
        packaging_type: weight > 0 ? "Kraft bowl" : "Sealed cup",
        packaging_charges: 0,
        is_featured: Boolean(featured),
        is_best_seller: Boolean(featured),
        is_new_arrival: false,
        is_demo: true,
      });
    }
  }

  const { error: productError } = await supabase
    .from("products")
    .upsert(productRows, { onConflict: "shop_id,slug" });
  if (productError) throw new Error(`Product seed failed: ${productError.message}`);

  console.log(`Seeded ${shopRows.length} shops and ${productRows.length} products.`);
  console.log("Demo owners (email only):");
  for (const owner of ownerResult?.owners || []) {
    console.log(`- ${owner.email}${owner.created ? " (new)" : " (existing)"}`);
  }
  console.log("No passwords were created or stored. Provision shop-owner credentials through the server-side admin provisioning flow.");
}

main()
  .then(() => supabase.auth.signOut())
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
