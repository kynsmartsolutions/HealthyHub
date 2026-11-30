export interface MealAddon {
  id: string;
  name: string;
  price: number;
  calories: number;
  protein: number;
  diet: "veg" | "non-veg";
  category: "protein" | "topping" | "side" | "dressing";
}

export const mealAddons: MealAddon[] = [
  {
    id: "extra-grilled-chicken",
    name: "Extra Grilled Chicken (80 g)",
    price: 89,
    calories: 120,
    protein: 24,
    diet: "non-veg",
    category: "protein",
  },
  {
    id: "extra-paneer",
    name: "Extra Low-Fat Paneer (80 g)",
    price: 69,
    calories: 150,
    protein: 14,
    diet: "veg",
    category: "protein",
  },
  {
    id: "two-boiled-eggs",
    name: "Two Farm Boiled Eggs",
    price: 49,
    calories: 140,
    protein: 13,
    diet: "non-veg",
    category: "protein",
  },
  {
    id: "roasted-chickpeas",
    name: "Crispy Roasted Chickpeas (50 g)",
    price: 39,
    calories: 95,
    protein: 6,
    diet: "veg",
    category: "side",
  },
  {
    id: "mixed-nuts-seeds",
    name: "Toasted Mixed Nuts & Seeds (40 g)",
    price: 49,
    calories: 160,
    protein: 6,
    diet: "veg",
    category: "topping",
  },
  {
    id: "sprouts-portion",
    name: "Steamed Sprouted Moong (60 g)",
    price: 39,
    calories: 65,
    protein: 5,
    diet: "veg",
    category: "side",
  },
  {
    id: "fresh-avocado",
    name: "Fresh Avocado Slices (50 g)",
    price: 69,
    calories: 80,
    protein: 1,
    diet: "veg",
    category: "topping",
  },
  {
    id: "herb-dressing",
    name: "Cold-Pressed Herb Vinaigrette (30 ml)",
    price: 29,
    calories: 75,
    protein: 0,
    diet: "veg",
    category: "dressing",
  },
];

