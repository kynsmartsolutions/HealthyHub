import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../context/ToastContext";
import { Logo } from "./Logo";
import {
  cloneFooterContent,
  DEFAULT_FOOTER_CONTENT,
  loadFooterContent,
  safeFooterHref,
  type FooterContent,
  type FooterLink,
  type FooterSocialLink,
  type FooterSocialPlatform,
} from "../lib/footer";

export function Footer() {
  const { notify } = useToast();
  const [content, setContent] = useState<FooterContent>(() =>
    cloneFooterContent(DEFAULT_FOOTER_CONTENT)
  );

  useEffect(() => {
    let cancelled = false;

    void loadFooterContent().then((result) => {
      if (!cancelled) setContent(result.content);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const contactRows = [
    { label: "Address", value: content.address },
    { label: "Phone", value: content.phone },
    { label: "Email", value: content.email },
    { label: "Hours", value: content.openingHours },
  ].filter((row) => row.value.trim().length > 0);

  const visibleSocials = content.socialVisible
    ? content.socials.filter((social) => social.visible && social.label.trim().length > 0)
    : [];

  const visibleSections = content.sections
    .filter((section) => section.visible)
    .map((section) => ({
      ...section,
      links: section.links.filter(
        (link) => link.visible && link.label.trim().length > 0 && safeFooterHref(link.url)
      ),
    }))
    .filter((section) => section.links.length > 0);

  const visibleLegalLinks = content.legalVisible
    ? content.legalLinks.filter(
        (link) => link.visible && link.label.trim().length > 0 && safeFooterHref(link.url)
      )
    : [];

  const deliveryNote = content.contactVisible
    ? [
        content.address.trim()
          ? `HealthyHub Central Kitchen & Operations: ${content.address.trim()}.`
          : "",
        content.openingHours.trim()
          ? `Fresh meals prepared daily ${content.openingHours.trim()}.`
          : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const columnCount = 1 + visibleSections.length + (content.contactVisible && contactRows.length > 0 ? 1 : 0);
  const topClass =
    columnCount < 5 ? `container footer__top footer__top--cols-${columnCount}` : "container footer__top";

  return (
    <footer className="footer">
      <div className={topClass}>
        <div className="footer__brand">
          <Link to="/" aria-label="HealthyHub home">
            <Logo variant="light" size={40} />
          </Link>
          {content.description.trim() && <p>{content.description}</p>}
          {visibleSocials.length > 0 && (
            <ul className="footer__social">
              {visibleSocials.map((social) => (
                <SocialLink key={social.id} social={social} onNotify={notify} />
              ))}
            </ul>
          )}
        </div>

        {visibleSections.map((section) => (
          <nav className="footer__col" aria-label={section.title} key={section.id}>
            <h3>{section.title}</h3>
            <ul>
              {section.links.map((link) => (
                <li key={link.id}>
                  <FooterNavLink link={link} />
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {content.contactVisible && contactRows.length > 0 && (
          <div className="footer__col">
            <h3>Contact</h3>
            <ul className="footer__contact">
              {contactRows.map((row) => (
                <li key={row.label}>
                  <span className="footer__contact-label">{row.label}</span>
                  <span>{row.value}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {(visibleLegalLinks.length > 0 || deliveryNote) && (
        <div className="container footer__legal">
          {visibleLegalLinks.length > 0 && (
            <ul>
              {visibleLegalLinks.map((link) => (
                <li key={link.id}>
                  <FooterNavLink link={link} />
                </li>
              ))}
            </ul>
          )}
          {deliveryNote && <p className="footer__note">{deliveryNote}</p>}
        </div>
      )}

      <div className="footer__bottom">
        <div className="container footer__bottom-inner">
          <p>© {new Date().getFullYear()} HealthyHub. All rights reserved.</p>
          <p className="footer__tagline">
            Fresh Fruit Bowls, Crisp Salads &amp; Healthy Meals Available for Pickup in Bengaluru
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterNavLink({ link }: { link: FooterLink }) {
  const href = safeFooterHref(link.url);
  if (!href) return null;

  if (href.startsWith("/")) {
    return <Link to={href}>{link.label}</Link>;
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {link.label}
    </a>
  );
}

function SocialLink({
  social,
  onNotify,
}: {
  social: FooterSocialLink;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
}) {
  const href = safeFooterHref(social.url);

  if (!href) {
    return (
      <li>
        <button
          type="button"
          className="footer__social-btn"
          onClick={() => onNotify(`${social.label} link will be added at launch.`, "info")}
          aria-label={`${social.label} — link coming soon`}
        >
          <SocialIcon id={social.platform} />
        </button>
      </li>
    );
  }

  return (
    <li>
      <a
        className="footer__social-btn"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={social.label}
      >
        <SocialIcon id={social.platform} />
      </a>
    </li>
  );
}

function SocialIcon({ id }: { id: FooterSocialPlatform }) {
  if (id === "instagram") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="3.9" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="17.1" cy="6.9" r="1.15" fill="currentColor" />
      </svg>
    );
  }
  if (id === "facebook") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <path
          d="M14.8 21v-7.6h2.5l.4-3h-2.9V8.5c0-.86.24-1.45 1.47-1.45H18V4.36A20 20 0 0 0 15.6 4.2c-2.4 0-4 1.46-4 4.15v2.05H9v3h2.6V21h3.2Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === "twitter") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <path
          d="m4.5 4.5 15 15m0-15-15 15"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (id === "linkedin") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 10v6M8 7.4v.1M11.7 16v-3.4c0-1.4.8-2.3 2-2.3s2 .9 2 2.3V16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "website") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3.8 12h16.4M12 3.5c2.2 2.4 3.3 5.3 3.3 8.5S14.2 18.1 12 20.5c-2.2-2.4-3.3-5.3-3.3-8.5S9.8 5.9 12 3.5Z" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <rect x="2.8" y="5.5" width="18.4" height="13" rx="4" stroke="currentColor" strokeWidth="1.7" />
      <path d="m10.4 9.6 4.6 2.9-4.6 2.9V9.6Z" fill="currentColor" />
    </svg>
  );
}
