interface LogoProps {
  variant?: "default" | "light";
  size?: number;
}

/**
 * HealthyHub brand mark.
 *
 * NOTE FOR THE DESIGNER: this is an inline SVG placeholder for the supplied
 * logo file. To use the real asset, drop it in `public/brand/logo.png` and
 * replace the return value below with:
 *   <img src="/brand/logo.png" alt="HealthyHub" className="logo__mark-img" />
 */
export function Logo({ variant = "default", size = 38 }: LogoProps) {
  const light = variant === "light";
  return (
    <span className={`logo logo--${light ? "light" : "dark"}`}>
      <svg
        className="logo__mark"
        width={size}
        height={size}
        viewBox="0 0 64 64"
        role="img"
        aria-label="HealthyHub logo"
      >
        <defs>
          <linearGradient id="hh-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={light ? "#45bd87" : "#22a06b"} />
            <stop offset="1" stopColor={light ? "#22a06b" : "#14663f"} />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="18" fill={light ? "rgba(255,255,255,.12)" : "url(#hh-mark)"} />
        <path
          d="M32 48c-8.6 0-15-6-15-14.1C17 26.6 23.4 19.6 32 16c8.6 3.6 15 10.6 15 17.9C47 42 40.6 48 32 48Z"
          fill={light ? "#22a06b" : "#ffffff"}
          opacity=".96"
        />
        <path
          d="M32 48V21m0 8.5c-3.6-2.8-7-4.3-10.2-4.7M32 35c3.6-2.8 7-4.3 10.2-4.7"
          fill="none"
          stroke={light ? "#e2f4ea" : "#14663f"}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <span className="logo__text">
        <span className="logo__name">Healthy</span>
        <span className="logo__name logo__name--accent">Hub</span>
      </span>
    </span>
  );
}
