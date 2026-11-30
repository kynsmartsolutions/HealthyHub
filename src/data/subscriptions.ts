export interface SubscriptionPlan {
  id: string;
  name: string;
  tagline: string;
  durationDays: number;
  durationLabel: string;
  frequency: string;
  price: number;
  originalPrice: number;
  savings: number;
  badge?: string;
  includedItems: string[];
  benefits: string[];
  recommendedFor: string;
}

export const subscriptionPlans: SubscriptionPlan[] = [
  {
    id: "weekly-starter",
    name: "7-Day Wellness Kickstart",
    tagline: "Experience the vitality of clean eating with daily hand-crafted bowls.",
    durationDays: 7,
    durationLabel: "7 Days (Weekly)",
    frequency: "Daily fresh pickup (1 meal or bowl / day)",
    price: 1499,
    originalPrice: 1850,
    savings: 351,
    badge: "Popular Starter",
    includedItems: [
      "7 Chef-prepared fruit bowls or protein salads",
      "Choice of custom seasonal ingredients",
      "Free daily pickup included",
      "Eco-friendly reusable insulated container",
    ],
    benefits: [
      "100% freshly cut every morning",
      "Pause, skip or reschedule days with 24h notice",
      "No artificial preservatives or added sugars",
      "Fixed price protection for your week",
    ],
    recommendedFor: "Individuals building a daily healthy breakfast or lunch routine.",
  },
  {
    id: "biweekly-habit",
    name: "14-Day Healthy Habit",
    tagline: "Two weeks of consistent clean fuel for improved digestion, focus & energy.",
    durationDays: 14,
    durationLabel: "14 Days (2 Weeks)",
    frequency: "2 Pickups daily (1 Warm meal + 1 Fresh bowl)",
    price: 2799,
    originalPrice: 3550,
    savings: 751,
    badge: "Best Value",
    includedItems: [
      "14 Balanced hot meals (quinoa, paneer, chicken or lentils)",
      "14 Refreshing fruit or crisp salad bowls",
      "Complimentary cold-pressed wellness shots (×4)",
      "Dedicated priority kitchen pickup queue",
    ],
    benefits: [
      "Dual daily pickups to ensure maximum crunch & warmth",
      "Full macro & calorie tracking report included",
      "Flexible weekend skip option",
      "Priority support from Bengaluru Kitchen Hub",
    ],
    recommendedFor: "Working professionals and fitness enthusiasts wanting complete lunch & evening fuel.",
  },
  {
    id: "monthly-transformation",
    name: "30-Day Total Transformation",
    tagline: "A month of chef-curated nutrition to achieve your weight & wellness goals.",
    durationDays: 30,
    durationLabel: "30 Days (Monthly)",
    frequency: "Daily customized meals & bowls (Mon–Sun)",
    price: 5499,
    originalPrice: 7299,
    savings: 1800,
    badge: "Ultimate Plan",
    includedItems: [
      "30 High-protein meals or signature bowls",
      "Weekly rotating gourmet seasonal specials",
      "Free weekly cold-pressed juice detox pack (×4)",
      "Free digital consultation with certified dietitian",
    ],
    benefits: [
      "Complete flexibility: pause up to 10 days during travel",
      "Highest savings (over 25% off à la carte menu)",
      "Guaranteed priority pickup slot at the kitchen",
      "Exclusive seasonal fruit & exotic topping access",
    ],
    recommendedFor: "Committed health champions aiming for sustainable weight loss or muscle building.",
  },
];

export interface ActiveSubscription {
  id: string; // SUB-XXXXXX
  createdAt: string;
  planId: string;
  planName: string;
  durationDays: number;
  price: number;
  customerName: string;
  phone: string;
  dietPreference: "veg" | "non-veg" | "mixed" | "high-protein";
  deliveryDays: "all-days" | "weekdays-only";
  startDate: string;
  status: "active" | "paused" | "completed";
  nextDeliveryDate: string;
  remainingDeliveries: number;
}

const SUBSCRIPTIONS_STORAGE_KEY = "healthyhub_subscriptions";

export function getSavedSubscriptions(): ActiveSubscription[] {
  try {
    const raw = localStorage.getItem(SUBSCRIPTIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveSubscription(sub: ActiveSubscription): void {
  try {
    const all = getSavedSubscriptions();
    const updated = [sub, ...all.filter((s) => s.id !== sub.id)];
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function toggleSubscriptionPause(subId: string): ActiveSubscription | null {
  try {
    const all = getSavedSubscriptions();
    let result: ActiveSubscription | null = null;
    const updated = all.map((s) => {
      if (s.id === subId) {
        result = {
          ...s,
          status: (s.status === "active" ? "paused" : "active") as "active" | "paused",
        };
        return result;
      }
      return s;
    });
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(updated));
    return result;
  } catch {
    return null;
  }
}

