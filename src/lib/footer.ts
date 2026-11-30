import { cachedStaticQuery, invalidateStaticCache } from "./adminOps";
import { supabase } from "./supabase";

export const SOCIAL_PLATFORMS = [
  "instagram",
  "facebook",
  "twitter",
  "youtube",
  "linkedin",
  "website",
] as const;

export type FooterSocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export interface FooterLink {
  id: string;
  label: string;
  url: string;
  visible: boolean;
}

export interface FooterSocialLink extends FooterLink {
  platform: FooterSocialPlatform;
}

export interface FooterSection {
  id: string;
  title: string;
  visible: boolean;
  links: FooterLink[];
}

export interface FooterContent {
  description: string;
  address: string;
  phone: string;
  email: string;
  openingHours: string;
  contactVisible: boolean;
  socialVisible: boolean;
  socials: FooterSocialLink[];
  sections: FooterSection[];
  legalVisible: boolean;
  legalLinks: FooterLink[];
}

const PLATFORM_LABELS: Record<FooterSocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  twitter: "X (Twitter)",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  website: "Website",
};

export const DEFAULT_FOOTER_CONTENT: FooterContent = {
  description:
    "Fresh fruit bowls, customizable bowls, salads, healthy meals, protein foods, juices and snacks — made to order.",
  address: "100 Feet Road, Indiranagar, Bengaluru",
  phone: "",
  email: "",
  openingHours: "7:00 AM – 10:00 PM IST",
  contactVisible: true,
  socialVisible: true,
  socials: [
    { id: "instagram", label: "Instagram", platform: "instagram", url: "", visible: true },
    { id: "facebook", label: "Facebook", platform: "facebook", url: "", visible: true },
    { id: "twitter", label: "X (Twitter)", platform: "twitter", url: "", visible: true },
    { id: "youtube", label: "YouTube", platform: "youtube", url: "", visible: true },
  ],
  sections: [
    {
      id: "explore",
      title: "Explore",
      visible: true,
      links: [
        { id: "browse-shops", label: "Browse Shops", url: "/shops", visible: true },
        { id: "explore-menu", label: "Explore Menu", url: "/menu", visible: true },
        { id: "healthy-meals", label: "Healthy Meals", url: "/meals", visible: true },
        { id: "subscriptions", label: "Subscriptions", url: "/subscriptions", visible: true },
      ],
    },
    {
      id: "company",
      title: "Company",
      visible: true,
      links: [
        { id: "about-us", label: "About Us", url: "/about", visible: true },
        { id: "contact", label: "Contact", url: "/contact", visible: true },
        { id: "faqs", label: "FAQs", url: "/faq", visible: true },
        { id: "nutrition-approach", label: "Nutrition Approach", url: "/nutrition", visible: true },
      ],
    },
    {
      id: "categories",
      title: "Categories",
      visible: true,
      links: [
        {
          id: "fresh-fruit-bowls",
          label: "Fresh Fruit Bowls",
          url: "/category/fresh-fruit-bowls",
          visible: true,
        },
        {
          id: "custom-fruit-bowls",
          label: "Custom Fruit Bowls",
          url: "/category/custom-fruit-bowls",
          visible: true,
        },
        {
          id: "vegetarian-salads",
          label: "Vegetarian Salads",
          url: "/category/vegetarian-salads",
          visible: true,
        },
        {
          id: "non-vegetarian-salads",
          label: "Non-Vegetarian Salads",
          url: "/category/non-vegetarian-salads",
          visible: true,
        },
        {
          id: "healthy-meals-category",
          label: "Healthy Meals",
          url: "/category/healthy-meals",
          visible: true,
        },
      ],
    },
  ],
  legalVisible: true,
  legalLinks: [
    { id: "privacy-policy", label: "Privacy Policy", url: "/privacy", visible: true },
    { id: "terms-of-service", label: "Terms of Service", url: "/terms", visible: true },
    { id: "legal-faqs", label: "FAQs", url: "/faq", visible: true },
  ],
};

export function makeFooterId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}

