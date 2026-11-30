import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SmartImage } from "./SmartImage";

const trustIndicators = [
  {
    title: "Fresh Ingredients",
    note: "Sourced daily",
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
        <path
          d="M12 21c-4.4 0-7.7-3.1-7.7-7.3C4.3 9.9 7.6 6.3 12 4.4c4.4 1.9 7.7 5.5 7.7 9.3C19.7 17.9 16.4 21 12 21Z"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path d="M12 21V7m0 5.5c-1.7-1.4-3.3-2.1-4.8-2.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Made to Order",
    note: "Prepped after you buy",
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.7" />
        <path d="M12 7.8V12l2.8 1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Personalized Choices",
    note: "Built your way",
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
        <path
          d="M5 8h14M5 16h14"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="9.5" cy="8" r="2.4" fill="currentColor" />
        <circle cx="15" cy="16" r="2.4" fill="currentColor" />
      </svg>
    ),
  },
];

export function Hero() {
  const visualRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!visualRef.current) return;
    const rect = visualRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__glow hero__glow--one" aria-hidden="true" />
      <div className="hero__glow hero__glow--two" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__copy">
          <span className="eyebrow">Fresh fruit · Salads · Healthy meals</span>

          <h1 id="hero-title">
            Eat Fresh. <em>Live Healthy.</em> Feel Amazing.
          </h1>

          <p className="hero__lead">
            Discover fresh fruit bowls, delicious salads and healthy meals made for your
            lifestyle. Fresh, hygienic, and ready for pickup at our kitchen.
          </p>

          <div className="hero__cta">
            <Link to="/menu" className="btn btn--primary">
              Explore Our Menu
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M5 12h13m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link to="/meals" className="btn btn--ghost">
              Healthy Meals
            </Link>
          </div>

          <ul className="hero__trust">
            {trustIndicators.map((item) => (
              <li key={item.title}>
                <span className="hero__trust-icon">{item.icon}</span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.note}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          ref={visualRef}
          className="hero__visual"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={
            {
              "--tilt-x": tilt.x,
              "--tilt-y": tilt.y,
            } as React.CSSProperties
          }
        >
          {/* Subtle Ambient Glow Aura */}
          <div className="hero__visual-aura" aria-hidden="true" />

          {/* Main Hero Image Frame with Layered Animation */}
          <div className="hero__frame-wrap">
            <div className="hero__frame">
              <div className="hero__img-container">
                <SmartImage
                  src="/images/hero-fruit-bowl.jpg"
                  alt="Colourful bowl of freshly cut fruit with apple, banana, mango and orange"
                  className="hero__img hero__img--animated"
                  eager
                />
                <div className="hero__img-shimmer" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Badges / Interactive Cards */}
          <div className="hero__card hero__card--price">
            <span className="hero__card-label">Bowls from</span>
            <strong>₹149</strong>
          </div>

          <div className="hero__card hero__card--nutrition">
            <span className="hero__card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                <path
                  d="M5 19V9m4.5 10V5m4.5 14v-7m4.5 7V8"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span>
              <strong>Nutrition shown</strong>
              <small>Calories &amp; protein on every card</small>
            </span>
          </div>

          <div className="hero__card hero__card--freshness">
            <span className="hero__freshness-dot" aria-hidden="true" />
            <span>
              <strong>100% Prepared Fresh</strong>
              <small>Cut to order daily</small>
            </span>
          </div>

          {/* Decorative Natural Leaves */}
          <div className="hero__leaf hero__leaf--a" aria-hidden="true" />
          <div className="hero__leaf hero__leaf--b" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
