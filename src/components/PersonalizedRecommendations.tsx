import { useEffect, useMemo, useState } from "react";
import type { Product } from "../data/products";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import { useHealthProfile } from "../context/HealthProfileContext";
import { fetchAiRecommendations, type AiRecommendation } from "../lib/aiRecommendations";
import { isAllergenSafe, scoreProductForProfile } from "../lib/nutrition";
import { MenuProductCard } from "./MenuProductCard";

interface Props {
  onOpenProduct: (product: Product) => void;
}

type FilterType = "all" | "veg" | "non-veg";

export function PersonalizedRecommendations({ onOpenProduct }: Props) {
  const { profile, isConfigured, metrics, openProfileModal } = useHealthProfile();
  const { products } = useCustomerCatalog();
  const [dietFilter, setDietFilter] = useState<FilterType>("all");
  const [showAvailableOnly, setShowAvailableOnly] = useState(true);
  const [aiPicks, setAiPicks] = useState<AiRecommendation[]>([]);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRetryKey, setAiRetryKey] = useState(0);

  // Score all products according to health profile & goal
  const scoredProducts = useMemo(() => {
    if (!profile) return [];

    return products
      .map((p) => scoreProductForProfile(p, profile))
      .filter((sp): sp is NonNullable<typeof sp> => sp !== null)
      .filter((sp) => {
        if (dietFilter === "veg" && sp.product.diet !== "veg") return false;
        if (dietFilter === "non-veg" && sp.product.diet !== "non-veg") return false;
        if (showAvailableOnly && sp.product.availability === "sold-out") return false;
        return true;
      })
      .sort((a, b) => b.score - a.score);
  }, [profile, products, dietFilter, showAvailableOnly]);

  // "Recommended for You" (top 4 overall highest scored)
  const topRecommended = useMemo(() => {
    return scoredProducts.slice(0, 4);
  }, [scoredProducts]);

  // "Matches Your Goal" (next 4 that strongly highlight their specific goal)
  const goalMatches = useMemo(() => {
    return scoredProducts.slice(4, 8);
  }, [scoredProducts]);

  // Safe alternatives from current catalogue if no in-stock goal matches exist
  const safeAlternatives = useMemo(() => {
    if (!profile) return [];
    return products
      .filter((p) => isAllergenSafe(p, profile.allergens))
      .filter((p) => {
        if (profile.dietaryPreference === "veg" && p.diet !== "veg") return false;
        if (profile.dietaryPreference === "non-veg" && p.diet !== "non-veg") return false;
        return true;
      })
      .slice(0, 4);
  }, [profile, products]);

  const baselineRecommendationIds = useMemo(() => {
    if (!profile) return [];
    return products
      .map((product) => scoreProductForProfile(product, profile))
      .filter((scored): scored is NonNullable<typeof scored> => scored !== null)
      .filter((scored) => scored.product.availability !== "sold-out")
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((scored) => scored.product.id);
  }, [profile, products]);

  useEffect(() => {
    if (!isConfigured || !profile) {
      setAiPicks([]);
      setAiSummary(null);
      setAiError(null);
      setAiLoading(false);
      return;
    }

    let cancelled = false;
    setAiLoading(true);
    setAiError(null);

    fetchAiRecommendations(profile, products, baselineRecommendationIds)
      .then((result) => {
        if (cancelled) return;
        setAiPicks(result.picks);
        setAiSummary(result.summary);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setAiPicks([]);
        setAiSummary(null);
        setAiError(
          "AI Chef Picks are unavailable right now. These recommendations are generated from the HealthyHub catalogue using your saved profile, goal, and allergies.",
        );
        if (import.meta.env.DEV) {
          console.warn("AI recommendations unavailable", error);
        }
      })
      .finally(() => {
        if (!cancelled) setAiLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [aiRetryKey, baselineRecommendationIds, isConfigured, profile, products]);

  const visibleAiPicks = useMemo(
    () =>
      aiPicks.filter(
        ({ product }) => dietFilter === "all" || product.diet === dietFilter,
      ),
    [aiPicks, dietFilter],
  );

  const goalName = profile
    ? profile.goal
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    : "Your Goal";

  if (!isConfigured || !profile) {
    return (
      <section className="recommendations-cta-card" aria-label="Personalized nutrition guidance">
        <div className="recommendations-cta-card__content">
          <span className="eyebrow">Smart HealthyHub Assistant</span>
          <h2>Want Food Tailored to Your Body &amp; Goals?</h2>
          <p>
            Configure your Health Profile in 30 seconds with your age, height, weight, fitness goal, and allergies to see personalized meal matches and calculated daily calories. No account or signup needed.
          </p>
          <div className="recommendations-cta-card__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={openProfileModal}
            >
              Personalize My Recommendations
            </button>
          </div>
        </div>
        <div className="recommendations-cta-card__badge" aria-hidden="true">
          <span className="rec-badge-icon">🎯</span>
          <span>Goal Matching · Macro Targets · Allergen Safe</span>
        </div>
      </section>
    );
  }

  if (topRecommended.length === 0) {
    return (
      <section className="recommendations-section" aria-label="Personalized Food Recommendations">
        <div className="recommendations-section__head">
          <span className="eyebrow">Personalized For You</span>
          <h2>Matches Your Goal: {goalName}</h2>
          <div className="recommendations-empty-alert" role="status">
            <p>
              <strong>No matching food items are currently available in HealthyHub.</strong>
            </p>
            <p>
              Your selected diet preference ({profile.dietaryPreference}) and declared allergens ({profile.allergens.length > 0 ? profile.allergens.join(", ") : "none"}) currently exclude matching menu items.
            </p>
            <p>You can review matching catalogue items below, adjust your preferences, or choose any other food from the menu.</p>
            <button type="button" className="btn btn--ghost btn--sm" onClick={openProfileModal} style={{ marginTop: "0.5rem" }}>
              Adjust Health Profile
            </button>
          </div>
        </div>

        {safeAlternatives.length > 0 && (
          <div className="recommendations-alternatives" style={{ marginTop: "1.5rem" }}>
            <h3 style={{ marginBottom: "1rem", fontSize: "1.1rem" }}>
              Matching Catalogue Dishes
            </h3>
            <ul className="menu-grid recommendations-grid">
            {safeAlternatives.map((product) => (
              <li key={`alt-${product.id}`}>
                <MenuProductCard product={product} onOpen={onOpenProduct} />
                {product.availability === "sold-out" && (
                  <div style={{ marginTop: "0.5rem", padding: "0.375rem 0.75rem", background: "#fef2f2", color: "#dc2626", borderRadius: "6px", fontSize: "0.875rem", fontWeight: 500 }}>
                    Currently Out of Stock
                  </div>
                )}
              </li>
            ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="recommendations-container" aria-label="Personalized Recommendations">
      {/* SECTION 1: Recommended for You */}
      <section className="recommendations-section" aria-labelledby="rec-for-you-title">
        <div className="recommendations-section__head">
          <div>
            <div className="recommendations-profile-pill">
              <span>Goal: <strong>{goalName}</strong></span>
              <span>Daily Target: <strong>{metrics ? `${metrics.targetCalories} kcal` : ""}</strong></span>
              <button
                type="button"
                className="recommendations-profile-edit"
                onClick={openProfileModal}
                title="Edit your Health Profile"
              >
                Edit Profile ✎
              </button>
            </div>
            <h2 id="rec-for-you-title">Recommended for You</h2>
            <p className="recommendations-section__lead">
              Curated dishes aligned with your nutrition target and completely safe from your declared allergens ({profile.allergens.length > 0 ? profile.allergens.join(", ") : "no allergies declared"}). These are optional suggestions — you are always free to choose any food you like.
            </p>
            <div className="recommendations-filters" style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "1rem" }}>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  className={`btn btn--sm ${dietFilter === "all" ? "btn--primary" : "btn--ghost"}`}
                  onClick={() => setDietFilter("all")}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`btn btn--sm ${dietFilter === "veg" ? "btn--primary" : "btn--ghost"}`}
                  onClick={() => setDietFilter("veg")}
                >
                  Veg
                </button>
                <button
                  type="button"
                  className={`btn btn--sm ${dietFilter === "non-veg" ? "btn--primary" : "btn--ghost"}`}
                  onClick={() => setDietFilter("non-veg")}
                >
                  Non-Veg
                </button>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={showAvailableOnly}
                  onChange={(e) => setShowAvailableOnly(e.target.checked)}
                />
                <span>Show available only</span>
              </label>
            </div>
          </div>
        </div>

        <ul className="menu-grid recommendations-grid">
          {topRecommended.map((sp) => (
                <li key={`rec-${sp.product.id}`}>
                  <div className="rec-card-wrap">
                    <MenuProductCard product={sp.product} onOpen={onOpenProduct} />
                    {sp.product.availability === "sold-out" && (
                      <div style={{ marginTop: "0.5rem", padding: "0.375rem 0.75rem", background: "#fef2f2", color: "#dc2626", borderRadius: "6px", fontSize: "0.875rem", fontWeight: 500 }}>
                        Currently Out of Stock
                      </div>
                    )}
                    <div className="rec-card-reason">
                      <span className="rec-reason-icon" aria-hidden="true">🎯</span>
                      <div className="rec-reason-content">
                        <span className="rec-reason-tag">Why this fits your {goalName} goal:</span>
                        <p>{sp.goalExplanation}</p>
                        {sp.matchReasons.length > 0 && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem", marginTop: "0.375rem" }}>
                            {sp.matchReasons.slice(0, 2).map((reason, idx) => (
                              <span key={idx} style={{ fontSize: "0.75rem", padding: "0.125rem 0.5rem", background: "#f0fdf4", color: "#166534", borderRadius: "4px" }}>
                                {reason}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
          ))}
        </ul>
      </section>

      {aiLoading && (
        <section className="recommendations-section" aria-label="AI recommendations loading" aria-live="polite">
          <p className="recommendations-section__lead">
            Building AI meal picks from your saved health profile...
          </p>
        </section>
      )}

      {!aiLoading && visibleAiPicks.length > 0 && (
        <section className="recommendations-section" aria-labelledby="ai-rec-title">
          <div className="recommendations-section__head">
            <div>
              <span className="eyebrow">AI-Powered Selection</span>
              <h2 id="ai-rec-title">AI Chef Picks for You</h2>
              <p className="recommendations-section__lead">
                {aiSummary ? `${aiSummary} ` : ""}
                These are optional suggestions — you always decide what to order. AI picks use the profile saved on this device. Always review the product's ingredients and allergen information before ordering.
              </p>
            </div>
          </div>

          <ul className="menu-grid recommendations-grid">
            {visibleAiPicks.map(({ product, reason }) => (
              <li key={`ai-${product.id}`}>
                <div className="rec-card-wrap">
                  <MenuProductCard product={product} onOpen={onOpenProduct} />
                  <div className="rec-card-reason">
                    <span className="rec-reason-icon rec-reason-icon--ai" aria-hidden="true">AI</span>
                    <div className="rec-reason-content">
                      <span className="rec-reason-tag">Why the AI picked this:</span>
                      <p>{reason}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!aiLoading && aiError && (
        <div className="recommendations-empty-alert" role="status" style={{ marginTop: "1rem" }}>
          <p>{aiError}</p>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setAiRetryKey((key) => key + 1)}
          >
            Retry AI Picks
          </button>
        </div>
      )}

      {/* SECTION 2: Matches Your Goal */}
      {goalMatches.length > 0 && (
        <section className="recommendations-section" aria-labelledby="rec-goal-title">
          <div className="recommendations-section__head">
            <div>
              <span className="eyebrow">Targeted Nutritional Match</span>
              <h2 id="rec-goal-title">Matches Your Goal: {goalName}</h2>
              <p className="recommendations-section__lead">
                Foods rich in specific micronutrients, clean proteins, and healthy energy to power your {goalName.toLowerCase()} plan.
              </p>
            </div>
          </div>

          <ul className="menu-grid recommendations-grid">
            {goalMatches.map((sp) => (
              <li key={`goal-${sp.product.id}`}>
                <div className="rec-card-wrap">
                  <MenuProductCard product={sp.product} onOpen={onOpenProduct} />
                  {sp.product.availability === "sold-out" && (
                    <div style={{ marginTop: "0.5rem", padding: "0.375rem 0.75rem", background: "#fef2f2", color: "#dc2626", borderRadius: "6px", fontSize: "0.875rem", fontWeight: 500 }}>
                      Currently Out of Stock
                    </div>
                  )}
                  <div className="rec-card-reason">
                    <span className="rec-reason-icon" aria-hidden="true">💡</span>
                    <div className="rec-reason-content">
                      <span className="rec-reason-tag">Why this fits your {goalName} goal:</span>
                      <p>{sp.goalExplanation}</p>
                      {sp.matchReasons.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem", marginTop: "0.375rem" }}>
                          {sp.matchReasons.slice(0, 2).map((reason, idx) => (
                            <span key={idx} style={{ fontSize: "0.75rem", padding: "0.125rem 0.5rem", background: "#f0fdf4", color: "#166534", borderRadius: "4px" }}>
                              {reason}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Mandatory Clinical Disclaimer */}
      <div className="recommendations-disclaimer" role="note">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 8v4m0 4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <p>
          <strong>Nutritional Guidance Notice:</strong> These personalized recommendations are generated for general healthy eating and fitness guidance based on your self-reported inputs. They do not constitute medical nutrition therapy or clinical advice. Consult a qualified medical practitioner or registered dietitian for diagnosis, eating disorder treatment, or specific clinical conditions.
        </p>
      </div>
    </div>
  );
}

