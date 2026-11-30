import { useEffect, useRef, useState } from "react";
import {
  useHealthProfile,
  defaultProfile,
} from "../context/HealthProfileContext";
import {
  calculateMetrics,
  getResponsibleTimelineGuidance,
  type ActivityLevel,
  type DietaryPreference,
  type Gender,
  type HealthGoal,
  type HealthProfile,
} from "../lib/nutrition";
import { useScrollLock, useToast } from "../context/ToastContext";

const allergenOptions = [
  "Dairy",
  "Egg",
  "Gluten",
  "Peanuts",
  "Tree nuts",
  "Soy",
  "Sesame",
  "Mustard",
  "Fish",
  "Shellfish",
  "Nuts",
];

const goalLabels: Record<HealthGoal, { title: string; desc: string }> = {
  "weight-loss": {
    title: "Weight Loss",
    desc: "Calorie deficit with high fiber and lean protein to stay full.",
  },
  "muscle-building": {
    title: "Muscle Building",
    desc: "High protein fuel (30g+ per meal) to maximize strength recovery.",
  },
  "healthy-eating": {
    title: "Healthy Eating",
    desc: "Wholesome balance of fresh fruits, micronutrients and crisp greens.",
  },
  "maintain-weight": {
    title: "Maintain Weight",
    desc: "Even energy balance to sustain your current fitness and vitality.",
  },
  "weight-gain": {
    title: "Weight Gain",
    desc: "Calorie surplus with healthy fats, hearty grains and nutrient-dense bowls.",
  },
};

const activityLabels: Record<ActivityLevel, string> = {
  sedentary: "Sedentary (Desk work, little exercise)",
  light: "Lightly Active (1–2 workouts / week)",
  moderate: "Moderately Active (3–5 workouts / week)",
  active: "Very Active (Daily intense training)",
  "very-active": "Extremely Active (Athletic training)",
};

const preferenceLabels: Record<DietaryPreference, string> = {
  all: "Anything Goes (No restrictions)",
  veg: "Vegetarian Only",
  "non-veg": "Non-Vegetarian Focused",
  "high-protein": "High Protein First",
  "low-carb": "Low Carb & Keto Friendly",
};

