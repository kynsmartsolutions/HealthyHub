export interface WhyFeature {
  title: string;
  description: string;
  icon: "fresh" | "custom" | "choice" | "nutrition" | "order" | "subscription";
}

export const whyFeatures: WhyFeature[] = [
  {
    title: "Fresh Ingredients",
    description: "Fruit and vegetables sourced daily, prepped only after you order.",
    icon: "fresh",
  },
  {
    title: "Customizable Food Options",
    description: "Swap ingredients, adjust portions and build a bowl that fits your day.",
    icon: "custom",
  },
  {
    title: "Veg & Non-Veg Choices",
    description: "Clearly labelled vegetarian and non-vegetarian options across the menu.",
    icon: "choice",
  },
  {
    title: "Nutrition Information",
    description: "Calories and protein shown up front, so you always know what you are eating.",
    icon: "nutrition",
  },
  {
    title: "Convenient Online Ordering",
    description: "Browse, choose and check out in a few taps — no queues, no waiting.",
    icon: "order",
  },
  {
    title: "Flexible Subscriptions",
    description: "Weekly and monthly healthy-eating plans that you can pause whenever you need.",
    icon: "subscription",
  },
];

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  meta: string;
}

export const testimonials: Testimonial[] = [
  {
    id: "t1",
    quote:
      "The custom fruit bowl builder is fantastic. I get to pick fresh papaya, pomegranate, and chia seeds with cold coconut water. Packed ice-cold and crisp for pickup in Indiranagar.",
    author: "Priya Raman",
    meta: "Indiranagar · Regular Customer",
  },
  {
    id: "t2",
    quote:
      "Finally a healthy food service that doesn't skimp on real grilled chicken and boiled eggs. Nutritional macros are clearly listed, which makes calorie tracking effortless.",
    author: "Rohan Kulkarni",
    meta: "Koramangala · Fitness Enthusiast",
  },
  {
    id: "t3",
    quote:
      "The 14-day subscription made my work lunches seamless. I really appreciate the honest policy: manual renewal with zero automatic card deductions.",
    author: "Dr. Ananya Sen",
    meta: "Whitefield · Working Professional",
  },
];

export interface Faq {
  q: string;
  a: string;
}

export const faqs: Faq[] = [
  {
    q: "Can I place an order on HealthyHub today?",
    a: "Yes! You can browse our full menu, add bowls or meals to your cart, pick a pickup time slot, and check out with Cash on Pickup or test payments without requiring any account login.",
  },
  {
    q: "How do I choose the best meal or bowl for my dietary goals?",
    a: "Browse our menu and filter by Veg, Non-Veg, Fruit Bowls, or Healthy Meals. Each item displays real calories, proteins, and macro nutrients so you always know what fits your nutrition targets.",
  },
  {
    q: "Do you offer both vegetarian and non-vegetarian options?",
    a: "Yes. Every category and dish is clearly tagged with green or red dietary badges, and our kitchen maintains strictly segregated preparation stations and utensils.",
  },
  {
    q: "How are calories and nutrition calculated?",
    a: "Every dish displays calories, protein, carbs, and fats. You can also configure your personalized Health Profile to receive goal-tailored recommendations matching your daily calorie targets.",
  },
  {
    q: "How do weekly and monthly subscriptions work?",
    a: "Choose from 7-day, 14-day, or 30-day plans with your preferred daily pickup slot. You can pause or skip days anytime with 24 hours notice, and renewal is manual with zero auto-debit.",
  },
];
