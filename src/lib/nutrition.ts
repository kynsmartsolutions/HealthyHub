import type { Product } from "../data/products";

export interface MacroBreakdown {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export function getMacroBreakdown(product: Product): MacroBreakdown {
  const calories = product.calories || 0;
  const protein = product.protein || 0;
  const carbs = product.nutrition?.carbs ?? 0;
  const fat = product.nutrition?.fat ?? 0;
  const fiber = product.nutrition?.fiber ?? 0;
  const sugar = product.nutrition?.sugar ?? 0;

  const proteinCals = protein * 4;
  const carbsCals = carbs * 4;
  const fatCals = fat * 9;
  const totalMacroCals = proteinCals + carbsCals + fatCals || calories || 1;

  return {
    calories,
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    proteinPct: Math.round((proteinCals / totalMacroCals) * 100),
    carbsPct: Math.round((carbsCals / totalMacroCals) * 100),
    fatPct: Math.round((fatCals / totalMacroCals) * 100),
  };
}

export type HealthGoal =
  | "weight-loss"
  | "weight-gain"
  | "maintain-weight"
  | "muscle-building"
  | "healthy-eating";

export type Gender = "male" | "female" | "other" | "prefer-not-to-say";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very-active";

export type DietaryPreference =
  | "all"
  | "veg"
  | "non-veg"
  | "high-protein"
  | "low-carb";

export interface HealthProfile {
  age: number;
  gender: Gender;
  height: number; // in cm
  weight: number; // in kg
  targetWeight?: number; // in kg
  activityLevel: ActivityLevel;
  dietaryPreference: DietaryPreference;
  allergens: string[];
  preferredIngredients?: string[];
  dislikedIngredients?: string[];
  goal: HealthGoal;
}

export interface ComputedMetrics {
  bmi: number;
  bmiCategory: "Underweight" | "Normal Weight" | "Overweight" | "Obesity";
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProteinGrams: number;
  targetCarbsGrams: number;
  targetFatGrams: number;
}

export function calculateMetrics(profile: HealthProfile): ComputedMetrics {
  const heightM = profile.height / 100;
  const bmi = heightM > 0 ? Number((profile.weight / (heightM * heightM)).toFixed(1)) : 22;

  let bmiCategory: ComputedMetrics["bmiCategory"] = "Normal Weight";
  if (bmi < 18.5) bmiCategory = "Underweight";
  else if (bmi >= 25 && bmi < 30) bmiCategory = "Overweight";
  else if (bmi >= 30) bmiCategory = "Obesity";

  // Mifflin-St Jeor equation
  let bmr: number;
  if (profile.gender === "male") {
    bmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + 5;
  } else if (profile.gender === "female") {
    bmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age - 161;
  } else {
    // Average
    bmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age - 78;
  }
  bmr = Math.max(1000, Math.round(bmr));

  const activityMultipliers: Record<ActivityLevel, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    "very-active": 1.9,
  };

  const tdee = Math.round(bmr * (activityMultipliers[profile.activityLevel] || 1.375));

  let targetCalories = tdee;
  if (profile.goal === "weight-loss") targetCalories = Math.max(1200, tdee - 400);
  else if (profile.goal === "weight-gain") targetCalories = tdee + 400;
  else if (profile.goal === "muscle-building") targetCalories = tdee + 250;
  else targetCalories = tdee;

  // Macro distribution based on goal
  let proteinRatio = 0.25;
  let carbRatio = 0.45;
  let fatRatio = 0.3;

  if (profile.goal === "muscle-building") {
    proteinRatio = 0.35;
    carbRatio = 0.45;
    fatRatio = 0.2;
  } else if (profile.goal === "weight-loss") {
    proteinRatio = 0.3;
    carbRatio = 0.4;
    fatRatio = 0.3;
  }

  const targetProteinGrams = Math.round((targetCalories * proteinRatio) / 4);
  const targetCarbsGrams = Math.round((targetCalories * carbRatio) / 4);
  const targetFatGrams = Math.round((targetCalories * fatRatio) / 9);

  return {
    bmi,
    bmiCategory,
    bmr,
    tdee,
    targetCalories,
    targetProteinGrams,
    targetCarbsGrams,
    targetFatGrams,
  };
}

export function isAllergenSafe(product: Product, userAllergens: string[]): boolean {
  if (!userAllergens || userAllergens.length === 0) return true;
  const productAllergens = product.allergens.map((a) => a.toLowerCase().trim());
  const productIngredients = product.ingredients.map((i) => i.toLowerCase().trim());

  return !userAllergens.some((allergen) => {
    const a = allergen.toLowerCase().trim();
    return (
      productAllergens.some((pa) => pa.includes(a)) ||
      productIngredients.some((pi) => pi.includes(a))
    );
  });
}

export interface ScoredProduct {
  product: Product;
  score: number;
  matchReasons: string[];
  goalExplanation: string;
}

