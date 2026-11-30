import { Hero } from "../components/Hero";
import { HomeSearchSection } from "../components/HomeSearchSection";
import { NearbyShopsSection } from "../components/NearbyShopsSection";
import { CategorySection } from "../components/CategorySection";
import { CategoryProductRows } from "../components/CategoryProductRows";
import { FeaturedProducts } from "../components/FeaturedProducts";
import { PromoSections } from "../components/PromoSections";
import { WhyChooseUs } from "../components/WhyChooseUs";
import { Testimonials } from "../components/Testimonials";
import { FaqSection } from "../components/FaqSection";
import { Newsletter } from "../components/Newsletter";
import { PersonalizedRecommendations } from "../components/PersonalizedRecommendations";
import { useRevealOnScroll } from "../hooks/useRevealOnScroll";
import { useHealthProfile } from "../context/HealthProfileContext";
import { useNavigate } from "react-router-dom";

export function HomePage() {
  useRevealOnScroll();
  const { isConfigured, openProfileModal } = useHealthProfile();
  const navigate = useNavigate();

  const handleOpenProduct = (product: any) => {
    navigate(`/product/${product.slug}`);
  };

  return (
    <>
      <Hero />
      <NearbyShopsSection />
      {!isConfigured && (
        <section className="health-onboarding-cta" aria-label="Health profile onboarding">
          <div className="container">
            <div className="health-onboarding-cta__card">
              <div className="health-onboarding-cta__content">
                <span className="eyebrow">Your Health. Your Goals. Your Personalized Food Plan.</span>
                <h2>Build Your Health Profile For Smarter Meal Recommendations</h2>
                <p>
                  Get tailored dishes based on your body metrics, goals, dietary preferences, and allergies.
                  See calculated macros and safe options from our real menu with availability checks.
                </p>
                <div className="health-onboarding-cta__actions">
                  <button type="button" className="btn btn--primary" onClick={openProfileModal}>
                    Build My Profile
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => navigate("/menu")}>
                    Explore Menu Without Profile
                  </button>
                </div>
              </div>
              <div className="health-onboarding-cta__badge">
                <span className="rec-badge-icon">🎯</span>
                <span>Goal Matching · Macro Targets · Allergen Safe</span>
              </div>
            </div>
          </div>
        </section>
      )}
      {isConfigured && (
        <section className="home-recommendations" aria-label="Personalized recommendations">
          <div className="container">
            <PersonalizedRecommendations onOpenProduct={handleOpenProduct} />
          </div>
        </section>
      )}
      <CategorySection />
      <HomeSearchSection />
      <CategoryProductRows />
      <FeaturedProducts />
      <PromoSections />
      <WhyChooseUs />
      <Testimonials />
      <FaqSection />
      <Newsletter />
    </>
  );
}