export function cloneFooterContent(content: FooterContent): FooterContent {
  return {
    ...content,
    socials: content.socials.map((social) => ({ ...social })),
    sections: content.sections.map((section) => ({
      ...section,
      links: section.links.map((link) => ({ ...link })),
    })),
    legalLinks: content.legalLinks.map((link) => ({ ...link })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function normalizePlatform(value: unknown, label: string): FooterSocialPlatform {
  if (SOCIAL_PLATFORMS.includes(value as FooterSocialPlatform)) {
    return value as FooterSocialPlatform;
  }

  const normalized = label.toLowerCase();
  if (normalized.includes("insta")) return "instagram";
  if (normalized.includes("face")) return "facebook";
  if (normalized.includes("twitter") || normalized === "x" || normalized.includes("x (")) {
    return "twitter";
  }
  if (normalized.includes("you")) return "youtube";
  if (normalized.includes("linked")) return "linkedin";
  return "website";
}

function normalizeLinks(value: unknown, fallback: readonly FooterLink[]): FooterLink[] {
  if (!Array.isArray(value)) {
    return fallback.map((link) => ({ ...link }));
  }

  return value
    .filter(isRecord)
    .map((item, index) => ({
      id: readText(item.id) || fallback[index]?.id || makeFooterId("link"),
      label: readText(item.label),
      url: readText(item.url).trim(),
      visible: readBoolean(item.visible, true),
    }))
    .filter((link) => link.label.trim().length > 0 || link.url.length > 0);
}

function normalizeSocials(value: unknown, fallback: readonly FooterSocialLink[]): FooterSocialLink[] {
  if (!Array.isArray(value)) {
    return fallback.map((social) => ({ ...social }));
  }

  return value
    .filter(isRecord)
    .map((item, index) => {
      const label = readText(item.label);
      const platform = normalizePlatform(item.platform, label);
      return {
        id: readText(item.id) || fallback[index]?.id || makeFooterId(platform),
        label: label.trim() || PLATFORM_LABELS[platform],
        platform,
        url: readText(item.url).trim(),
        visible: readBoolean(item.visible, true),
      };
    });
}

export function normalizeFooterContent(value: unknown): FooterContent {
  if (!isRecord(value)) {
    return cloneFooterContent(DEFAULT_FOOTER_CONTENT);
  }

  const rawSections = Array.isArray(value.sections) ? value.sections.filter(isRecord) : [];
  const sections = DEFAULT_FOOTER_CONTENT.sections.map((fallbackSection) => {
    const section =
      rawSections.find((item) => readText(item.id) === fallbackSection.id) ??
      rawSections.find((item) => readText(item.title) === fallbackSection.title);

    if (!section) {
      return {
        ...fallbackSection,
        links: fallbackSection.links.map((link) => ({ ...link })),
      };
    }

    return {
      id: fallbackSection.id,
      title: readText(section.title).trim() || fallbackSection.title,
      visible: readBoolean(section.visible, fallbackSection.visible),
      links: normalizeLinks(section.links, fallbackSection.links),
    };
  });

  return {
    description: readText(value.description, DEFAULT_FOOTER_CONTENT.description),
    address: readText(value.address, DEFAULT_FOOTER_CONTENT.address).trim(),
    phone: readText(value.phone, DEFAULT_FOOTER_CONTENT.phone).trim(),
    email: readText(value.email, DEFAULT_FOOTER_CONTENT.email).trim(),
    openingHours: readText(value.openingHours, DEFAULT_FOOTER_CONTENT.openingHours).trim(),
    contactVisible: readBoolean(value.contactVisible, DEFAULT_FOOTER_CONTENT.contactVisible),
    socialVisible: readBoolean(value.socialVisible, DEFAULT_FOOTER_CONTENT.socialVisible),
    socials: normalizeSocials(value.socials, DEFAULT_FOOTER_CONTENT.socials),
    sections,
    legalVisible: readBoolean(value.legalVisible, DEFAULT_FOOTER_CONTENT.legalVisible),
    legalLinks: normalizeLinks(value.legalLinks, DEFAULT_FOOTER_CONTENT.legalLinks),
  };
}

export function safeFooterHref(url: string): string {
  const value = url.trim();
  if (!value) return "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^(mailto|tel):/i.test(value)) return value;
  if (value === "#") return "#";
  return "";
}

export function isSafeFooterUrl(url: string): boolean {
  const value = url.trim();
  return value.length === 0 || safeFooterHref(value).length > 0;
}

const FOOTER_CACHE_KEY = "footer_content";

export async function loadFooterContent(): Promise<{
  content: FooterContent;
  error: Error | null;
}> {
  try {
    const content = await cachedStaticQuery(FOOTER_CACHE_KEY, async () => {
      const { data, error } = await supabase
        .from("site_footer")
        .select("content")
        .eq("id", "main")
        .maybeSingle();

      if (error) throw new Error(error.message);
      return normalizeFooterContent(data?.content);
    });

    return { content, error: null };
  } catch (error) {
    return {
      content: cloneFooterContent(DEFAULT_FOOTER_CONTENT),
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

export async function saveFooterContent(
  content: FooterContent,
  updatedBy?: string
): Promise<{ content: FooterContent; error: Error | null }> {
  const normalized = normalizeFooterContent(content);

  const { error } = await supabase.from("site_footer").upsert(
    {
      id: "main",
      content: normalized,
      updated_at: new Date().toISOString(),
      updated_by: updatedBy || null,
    },
    { onConflict: "id" }
  );

  if (!error) invalidateStaticCache(FOOTER_CACHE_KEY);

  return {
    content: normalized,
    error: error ? new Error(error.message) : null,
  };
}
