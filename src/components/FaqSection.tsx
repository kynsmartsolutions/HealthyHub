import { useState } from "react";
import { Link } from "react-router-dom";
import { faqs } from "../data/content";
import { SectionHeading } from "./SectionHeading";

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="section section--cream" id="faq" aria-labelledby="faq-title">
      <div className="container faq-layout">
        <div className="faq-layout__intro">
          <SectionHeading
            eyebrow="Quick answers"
            title="Frequently asked questions"
            description="Quick answers about fresh food preparation, pickup time slots, payments, and subscriptions."
            action={
              <Link to="/faq" className="btn btn--ghost btn--sm">
                View all FAQs
              </Link>
            }
          />
          <h2 id="faq-title" className="sr-only">
            Frequently asked questions
          </h2>
        </div>

        <div className="faq-list reveal">
          {faqs.map((item, i) => {
            const open = openIndex === i;
            return (
              <div key={item.q} className={`faq-item ${open ? "is-open" : ""}`}>
                <h3>
                  <button
                    type="button"
                    className="faq-item__q"
                    onClick={() => setOpenIndex(open ? null : i)}
                    aria-expanded={open}
                    aria-controls={`faq-panel-${i}`}
                    id={`faq-btn-${i}`}
                  >
                    <span>{item.q}</span>
                    <span className="faq-item__icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                        <path d="M6 12h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                        <path
                          d="M12 6v12"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          className="faq-item__plus"
                        />
                      </svg>
                    </span>
                  </button>
                </h3>
                <div
                  className="faq-item__a"
                  id={`faq-panel-${i}`}
                  role="region"
                  aria-labelledby={`faq-btn-${i}`}
                  hidden={!open}
                >
                  <p>{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
