export interface NavLink {
  label: string;
  to: string;
}

export const navLinks: NavLink[] = [
  { label: "Home", to: "/" },
  { label: "Shops", to: "/shops" },
  { label: "Explore Menu", to: "/menu" },
  { label: "Healthy Meals", to: "/meals" },
  { label: "Subscriptions", to: "/subscriptions" },
  { label: "Contact", to: "/contact" },
];

export const footerLinks = {
  explore: [
    { label: "Browse Shops", to: "/shops" },
    { label: "Explore Menu", to: "/menu" },
    { label: "Healthy Meals", to: "/meals" },
    { label: "Subscriptions", to: "/subscriptions" },
  ],
  company: [
    { label: "About Us", to: "/about" },
    { label: "Contact", to: "/contact" },
    { label: "FAQs", to: "/faq" },
    { label: "Nutrition Approach", to: "/nutrition" },
  ],
  legal: [
    { label: "Privacy Policy", to: "/privacy" },
    { label: "Terms of Service", to: "/terms" },
  ],
};
