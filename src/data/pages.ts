export interface PageContent {
  key: string;
  title: string;
  eyebrow: string;
  lead: string;
  feature: string;
  bullets: string[];
}

export const pages: Record<string, PageContent> = {
  customize: {
    key: "customize",
    title: "Customize Your Bowl",
    eyebrow: "Interactive Bowl Builder",
    lead: "Pick your vessel style, choose your bowl size, and hand-pick your favorite fresh fruits, greens, and crunchy toppings with real-time gram weight and pricing calculation.",
    feature: "Handcrafted to Order",
    bullets: [
      "Select authentic vessels: Glass, Eco Coconut, Ceramic, or Wooden bowl",
      "Choose portion size with live capacity limit tracking (Small, Regular, Large)",
      "Layer 20+ seasonal fruits, crisp veggies, seeds, nuts, and natural dressings",
      "Real-time calorie, protein, and pricing updates as you build",
    ],
  },
  meals: {
    key: "meals",
    title: "Healthy Meals",
    eyebrow: "Balanced Plates",
    lead: "Nutritious lunch and dinner plates with controlled portions, clearly marked vegetarian and high-protein options, and complete macro breakdowns.",
    feature: "Nutritional Balance",
    bullets: [
      "High-protein plates featuring grilled chicken, paneer, and boiled eggs",
      "Wholesome grain bowls with quinoa, brown rice, and fresh vegetables",
      "Interactive add-ons and sides with immediate price and macro updates",
      "Zero added refined sugars, synthetic food colors, or artificial preservatives",
    ],
  },
  subscriptions: {
    key: "subscriptions",
    title: "Healthy Subscriptions",
    eyebrow: "Weekly & Monthly Plans",
    lead: "Enjoy fresh, chef-curated bowls and balanced plates ready for daily pickup at our kitchen. Flexible scheduling, manual renewal, and zero hidden auto-debits.",
    feature: "Clean Food on Autopilot",
    bullets: [
      "Curated 7-day, 14-day, and 30-day healthy-eating plans",
      "Convenient daily pickup slots for breakfast, lunch, or evening",
      "Pause, skip, or resume pickup days anytime with 24 hours notice",
      "Transparent manual renewals with zero automatic card deductions",
    ],
  },
  about: {
    key: "about",
    title: "About HealthyHub",
    eyebrow: "Our Mission & Philosophy",
    lead: "HealthyHub was founded with a clear conviction: wholesome food should be freshly prepared, honestly labeled, and delightfully accessible without synthetic sweeteners or chemical shortcuts.",
    feature: "Kitchen & Quality Standards",
    bullets: [
      "Seasonal farm-fresh fruits and vegetables triple-filtered and ozonated daily",
      "Strictly segregated vegetarian and non-vegetarian preparation areas and cutlery",
      "Eco-friendly, food-grade biodegradable bowls and temperature-sealed outer packaging",
      "Prepared to order from our central kitchen hub in Indiranagar, Bengaluru",
    ],
  },
  contact: {
    key: "contact",
    title: "Customer Support & Contact",
    eyebrow: "We Are Here To Help",
    lead: "Have a question about your order, pickup time slots, or custom subscription? Our Bengaluru kitchen support desk is ready to assist you every day from 7:00 AM to 10:00 PM IST.",
    feature: "Customer Care Desk",
    bullets: [
      "Searchable FAQ library covering ordering, pickup, and nutrition",
      "In-app support request desk generating trackable ticket numbers (#TKT-XXXXXX)",
      "Direct order rating and culinary feedback submission",
      "Dedicated response team operating throughout kitchen preparation hours",
    ],
  },
  faq: {
    key: "faq",
    title: "Frequently Asked Questions",
    eyebrow: "Help & Knowledge Base",
    lead: "Clear, instant answers to the questions customers ask most about food preparation, pickup slots, payment options, and subscriptions.",
    feature: "Verified Guidance",
    bullets: [
      "Comprehensive answers on custom bowl customization and ingredients",
      "Pickup slot schedules across morning, lunch, evening, and dinner",
      "Transparent payment policies, cash on pickup, and test simulators",
      "Subscription pause guidelines and pro-rata refund policies",
    ],
  },
  nutrition: {
    key: "nutrition",
    title: "Nutrition & Wellness Philosophy",
    eyebrow: "Macro Transparency",
    lead: "Every dish at HealthyHub lists calculated calories, protein, carbohydrates, and fats. Build your personal Health Profile to receive meal recommendations aligned with your fitness goals.",
    feature: "Science-Backed Standards",
    bullets: [
      "Custom health profile calculating your personal BMR and TDEE calorie targets",
      "Strict allergen exclusion filters ensuring customized suggestions remain safe",
      "High-protein options engineered to support sustained energy and muscle recovery",
      "General healthy-eating guidance designed for balanced, long-term wellness",
    ],
  },
  privacy: {
    key: "privacy",
    title: "Privacy Policy",
    eyebrow: "Data Protection",
    lead: "HealthyHub is designed around user privacy and trust. We do not require account registration or logins to browse and order, and your preferences remain stored directly on your device.",
    feature: "Privacy Principles",
    bullets: [
      "No invasive tracking pixels, advertising cookies, or third-party data broker sales",
      "Health profile and order histories are safely retained in your browser's local storage",
      "We never store sensitive credit card numbers or banking passwords",
      "You have full control to reset or clear your stored profile data at any time",
    ],
  },
  terms: {
    key: "terms",
    title: "Terms of Service",
    eyebrow: "Customer Agreement",
    lead: "Clear, fair, and transparent guidelines governing ordering, food hygiene standards, pickup slots, and subscription renewals.",
    feature: "Fair Customer Terms",
    bullets: [
      "Orders can be modified or cancelled within 10 minutes prior to ingredient prep",
      "Fresh food is perishable and packed in temperature-protective packaging for pickup",
      "Subscription plans require manual customer confirmation for renewal — zero auto-debit",
      "Pro-rata refunds are provided for unserved subscription days with 24h notice",
    ],
  },
};

export const getPage = (key: string): PageContent => pages[key] ?? pages.about;
