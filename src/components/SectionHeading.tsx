import type { ReactNode } from "react";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: ReactNode;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  action,
}: SectionHeadingProps) {
  const body = (
    <>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </>
  );

  if (action) {
    return (
      <div className="section-head__row reveal">
        <div className={`section-head section-head--inline ${align === "center" ? "section-head--center" : ""}`}>
          {body}
        </div>
        <div className="section-head__action">{action}</div>
      </div>
    );
  }

  return (
    <div
      className={`section-head ${align === "center" ? "section-head--center" : ""} reveal`}
    >
      {body}
    </div>
  );
}
