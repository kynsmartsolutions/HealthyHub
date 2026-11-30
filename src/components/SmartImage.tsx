import { useState } from "react";

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

/**
 * Image that degrades to a designed placeholder instead of a broken icon
 * whenever the asset fails to load.
 */
export function SmartImage({ src, alt, className = "", eager = false }: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className={`img-fallback ${className}`} role="img" aria-label={alt}>
        <svg viewBox="0 0 24 24" width="42" height="42" fill="none" aria-hidden="true">
          <path
            d="M12 21c-4.4 0-7.7-3.1-7.7-7.3C4.3 9.9 7.6 6.3 12 4.4c4.4 1.9 7.7 5.5 7.7 9.3C19.7 17.9 16.4 21 12 21Z"
            fill="currentColor"
            opacity=".18"
          />
          <path
            d="M12 21V6.6m0 4.6c-1.9-1.5-3.7-2.3-5.4-2.5M12 13.7c1.9-1.5 3.7-2.3 5.4-2.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
        <span className="img-fallback__text">HealthyHub</span>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
