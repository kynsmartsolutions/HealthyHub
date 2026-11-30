import { Link } from "react-router-dom";
import { SmartImage } from "./SmartImage";

export function PromoSections() {
  return (
    <>
      {/* ---- Fresh Curated Bowls & Meals ---- */}
      <section className="section promo-feature" id="curated-bowls" aria-labelledby="build-title">
        <div className="container promo-feature__inner">
          <div className="promo-feature__copy reveal">
            <span className="eyebrow">Fresh &amp; Healthy</span>
            <h2 id="build-title">Chef-crafted nutritious bowls &amp; clean meals.</h2>
            <p>
              Hand-picked seasonal fruits, nutrient-rich salads, and high-protein bowls designed
              for clean energy and active lifestyles. Freshly prepped on order with zero preservatives.
            </p>
            <ul className="tick-list">
              <li>100% fresh, hygienic, and washed produce</li>
              <li>Calorie &amp; macro-balanced meal portions</li>
              <li>Rich in antioxidants, natural vitamins, and lean protein</li>
              <li>Packed fresh for pickup in eco-friendly packaging</li>
            </ul>
            <Link to="/menu" className="btn btn--accent">
              Explore Our Menu
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M5 12h13m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          <div className="promo-feature__visual reveal" style={{ ["--reveal-delay" as string]: "120ms" }}>
            <div className="promo-feature__frame">
              <SmartImage
                src="/images/promo-build-bowl.jpg"
                alt="White bowl filled with a fresh colourful salad on a wooden table"
                className="promo-feature__img"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ---- Personalized nutrition ---- */}
      <section className="section section--white" id="nutrition" aria-labelledby="nutrition-title">
        <div className="container split split--reverse">
          <div className="split__visual reveal">
            <div className="split__frame">
              <SmartImage
                src="/images/promo-nutrition.jpg"
                alt="Grilled chicken salad with avocado and cherry tomatoes"
                className="split__img"
              />
            </div>
            <div className="split__stat">
              <strong>Goal-based</strong>
              <span>Weight loss · Muscle gain · Maintenance</span>
            </div>
          </div>

          <div className="split__copy reveal" style={{ ["--reveal-delay" as string]: "120ms" }}>
            <span className="eyebrow">Personalized nutrition</span>
            <h2 id="nutrition-title">Food that fits your goals, not the other way round.</h2>
            <p>
              HealthyHub will learn what you like, what you avoid and what you are working
              towards — then recommend bowls, salads and meals that genuinely suit you. Set
              dietary preferences once and every suggestion after that stays inside them.
            </p>
            <ul className="tick-list">
              <li>Preferences for veg, non-veg, allergies and exclusions</li>
              <li>Daily calorie and protein targets you control</li>
              <li>Recommendations that update as your goals change</li>
            </ul>
            <Link to="/nutrition" className="btn btn--primary">
              Explore Healthy Choices
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M5 12h13m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* ---- Subscriptions ---- */}
      <section className="section subscriptions" id="subscriptions" aria-labelledby="subs-title">
        <div className="container subscriptions__inner">
          <div className="subscriptions__copy reveal">
            <span className="eyebrow">Healthy subscriptions</span>
            <h2 id="subs-title">Eat well on autopilot, week after week.</h2>
            <p>
              Choose a weekly or monthly plan, decide your pickup days and let HealthyHub
              handle the rest. Plans are built around your goals and can be paused, skipped or
              changed whenever your schedule shifts.
            </p>

            <ul className="plan-row">
              <li className="plan-card">
                <span className="plan-card__label">Weekly plan</span>
                <strong>7 days</strong>
                <small>Flexible pickup days</small>
              </li>
              <li className="plan-card plan-card--featured">
                <span className="plan-card__label">Monthly plan</span>
                <strong>30 days</strong>
                <small>Best value · pause anytime</small>
              </li>
            </ul>

            <Link to="/subscriptions" className="btn btn--light">
              Explore Plans
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M5 12h13m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <p className="promo-feature__note promo-feature__note--light">
              Flexible daily pickups, zero hidden auto-debits, and easy pause anytime.
            </p>
          </div>

          <div className="subscriptions__visual reveal" style={{ ["--reveal-delay" as string]: "120ms" }}>
            <div className="subscriptions__frame">
              <SmartImage
                src="/images/promo-subscriptions.jpg"
                alt="Grilled chicken salad with tomatoes and creamy dressing"
                className="subscriptions__img"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
