export interface FaqItem {
  q: string;
  a: string;
  category: "ordering" | "pickup" | "payments" | "subscriptions" | "cancellations" | "hygiene";
}

export const detailedFaqs: FaqItem[] = [
  // Ordering
  {
    category: "ordering",
    q: "How do I order fresh fruit bowls or salads?",
    a: "Browse our Explore Menu or Nearby Shops on the homepage. Filter by Veg or Non-Veg, select your favourite bowl, add optional nutrient-packed sides or dressings, and click 'Add to Cart'. You can easily review and adjust quantities at checkout.",
  },
  {
    category: "ordering",
    q: "Can I add protein sides or extra toppings to healthy meals?",
    a: "Yes! On any healthy meal card (and on the dedicated Healthy Meals page at /meals), you can toggle sides like extra grilled chicken, low-fat paneer, boiled eggs, or avocado with immediate price and macro updates.",
  },
  {
    category: "ordering",
    q: "Is an account or login required to place an order?",
    a: "No! HealthyHub supports seamless guest checkout. Simply enter your pickup details, contact phone, and time slot at checkout. Your order history is saved locally in your browser so you can track it anytime.",
  },

  // Pickup
  {
    category: "pickup",
    q: "What pickup time slots are available?",
    a: "Choose a convenient pickup window at checkout: Breakfast (7:30 AM - 9:00 AM), Lunch (12:30 PM - 2:00 PM), Evening Snack (4:30 PM - 6:00 PM), or Dinner (7:30 PM - 9:00 PM). Instant preparation within 30-45 minutes is also available for immediate orders.",
  },
  {
    category: "pickup",
    q: "How does pickup work at the kitchen?",
    a: "Select your pickup date and time slot at checkout, then collect your order from the HealthyHub kitchen counter. There are no delivery fees, and your food is packed fresh for the journey home.",
  },
  {
    category: "pickup",
    q: "How is food packed to stay fresh during transit?",
    a: "All items are packed in eco-friendly, food-grade biodegradable containers with thermal-insulated outer pouches to maintain temperature, crispness, and moisture on the way home.",
  },

  // Payments
  {
    category: "payments",
    q: "What payment options does HealthyHub accept?",
    a: "We support Cash on Pickup and Online Payments including UPI (Google Pay, PhonePe, Paytm, BHIM), Credit/Debit Cards, and Net Banking.",
  },
  {
    category: "payments",
    q: "How does payment processing work?",
    a: "We support secure UPI, Cards, Net Banking, and Cash on Pickup at the kitchen counter.",
  },
  {
    category: "payments",
    q: "How do promo codes work?",
    a: "Promo codes are created by each kitchen in its shop portal. Enter an active code in the cart drawer or at checkout; the discount is validated against that kitchen's live offer and deducted before taxes.",
  },

  // Subscriptions
  {
    category: "subscriptions",
    q: "How do weekly and monthly subscriptions work?",
    a: "Subscriptions provide recurring daily fresh meals or bowls at discounted rates. You select your plan duration (7, 14, or 30 days), dietary preference (Veg/Non-Veg), and preferred daily pickup slot. Meals are prepared fresh each morning and ready at the kitchen counter.",
  },
  {
    category: "subscriptions",
    q: "Will my card be charged automatically upon renewal?",
    a: "No! We believe in transparent customer respect. Subscriptions do NOT have hidden auto-debit. Renewal requires your explicit manual confirmation before a new cycle starts.",
  },
  {
    category: "subscriptions",
    q: "Can I pause or skip days if I am traveling?",
    a: "Yes! You can pause your subscription or skip specific days directly from the Subscriptions management page with 24 hours advance notice before the next scheduled pickup. Unused days are extended automatically.",
  },

  // Cancellations & Refunds
  {
    category: "cancellations",
    q: "Can I cancel an order after placing it?",
    a: "You can cancel an order within 10 minutes of placement before our kitchen begins washing and cutting ingredients. Once food preparation begins, cancellations cannot be processed to avoid food waste.",
  },
  {
    category: "cancellations",
    q: "What is your refund policy for subscriptions?",
    a: "If you need to terminate an active subscription early, we provide a pro-rata refund for all remaining unserved pickup days, minus applied bulk discount adjustments. Please notify support 24 hours in advance.",
  },

  // Hygiene
  {
    category: "hygiene",
    q: "What kitchen hygiene standards does HealthyHub follow?",
    a: "Our kitchen strictly follows FSSAI hygiene guidelines. Fruits and vegetables undergo triple-filtered ozone washing. Veg and non-veg preparation stations and utensils are completely segregated, and our kitchen staff wear hairnets, gloves, and masks at all times.",
  },
];
