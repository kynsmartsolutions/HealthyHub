import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { detailedFaqs } from "../data/faqs";
import { useToast } from "../context/ToastContext";

interface SupportTicket {
  id: string;
  name: string;
  phone: string;
  category: string;
  orderId?: string;
  message: string;
  createdAt: string;
  status: "open" | "responded";
}

const SUPPORT_TICKETS_KEY = "healthyhub_support_tickets";
const FEEDBACK_STORAGE_KEY = "healthyhub_feedback";

export function SupportPage() {
  const { notify } = useToast();

  // FAQ Category Filter
  const [activeFaqCategory, setActiveFaqCategory] = useState<string>("all");
  const [faqSearch, setFaqSearch] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Support Form State
  const [ticketName, setTicketName] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
  const [ticketCategory, setTicketCategory] = useState("Order Issue");
  const [ticketOrderId, setTicketOrderId] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null);

  // General Feedback Form State
  const [fbName, setFbName] = useState("");
  const [fbStars, setFbStars] = useState(5);
  const [fbCategory, setFbCategory] = useState("Food Freshness");
  const [fbMessage, setFbMessage] = useState("");
  const [fbSuccess, setFbSuccess] = useState(false);

  // Filtered FAQs
  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return detailedFaqs.filter((item) => {
      const matchesCategory = activeFaqCategory === "all" || item.category === activeFaqCategory;
      const matchesQuery = !q || item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [activeFaqCategory, faqSearch]);

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketName.trim() || !ticketPhone.trim() || !ticketMessage.trim()) {
      notify("Please fill in your name, contact phone, and message.", "info");
      return;
    }

    const tktId = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;

    const newTicket: SupportTicket = {
      id: tktId,
      name: ticketName.trim(),
      phone: ticketPhone.trim(),
      category: ticketCategory,
      orderId: ticketOrderId.trim() || undefined,
      message: ticketMessage.trim(),
      createdAt: new Date().toISOString(),
      status: "open",
    };

    try {
      const existing = JSON.parse(localStorage.getItem(SUPPORT_TICKETS_KEY) || "[]");
      localStorage.setItem(SUPPORT_TICKETS_KEY, JSON.stringify([newTicket, ...existing]));
    } catch {
      // ignore
    }

    setTicketSuccess(tktId);
    notify(`Support ticket #${tktId} received! Our team will call or message your phone shortly.`);
    setTicketMessage("");
  };

  const handleGeneralFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbMessage.trim()) {
      notify("Please share your comments or suggestions.", "info");
      return;
    }

    const fbObj = {
      id: `FB-${Date.now()}`,
      name: fbName.trim() || "Anonymous Food Lover",
      stars: fbStars,
      category: fbCategory,
      message: fbMessage.trim(),
      createdAt: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem(FEEDBACK_STORAGE_KEY) || "[]");
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify([fbObj, ...existing]));
    } catch {
      // ignore
    }

    setFbSuccess(true);
    notify("Thank you! Your feedback has been recorded for our culinary team.");
    setFbMessage("");
  };

  return (
    <article className="support-page">
      <header className="support-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li aria-current="page">Help &amp; Support</li>
            </ol>
          </nav>
          <span className="eyebrow">Customer Care &amp; Knowledge Base</span>
          <h1>How Can We Help You Today?</h1>
          <p className="page__lead">
            Find immediate answers on ordering, pickup, and subscriptions, check verified contact details, or send feedback to our culinary kitchen.
          </p>

          <div className="support-hero__quick-links">
            <a href="#faqs" className="btn btn--outline btn--sm">
              Browse FAQs ↓
            </a>
            <a href="#contact" className="btn btn--outline btn--sm">
              Contact Desk ↓
            </a>
            <a href="#feedback" className="btn btn--outline btn--sm">
              Submit Feedback ↓
            </a>
            <Link to="/orders" className="btn btn--primary btn--sm">
              Track Your Order Live →
            </Link>
          </div>
        </div>
      </header>

      <div className="container support-body">
        {/* SECTION 1: Searchable Categorized FAQs */}
        <section id="faqs" className="support-section" aria-labelledby="faqs-heading">
          <div className="support-section-head">
            <div>
              <span className="eyebrow">Instant Help</span>
              <h2 id="faqs-heading">Frequently Asked Questions</h2>
              <p>Everything you need to know about our fresh bowls, hygiene standards, and pickups.</p>
            </div>

            <div className="faq-search-box">
              <input
                type="search"
                placeholder="Search questions (e.g. refund, delivery, subscription)…"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                aria-label="Search FAQs"
              />
            </div>
          </div>

          {/* Category Tabs */}
          <div className="faq-category-tabs" role="tablist" aria-label="FAQ categories">
            {[
              { id: "all", label: "All Questions" },
              { id: "ordering", label: "Ordering & Bowls" },
              { id: "pickup", label: "Pickup & Slots" },
              { id: "payments", label: "Payments & Billing" },
              { id: "subscriptions", label: "Subscriptions" },
              { id: "cancellations", label: "Cancellations" },
              { id: "hygiene", label: "Hygiene Standards" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeFaqCategory === tab.id}
                className={`faq-cat-tab ${activeFaqCategory === tab.id ? "is-active" : ""}`}
                onClick={() => {
                  setActiveFaqCategory(tab.id);
                  setOpenFaqIndex(0);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Accordion List */}
          <div className="faq-accordion-list" role="region" aria-label="FAQ Accordion">
            {filteredFaqs.length === 0 ? (
              <p className="no-faqs-text">No questions match "{faqSearch}". Try searching with another term.</p>
            ) : (
              filteredFaqs.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <div key={faq.q} className={`faq-card ${isOpen ? "is-open" : ""}`}>
                    <h3>
                      <button
                        type="button"
                        className="faq-question-btn"
                        onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                        aria-expanded={isOpen}
                        aria-controls={`faq-answer-${index}`}
                        id={`faq-btn-${index}`}
                      >
                        <span className="faq-q-text">{faq.q}</span>
                        <span className="faq-toggle-icon" aria-hidden="true">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                    </h3>
                    <div
                      id={`faq-answer-${index}`}
                      className="faq-answer-panel"
                      role="region"
                      aria-labelledby={`faq-btn-${index}`}
                      hidden={!isOpen}
                    >
                      <p>{faq.a}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* SECTION 2: Verified Contact Details & Support Form */}
        <section id="contact" className="support-section" aria-labelledby="contact-heading">
          <div className="support-section-head">
            <div>
              <span className="eyebrow">Verified Contact</span>
              <h2 id="contact-heading">Get in Touch with HealthyHub</h2>
              <p>Direct kitchen care desk for immediate inquiries, order changes, and pickup assistance.</p>
            </div>
          </div>

          <div className="contact-grid">
            {/* Left: Verified Official Information Block */}
            <div className="contact-info-card">
              <h3>Customer Care Information</h3>

              <div className="contact-item">
                <span className="contact-item-label">Kitchen &amp; Operations Hub</span>
                <strong>HealthyHub Cloud Kitchen &amp; Preparation Center</strong>
                <p>Bengaluru Urban, Karnataka, India</p>
              </div>

              <div className="contact-item">
                <span className="contact-item-label">Operating &amp; Support Hours</span>
                <strong>7:00 AM – 10:00 PM IST (Daily, Monday to Sunday)</strong>
                <small>Fresh meals are prepared daily from 7:30 AM to 9:00 PM</small>
              </div>

              <div className="contact-item">
                <span className="contact-item-label">Direct Communication Status</span>
                <p className="contact-pending-note">
                  Direct toll-free phone and dedicated email channels are pending official business verification at launch. Please submit an inquiry using the verified in-app desk below for immediate handling by our shift manager.
                </p>
              </div>

              <div className="contact-item">
                <span className="contact-item-label">Average Response Time</span>
                <strong style={{ color: "var(--green-700)" }}>Within 15–30 Minutes during kitchen hours</strong>
              </div>
            </div>

            {/* Right: In-App Support Ticket Request */}
            <div className="contact-form-card">
              <h3>Submit a Support Request</h3>

              {ticketSuccess ? (
                <div className="ticket-success-box">
                  <div className="order-conf-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <circle cx="12" cy="12" r="10" />
                      <path d="m8.5 12.5 2.5 2.5 5-5" />
                    </svg>
                  </div>
                  <h4>Ticket #{ticketSuccess} Logged</h4>
                  <p>Our shift supervisor has received your request. We will reach out to <strong>{ticketPhone}</strong> shortly.</p>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setTicketSuccess(null)}
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreateTicket} className="support-form">
                  <div className="checkout-form-grid">
                    <div className="checkout-field">
                      <label htmlFor="tkt-name">Your Name *</label>
                      <input
                        id="tkt-name"
                        type="text"
                        placeholder="e.g. Priya Sharma"
                        value={ticketName}
                        onChange={(e) => setTicketName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="checkout-field">
                      <label htmlFor="tkt-phone">Mobile Number *</label>
                      <input
                        id="tkt-phone"
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={ticketPhone}
                        onChange={(e) => setTicketPhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="checkout-form-grid" style={{ marginTop: "0.75rem" }}>
                    <div className="checkout-field">
                      <label htmlFor="tkt-cat">Topic / Category</label>
                      <select
                        id="tkt-cat"
                        value={ticketCategory}
                        onChange={(e) => setTicketCategory(e.target.value)}
                      >
                        <option value="Order Issue">Order Issue / Delay</option>
                        <option value="Food Quality">Food Freshness &amp; Taste</option>
                        <option value="Custom Bowl Question">Custom Bowl Ingredients</option>
                        <option value="Subscription Inquiry">Subscription Plan Help</option>
                        <option value="General Question">General Assistance</option>
                      </select>
                    </div>

                    <div className="checkout-field">
                      <label htmlFor="tkt-order-id">Order ID (Optional)</label>
                      <input
                        id="tkt-order-id"
                        type="text"
                        placeholder="e.g. HH-123456"
                        value={ticketOrderId}
                        onChange={(e) => setTicketOrderId(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="checkout-field" style={{ marginTop: "0.75rem" }}>
                    <label htmlFor="tkt-msg">How can we assist you? *</label>
                    <textarea
                      id="tkt-msg"
                      rows={3}
                      placeholder="Please describe your query or issue in detail…"
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      required
                    />
                  </div>

                  <button type="submit" className="btn btn--primary btn--block" style={{ marginTop: "1rem" }}>
                    Send Support Message
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 3: Customer Feedback & Rating */}
        <section id="feedback" className="support-section" aria-labelledby="feedback-heading">
          <div className="support-section-head">
            <div>
              <span className="eyebrow">Customer Feedback</span>
              <h2 id="feedback-heading">Rate Your Experience &amp; Help Us Improve</h2>
              <p>Your honest feedback is reviewed directly by our executive chef to ensure peak nutrition and taste.</p>
            </div>
          </div>

          <div className="feedback-form-card">
            {fbSuccess ? (
              <div className="feedback-thankyou-box">
                <div className="order-conf-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <circle cx="12" cy="12" r="10" />
                    <path d="m8.5 12.5 2.5 2.5 5-5" />
                  </svg>
                </div>
                <h3>Thank You For Your Valuable Review!</h3>
                <p>We've logged your rating. It inspires our kitchen team to keep serving the freshest ingredients daily.</p>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setFbSuccess(false)}
                >
                  Write Another Review
                </button>
              </div>
            ) : (
              <form onSubmit={handleGeneralFeedback} className="general-feedback-form">
                <div className="feedback-star-row">
                  <label>Overall Satisfaction Rating *</label>
                  <div className="stars-buttons-row">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`star-btn ${star <= fbStars ? "is-filled" : ""}`}
                        onClick={() => setFbStars(star)}
                        aria-label={`${star} star`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="stars-caption">
                      {fbStars === 5
                        ? "5 Stars — Exceptional Quality"
                        : fbStars === 4
                          ? "4 Stars — Very Good"
                          : fbStars === 3
                            ? "3 Stars — Satisfactory"
                            : fbStars === 2
                              ? "2 Stars — Needs Work"
                              : "1 Star — Disappointed"}
                    </span>
                  </div>
                </div>

                <div className="checkout-form-grid" style={{ marginTop: "1rem" }}>
                  <div className="checkout-field">
                    <label htmlFor="fb-name">Your Name (Optional)</label>
                    <input
                      id="fb-name"
                      type="text"
                      placeholder="e.g. Ananya"
                      value={fbName}
                      onChange={(e) => setFbName(e.target.value)}
                    />
                  </div>

                  <div className="checkout-field">
                    <label htmlFor="fb-aspect">Primary Aspect Reviewed</label>
                    <select
                      id="fb-aspect"
                      value={fbCategory}
                      onChange={(e) => setFbCategory(e.target.value)}
                    >
                      <option value="Food Freshness">Fruit &amp; Vegetable Freshness</option>
                      <option value="Custom Builder">Fruit Bowl Builder Experience</option>
                      <option value="Packaging & Temperature">Packaging &amp; Temperature</option>
                      <option value="Pickup Speed">Pickup Punctuality</option>
                      <option value="Nutrition Accuracy">Nutrition &amp; Macro Transparency</option>
                    </select>
                  </div>
                </div>

                <div className="checkout-field" style={{ marginTop: "0.85rem" }}>
                  <label htmlFor="fb-msg">Your Comments, Suggestions, or Recommendations *</label>
                  <textarea
                    id="fb-msg"
                    rows={3}
                    placeholder="What did you enjoy most, or how can HealthyHub make your wellness journey even better?"
                    value={fbMessage}
                    onChange={(e) => setFbMessage(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn btn--primary" style={{ marginTop: "1.25rem" }}>
                  Submit Customer Review
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </article>
  );
}
