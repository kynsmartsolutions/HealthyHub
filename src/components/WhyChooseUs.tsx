import type { ReactNode } from "react";
import { whyFeatures, type WhyFeature } from "../data/content";
import { SectionHeading } from "./SectionHeading";

const icons: Record<WhyFeature["icon"], ReactNode> = {
  fresh: (
    <>
      <path d="M12 21c-4.4 0-7.7-3.1-7.7-7.3C4.3 9.9 7.6 6.3 12 4.4c4.4 1.9 7.7 5.5 7.7 9.3C19.7 17.9 16.4 21 12 21Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 21V7.5m0 6c-1.8-1.5-3.5-2.2-5.1-2.4M12 15c1.8-1.5 3.5-2.2 5.1-2.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  custom: (
    <>
      <path d="M6 8h12M6 16h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="8" r="2.6" fill="currentColor" />
      <circle cx="14.5" cy="16" r="2.6" fill="currentColor" />
      <rect x="3" y="3.5" width="18" height="17" rx="4" stroke="currentColor" strokeWidth="1.6" />
    </>
  ),
  choice: (
    <>
      <path d="M4.5 7.5h15M4.5 12h15M4.5 16.5h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m16.5 17.5 1.8 1.8 3.2-3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  nutrition: (
    <>
      <path d="M5 19V10m4.5 9V5.5M14 19v-6.5M18.5 19V8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M3.5 21h17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  order: (
    <>
      <path d="M5 6.5h16l-1.6 10.4a2.2 2.2 0 0 1-2.2 1.9H8.8a2.2 2.2 0 0 1-2.2-1.9L5 6.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9.5 9.5V7.4a2.5 2.5 0 0 1 5 0v2.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  subscription: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M3.5 9.8h17M8 3.5v3.4M16 3.5v3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="m9.2 15 1.9 1.9 3.7-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

export function WhyChooseUs() {
  return (
    <section className="section section--green why" id="why-us" aria-labelledby="why-title">
      <div className="container">
        <SectionHeading
          eyebrow="Why HealthyHub"
          title="Built around fresh food and honest choices"
          description="Everything on HealthyHub is designed to make eating well the easy option — from sourcing to labelling to the way your order arrives."
        />
        <h2 id="why-title" className="sr-only">
          Why choose HealthyHub
        </h2>

        <ul className="why-grid">
          {whyFeatures.map((item, i) => (
            <li
              key={item.title}
              className="why-card reveal"
              style={{ ["--reveal-delay" as string]: `${(i % 3) * 80}ms` }}
            >
              <span className="why-card__icon">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
                  {icons[item.icon]}
                </svg>
              </span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
