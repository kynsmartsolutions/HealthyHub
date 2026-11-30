import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { testimonials as defaultTestimonials } from "../data/content";
import { SectionHeading } from "./SectionHeading";

interface StoredFeedback {
  id: string;
  name: string;
  stars: number;
  category: string;
  message: string;
  createdAt: string;
}

export function Testimonials() {
  const [reviews, setReviews] = useState(defaultTestimonials);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("healthyhub_feedback");
      if (stored) {
        const parsed: StoredFeedback[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const userReviews = parsed
            .slice(-3)
            .reverse()
            .map((f) => ({
              id: f.id,
              quote: f.message,
              author: f.name,
              meta: `Verified Review · ${"★".repeat(f.stars)}`,
            }));
          setReviews([...userReviews, ...defaultTestimonials].slice(0, 3));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  return (
    <section className="section section--white" id="testimonials" aria-labelledby="testimonials-title">
      <div className="container">
        <SectionHeading
          eyebrow="Customer Stories"
          title="Loved by Healthy Eaters in Bengaluru"
          description="Real reviews from customers enjoying fresh fruit bowls, custom salads, and wholesome subscription meals."
          align="center"
          action={
            <Link to="/support#feedback" className="btn btn--ghost btn--sm">
              Share Your Feedback
            </Link>
          }
        />
        <h2 id="testimonials-title" className="sr-only">
          Customer testimonials
        </h2>

        <ul className="testimonial-grid">
          {reviews.map((t, i) => (
            <li
              key={t.id}
              className="testimonial-card reveal"
              style={{ ["--reveal-delay" as string]: `${i * 90}ms` }}
            >
              <span className="testimonial-card__quote" aria-hidden="true">
                <svg viewBox="0 0 40 30" width="36" height="27" fill="currentColor">
                  <path d="M0 30V16.6C0 7.9 5.4 1.4 15 0l1.7 4.6c-5.4 1.4-8.2 4.6-8.4 9.6H16V30H0Zm23 0V16.6C23 7.9 28.4 1.4 38 0l1.7 4.6c-5.4 1.4-8.2 4.6-8.4 9.6H39V30H23Z" />
                </svg>
              </span>

              <p className="testimonial-card__text">{t.quote}</p>

              <div className="testimonial-card__foot">
                <span className="testimonial-card__avatar" aria-hidden="true">
                  {t.author
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <span>
                  <strong>{t.author}</strong>
                  <small>{t.meta}</small>
                </span>
                <span className="chip chip--veg">Verified</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
