import { useState, type FormEvent } from "react";
import { isValidEmail } from "../lib/format";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "error" | "success">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();

    if (!value) {
      setStatus("error");
      setMessage("Please enter your email address.");
      return;
    }
    if (!isValidEmail(value)) {
      setStatus("error");
      setMessage("That does not look like a valid email address.");
      return;
    }

    setStatus("success");
    setMessage(`Thank you! ${value} has been subscribed to HealthyHub fresh updates.`);
    setEmail("");
  };

  return (
    <section className="newsletter" id="newsletter" aria-labelledby="newsletter-title">
      <div className="container newsletter__inner">
        <div className="newsletter__copy">
          <span className="eyebrow">Newsletter</span>
          <h2 id="newsletter-title">Fresh offers, zero spam.</h2>
          <p>
            Get seasonal menu drops, fresh fruit specials, and healthy recipe ideas straight to your inbox.
          </p>
        </div>

        <form className="newsletter__form" onSubmit={handleSubmit} noValidate>
          <label className="sr-only" htmlFor="newsletter-email">
            Email address
          </label>
          <div className="newsletter__field">
            <input
              id="newsletter-email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status !== "idle") {
                  setStatus("idle");
                  setMessage("");
                }
              }}
              aria-invalid={status === "error"}
              aria-describedby="newsletter-message"
            />
            <button type="submit" className="btn btn--primary">
              Subscribe
            </button>
          </div>

          <p
            id="newsletter-message"
            className={`newsletter__message ${status === "error" ? "is-error" : ""} ${
              status === "success" ? "is-success" : ""
            }`}
            role={status === "idle" ? undefined : "status"}
          >
            {message ||
              (status === "idle" ? "We will only email when there is something worth reading." : "")}
          </p>
        </form>
      </div>
    </section>
  );
}