export function scoreProductForProfile(
  product: Product,
  profile: HealthProfile,
): ScoredProduct | null {
  // STRICT RULE: Never recommend allergen-unsafe items
  if (!isAllergenSafe(product, profile.allergens)) {
    return null;
  }

  // Dietary preference check
  if (profile.dietaryPreference === "veg" && product.diet !== "veg") {
    return null;
  }
  if (profile.dietaryPreference === "non-veg" && product.diet !== "non-veg") {
    // If strict non-veg preferred, lower rank but don't strictly exclude
  }

  let score = 50;
  const matchReasons: string[] = [];
  let goalExplanation = "";

  const { calories, protein, carbs, fiber } = getMacroBreakdown(product);

  switch (profile.goal) {
    case "weight-loss":
      if (calories < 300) {
        score += 25;
        matchReasons.push("Low-Calorie (<300 kcal)");
      } else if (calories < 360) {
        score += 15;
      } else {
        score -= 15;
      }
      if (fiber >= 5) {
        score += 20;
        matchReasons.push("High-Fiber Satiety");
      }
      if (protein >= 15) {
        score += 15;
        matchReasons.push("Lean Protein");
      }
      goalExplanation = `Low-calorie profile (${calories} kcal) with ${fiber}g natural dietary fiber from ${product.ingredients.slice(0, 2).join(" & ")} helps promote satiety while supporting a sustainable calorie deficit.`;
      break;

    case "muscle-building":
      if (protein >= 30) {
        score += 35;
        matchReasons.push(`High Protein (${protein}g)`);
      } else if (protein >= 20) {
        score += 25;
        matchReasons.push(`Solid Protein (${protein}g)`);
      } else {
        score -= 20;
      }
      if (calories >= 300) score += 10;
      {
        const proteinSources = product.ingredients.filter((i) =>
          /chicken|egg|paneer|chickpeas|sprouts/i.test(i),
        );
        goalExplanation = `Supplies ${protein}g quality protein (${Math.round((protein * 4 / Math.max(calories, 1)) * 100)}% of total energy) from ${proteinSources.length > 0 ? proteinSources.join(" & ") : product.ingredients[0]} to support lean muscle protein synthesis and recovery.`;
      }
      break;

    case "weight-gain":
      if (calories >= 350) {
        score += 25;
        matchReasons.push("Nutrient-Dense Plate");
      }
      if (protein >= 20) {
        score += 15;
        matchReasons.push("Quality Protein");
      }
      if (carbs >= 30) score += 10;
      goalExplanation = `Nutrient-dense bowl providing ${calories} kcal, ${carbs}g wholesome carbohydrates, and healthy fats from ${product.ingredients.slice(0, 3).join(", ")} for steady, healthy caloric intake.`;
      break;

    case "maintain-weight":
    case "healthy-eating":
    default:
      if (fiber >= 5) {
        score += 20;
        matchReasons.push("High Fiber");
      }
      if (protein >= 15) {
        score += 15;
        matchReasons.push("Balanced Protein");
      }
      if (calories >= 180 && calories <= 400) {
        score += 15;
        matchReasons.push("Balanced Calories");
      }
      goalExplanation = `Balanced wholesome dish with ${calories} kcal, ${protein}g protein, and natural micronutrients from fresh ${product.ingredients.slice(0, 2).join(" & ")} to support everyday vitality without artificial additives.`;
      break;
  }

  if (profile.dietaryPreference === "high-protein" && protein >= 25) {
    score += 20;
    if (!matchReasons.some((r) => r.includes("Protein"))) {
      matchReasons.push("High-Protein Match");
    }
  }

  if (profile.dietaryPreference === "low-carb" && carbs <= 15) {
    score += 20;
    matchReasons.push("Low-Carb Match");
  }

  const metrics = calculateMetrics(profile);
  const mealMin = Math.round(metrics.targetCalories * 0.15);
  const mealMax = Math.round(metrics.targetCalories * 0.4);

  if (calories >= mealMin && calories <= mealMax) {
    score += 12;
  } else if (calories > mealMax * 1.25) {
    score -= 10;
  }

  if (metrics.bmi < 18.5) {
    if (calories >= 300) score += 8;
    if (protein >= 15) score += 4;
  } else if (metrics.bmi >= 25) {
    if (calories <= 300) score += 8;
    if (fiber >= 5) score += 4;
  } else if (calories >= 180 && calories <= 400) {
    score += 4;
  }

  if (profile.activityLevel === "active" || profile.activityLevel === "very-active") {
    if (protein >= 20) score += 6;
  } else if (profile.activityLevel === "sedentary" && calories > 400) {
    score -= 6;
  }

  if (profile.age >= 50 && fiber >= 5) score += 4;
  if (profile.age > 0 && profile.age < 18 && calories < 180) score -= 4;

  if (profile.targetWeight) {
    if (
      profile.goal === "weight-loss" &&
      profile.targetWeight < profile.weight &&
      calories <= 300
    ) {
      score += 4;
    }
    if (
      profile.goal === "weight-gain" &&
      profile.targetWeight > profile.weight &&
      calories >= 300
    ) {
      score += 4;
    }
  }

  return { product, score, matchReasons, goalExplanation };
}