export function HealthProfileModal() {
  const {
    isOpen,
    closeProfileModal,
    profile,
    saveProfile,
    clearProfile,
  } = useHealthProfile();
  const { notify } = useToast();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useScrollLock(isOpen);

  // Form state
  const [formData, setFormData] = useState<HealthProfile>(() => profile ?? defaultProfile);
  const [customAllergen, setCustomAllergen] = useState("");

  useEffect(() => {
    if (isOpen) setFormData(profile ?? defaultProfile);
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeProfileModal();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeProfileModal]);

  if (!isOpen) return null;

  // Live computed metrics as user adjusts the form
  const liveMetrics = calculateMetrics(formData);
  const timeline = getResponsibleTimelineGuidance(formData);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveProfile(formData);
    notify("Health Profile saved! Personalized food recommendations are ready.");
  };

  const handleClear = () => {
    clearProfile();
    setFormData(defaultProfile);
    notify("Health Profile cleared.");
    closeProfileModal();
  };

  const toggleAllergen = (item: string) => {
    setFormData((prev) => {
      const allergens = prev.allergens || [];
      const exists = allergens.includes(item);
      const newAllergens = exists
        ? allergens.filter((a) => a !== item)
        : [...allergens, item];
      return { ...prev, allergens: newAllergens };
    });
  };

  const addCustomAllergen = () => {
    if (!customAllergen.trim()) return;
    setFormData((prev) => {
      const allergens = prev.allergens || [];
      if (allergens.includes(customAllergen.trim())) return prev;
      return { ...prev, allergens: [...allergens, customAllergen.trim()] };
    });
    setCustomAllergen("");
  };

  return (
    <div className="health-modal-root" role="dialog" aria-modal="true" aria-labelledby="health-profile-title">
      <button
        type="button"
        className="health-modal-backdrop"
        onClick={closeProfileModal}
        tabIndex={-1}
        aria-label="Close health profile"
      />

      <div className="health-modal-panel" ref={panelRef}>
        <header className="health-modal-head">
          <div>
            <span className="eyebrow">Personalized Wellness</span>
            <h2 id="health-profile-title">Your Health &amp; Nutrition Profile</h2>
            <p className="health-modal-lead">
              Configure your body metrics, goals, preferences, and allergies to receive tailored food recommendations and macro targets. No account or password needed. Your profile is saved on this device, and AI Chef Picks send it to our configured AI provider only to generate recommendations.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            onClick={closeProfileModal}
            aria-label="Close health profile"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="health-modal-form">
          <div className="health-form-grid">
            {/* Left Column: Form Inputs */}
            <div className="health-form-inputs">
              {/* SECTION 1: Body Metrics */}
              <fieldset className="health-fieldset">
                <legend>1. Body Metrics</legend>
                <div className="health-input-row">
                  <div className="health-field">
                    <label htmlFor="hp-age">Age (years)</label>
                    <input
                      id="hp-age"
                      type="number"
                      min={12}
                      max={120}
                      value={formData.age || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          age: e.target.value === "" ? 0 : Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>

                  <div className="health-field">
                    <label htmlFor="hp-gender">Gender</label>
                    <select
                      id="hp-gender"
                      value={formData.gender}
                      onChange={(e) =>
                        setFormData({ ...formData, gender: e.target.value as Gender })
                      }
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                      <option value="prefer-not-to-say">Prefer not to say</option>
                    </select>
                  </div>
                </div>

                <div className="health-input-row">
                  <div className="health-field">
                    <label htmlFor="hp-height">Height (cm)</label>
                    <input
                      id="hp-height"
                      type="number"
                      min={80}
                      max={250}
                      value={formData.height || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          height: e.target.value === "" ? 0 : Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>

                  <div className="health-field">
                    <label htmlFor="hp-weight">Current Weight (kg)</label>
                    <input
                      id="hp-weight"
                      type="number"
                      min={25}
                      max={300}
                      step="0.5"
                      value={formData.weight || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          weight: e.target.value === "" ? 0 : Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>

                  <div className="health-field">
                    <label htmlFor="hp-target-weight">Target Weight (kg, optional)</label>
                    <input
                      id="hp-target-weight"
                      type="number"
                      min={25}
                      max={300}
                      step="0.5"
                      placeholder="e.g. 62"
                      value={formData.targetWeight || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          targetWeight: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                    />
                  </div>
                </div>
              </fieldset>

              {/* SECTION 2: Goals & Activity */}
              <fieldset className="health-fieldset">
                <legend>2. Health Goal &amp; Activity</legend>
                <div className="health-field">
                  <label htmlFor="hp-goal">Primary Health Goal</label>
                  <div className="health-goals-grid">
                    {(Object.keys(goalLabels) as HealthGoal[]).map((key) => {
                      const item = goalLabels[key];
                      const isSelected = formData.goal === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`health-goal-card ${isSelected ? "is-selected" : ""}`}
                          onClick={() => setFormData({ ...formData, goal: key })}
                        >
                          <strong>{item.title}</strong>
                          <small>{item.desc}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="health-field">
                  <label htmlFor="hp-activity">Daily Activity Level</label>
                  <select
                    id="hp-activity"
                    value={formData.activityLevel}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        activityLevel: e.target.value as ActivityLevel,
                      })
                    }
                  >
                    {(Object.keys(activityLabels) as ActivityLevel[]).map((key) => (
                      <option key={key} value={key}>
                        {activityLabels[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </fieldset>

              {/* SECTION 3: Dietary Preferences & Allergies */}
              <fieldset className="health-fieldset">
                <legend>3. Preferences &amp; Allergies/Restrictions</legend>
                <div className="health-field">
                  <label htmlFor="hp-pref">Food Preference</label>
                  <select
                    id="hp-pref"
                    value={formData.dietaryPreference}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        dietaryPreference: e.target.value as DietaryPreference,
                      })
                    }
                  >
                    {(Object.keys(preferenceLabels) as DietaryPreference[]).map((key) => (
                      <option key={key} value={key}>
                        {preferenceLabels[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="health-field">
                  <label>Allergens/Restrictions (We will NEVER recommend items containing these)</label>
                  <div className="health-allergens-chips">
                    {allergenOptions.map((allergen) => {
                      const active = (formData.allergens || []).includes(allergen);
                      return (
                        <button
                          key={allergen}
                          type="button"
                          className={`allergen-toggle ${active ? "is-active" : ""}`}
                          onClick={() => toggleAllergen(allergen)}
                          aria-pressed={active}
                        >
                          {active ? "✕ " : "+ "}
                          {allergen}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}>
                    <input
                      type="text"
                      value={customAllergen}
                      onChange={(e) => setCustomAllergen(e.target.value)}
                      placeholder="Add custom restriction (e.g., Onion)"
                      style={{ flex: 1 }}
                    />
                    <button type="button" className="btn btn--ghost btn--sm" onClick={addCustomAllergen}>
                      Add
                    </button>
                  </div>
                  {(formData.allergens || []).filter((a) => !allergenOptions.includes(a)).length > 0 && (
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
                      {(formData.allergens || [])
                        .filter((a) => !allergenOptions.includes(a))
                        .map((a) => (
                          <span key={a} className="allergen-toggle is-active" style={{ cursor: "default" }}>
                            {a}
                            <button
                              type="button"
                              onClick={() => toggleAllergen(a)}
                              style={{ marginLeft: "0.25rem", background: "none", border: "none", color: "inherit", cursor: "pointer" }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </fieldset>
            </div>

            {/* Right Column: Computed Targets Preview */}
            <aside className="health-metrics-card" aria-label="Computed Daily Targets">
              <span className="eyebrow">Calculated For You</span>
              <h3>Daily Nutrition Targets</h3>

              <div className="health-bmi-box">
                <div className="health-bmi-val">
                  <span>BMI</span>
                  <strong>{liveMetrics.bmi}</strong>
                </div>
                <div className="health-bmi-cat">
                  <span className={`chip chip--${liveMetrics.bmiCategory === "Normal Weight" ? "veg" : "demo"}`}>
                    {liveMetrics.bmiCategory}
                  </span>
                  <small>Target: 18.5 – 24.9</small>
                </div>
              </div>

              <div className="health-target-cals">
                <div className="health-target-cals__head">
                  <span>Target Daily Intake</span>
                  <strong>{liveMetrics.targetCalories} kcal</strong>
                </div>
                <p>
                  Estimated maintenance energy (TDEE): <strong>{liveMetrics.tdee} kcal</strong>. Target adjusted for your <strong>{goalLabels[formData.goal].title}</strong> goal.
                </p>
              </div>

              <div className="health-macro-targets">
                <h4>Recommended Daily Macros</h4>
                <div className="health-macro-pill-row">
                  <div className="health-macro-pill health-macro-pill--protein">
                    <strong>{liveMetrics.targetProteinGrams}g</strong>
                    <span>Protein</span>
                  </div>
                  <div className="health-macro-pill health-macro-pill--carbs">
                    <strong>{liveMetrics.targetCarbsGrams}g</strong>
                    <span>Carbs</span>
                  </div>
                  <div className="health-macro-pill health-macro-pill--fat">
                    <strong>{liveMetrics.targetFatGrams}g</strong>
                    <span>Fats</span>
                  </div>
                </div>
              </div>

              {/* Responsible Timeline Guidance (Requirement 6) */}
              <div className="health-timeline-card">
                <span className="health-timeline-label">
                  {timeline.isTeenager ? "Adolescent Nutrition Guidance" : "Responsible Goal Timeline"}
                </span>
                {timeline.timelineEstimate && (
                  <strong className="health-timeline-val">{timeline.timelineEstimate}</strong>
                )}
                <p className="health-timeline-text">{timeline.guidanceText}</p>
                <small className="health-timeline-disc">{timeline.disclaimer}</small>
              </div>

              <div className="health-disclaimer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M12 8v4m0 4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <p>
                  General nutritional guidance based on your selected goals and dietary preferences, not medical advice. Consult a healthcare provider for clinical requirements.
                </p>
              </div>
              <div className="health-review-section" style={{ marginTop: "1rem", padding: "0.75rem", background: "var(--color-surface-alt)", borderRadius: "8px" }}>
                <strong style={{ display: "block", marginBottom: "0.5rem" }}>Profile Review</strong>
                <div style={{ fontSize: "0.875rem", lineHeight: "1.4" }}>
                  <div>Goal: {goalLabels[formData.goal].title} | Activity: {activityLabels[formData.activityLevel]}</div>
                  <div>Diet: {preferenceLabels[formData.dietaryPreference]}</div>
                  <div>Allergens/Restrictions: {(formData.allergens || []).length > 0 ? (formData.allergens || []).join(", ") : "None"}</div>
                  <div>BMI: {liveMetrics.bmi} ({liveMetrics.bmiCategory}) | Target: {liveMetrics.targetCalories} kcal</div>
                </div>
              </div>
            </aside>
          </div>

          <footer className="health-modal-foot">
            <button type="submit" className="btn btn--primary">
              Save Profile &amp; Show Recommendations
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setFormData(defaultProfile)}
            >
              Clear Form
            </button>
            {profile && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleClear}
              >
                Reset Profile
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost"
              onClick={closeProfileModal}
            >
              Cancel
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