/* ==========================================================================
   Responsible Weight-Goal Timelines
   Provides realistic, non-guaranteed guidance based on customer metrics & age
   ========================================================================== */

export interface TimelineGuidance {
  isTeenager: boolean;
  hasEnoughData: boolean;
  timelineEstimate: string | null;
  guidanceText: string;
  disclaimer: string;
}

export function getResponsibleTimelineGuidance(profile: HealthProfile): TimelineGuidance {
  const isTeenager = profile.age > 0 && profile.age < 18;

  // Strict Rule: Do not apply adult calorie or weight-change recommendations to teenagers as if they were adults
  if (isTeenager) {
    return {
      isTeenager: true,
      hasEnoughData: true,
      timelineEstimate: null,
      guidanceText:
        "For growing adolescents and teenagers under 18, nutritional needs are unique and focus on healthy physical development and sustained vitality rather than restrictive calorie targets. We emphasize balanced, nutrient-dense whole foods (fresh fruits, vegetables, whole grains, clean proteins) and recommend consulting a qualified pediatrician or registered dietitian for personalized advice.",
      disclaimer: "General educational guidance. Individual growth and energy requirements vary.",
    };
  }

  // Adult guidance
  switch (profile.goal) {
    case "weight-loss": {
      if (profile.targetWeight && profile.targetWeight < profile.weight) {
        const diffKg = Number((profile.weight - profile.targetWeight).toFixed(1));
        // Safe, gradual weight loss is commonly around 0.5–1.0 kg per week for appropriate adults
        const minWeeks = Math.max(1, Math.round(diffKg / 1.0));
        const maxWeeks = Math.max(minWeeks, Math.round(diffKg / 0.5));

        return {
          isTeenager: false,
          hasEnoughData: true,
          timelineEstimate: `Approx. ${minWeeks}–${maxWeeks} weeks (Estimated gradual guideline)`,
          guidanceText: `Targeting a gradual change of ${diffKg} kg. For healthy adults, safe and sustainable weight loss is commonly around 0.5–1.0 kg per week through a moderate calorie deficit, wholesome nutrition, and regular activity. Individual progress varies and is not linear.`,
          disclaimer: "Realistic, non-guaranteed estimate. Not a medical guarantee or clinical prescription.",
        };
      }
      return {
        isTeenager: false,
        hasEnoughData: false,
        timelineEstimate: null,
        guidanceText:
          "Enter your optional target weight to calculate an estimated gradual timeline (commonly 0.5–1.0 kg/week for adults). Safe progress varies according to personal metabolism and consistency.",
        disclaimer: "More information needed (optional target weight).",
      };
    }

    case "weight-gain": {
      if (profile.targetWeight && profile.targetWeight > profile.weight) {
        const diffKg = Number((profile.targetWeight - profile.weight).toFixed(1));
        return {
          isTeenager: false,
          hasEnoughData: true,
          timelineEstimate: "Gradual progression (~0.25–0.5 kg/week)",
          guidanceText: `Targeting a gradual increase of ${diffKg} kg. For healthy adults, weight gain is best approached steadily (approx. 0.25–0.5 kg/week) using calorie-dense wholesome foods like nuts, seeds, complex grains, and clean proteins rather than rapid weight spikes.`,
          disclaimer: "Realistic, non-guaranteed guidance. We avoid promising fixed deadlines as progress depends on individual metabolic adaptation.",
        };
      }
      return {
        isTeenager: false,
        hasEnoughData: true,
        timelineEstimate: "Gradual, steady increase",
        guidanceText:
          "For healthy weight gain, aim for a steady surplus of nutrient-dense whole foods. We avoid promising a fixed deadline or guaranteed amount of gain, as metabolic rates and lean tissue responses differ between individuals.",
        disclaimer: "Realistic, non-guaranteed guideline.",
      };
    }

    case "muscle-building": {
      return {
        isTeenager: false,
        hasEnoughData: true,
        timelineEstimate: "Progressive adaptation (resistance training dependent)",
        guidanceText:
          "Muscle hypertrophy is a gradual physiological adaptation driven by consistent resistance training, progressive overload, adequate sleep, and sufficient daily protein. Lean muscle gains vary widely among adults (typically 0.2–0.5 kg/month for training individuals); therefore, we do not promise a fixed amount of progress or a guaranteed deadline.",
        disclaimer: "Realistic, non-guaranteed guidance. Results depend on training history, genetics, and recovery.",
      };
    }

    case "maintain-weight":
    case "healthy-eating":
    default: {
      return {
        isTeenager: false,
        hasEnoughData: true,
        timelineEstimate: "Ongoing lifestyle wellness",
        guidanceText:
          "Your goal is balanced, sustainable nourishment without weight modification. Maintain consistent vitality with fresh fruits, crisp salads, clean proteins, and proper hydration.",
        disclaimer: "Everyday lifestyle guidance.",
      };
    }
  }
}

