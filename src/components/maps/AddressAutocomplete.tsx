import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  GoogleMapsError,
  getPlaceDetails,
  searchAddressSuggestions,
  type AddressSuggestion,
  type MapAddress,
} from "../../lib/googleMaps";

export interface AddressAutocompleteProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (address: MapAddress) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}

export function AddressAutocomplete({
  label,
  placeholder = "Search for a building, street, area or landmark",
  value,
  onChange,
  onSelect,
  onError,
  disabled,
  autoFocus,
  className,
}: AddressAutocompleteProps) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState(-1);
  const sessionTokenRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}`,
  );
  const skipNextSearchRef = useRef(false);
  const requestRef = useRef(0);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    const query = value.trim();
    if (query.length < 3) {
      setSuggestions([]);
      setOpen(false);
      setBusy(false);
      return;
    }

    const requestId = ++requestRef.current;
    setBusy(true);
    setError(null);
    const timer = window.setTimeout(() => {
      searchAddressSuggestions(query, sessionTokenRef.current)
        .then((results) => {
          if (requestRef.current !== requestId) return;
          setSuggestions(results);
          setOpen(results.length > 0);
          setHighlighted(-1);
        })
        .catch((searchError) => {
          if (requestRef.current !== requestId) return;
          const message =
            searchError instanceof GoogleMapsError
              ? searchError.message
              : "Address search is unavailable right now.";
          setError(message);
          onErrorRef.current?.(message);
          setSuggestions([]);
          setOpen(false);
        })
        .finally(() => {
          if (requestRef.current === requestId) setBusy(false);
        });
    }, 320);

    return () => window.clearTimeout(timer);
  }, [value]);

  const choose = async (suggestion: AddressSuggestion) => {
    setOpen(false);
    setBusy(true);
    setError(null);
    try {
      const details = await getPlaceDetails(suggestion.placeId, sessionTokenRef.current);
      if (!details) throw new GoogleMapsError("request-failed", "Could not resolve that address.");
      skipNextSearchRef.current = true;
      onChange(details.formattedAddress || suggestion.description);
      onSelect(details);
      sessionTokenRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}`;
    } catch (selectError) {
      const message =
        selectError instanceof GoogleMapsError ? selectError.message : "Could not load that address.";
      setError(message);
      onErrorRef.current?.(message);
    } finally {
      setBusy(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((current) => (current + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
    } else if (event.key === "Enter" && highlighted >= 0) {
      event.preventDefault();
      void choose(suggestions[highlighted]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className={`address-autocomplete ${className || ""}`.trim()} style={{ position: "relative" }}>
      {label && (
        <label htmlFor={`${listId}-input`} style={{ display: "block", fontWeight: 700, fontSize: "0.82rem", marginBottom: 4 }}>
          {label}
        </label>
      )}
      <div style={{ position: "relative" }}>
        <input
          id={`${listId}-input`}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
          placeholder={placeholder}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          style={{
            width: "100%",
            padding: "0.62rem 0.75rem",
            borderRadius: 10,
            border: "1px solid #cbd5e1",
            fontSize: "0.9rem",
            background: disabled ? "#f1f5f9" : "#ffffff",
          }}
        />
        {busy && (
          <span
            style={{
              position: "absolute",
              right: 10,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: "0.68rem",
              color: "#64748b",
            }}
          >
            Searching…
          </span>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul
          id={`${listId}-list`}
          role="listbox"
          style={{
            position: "absolute",
            zIndex: 50,
            left: 0,
            right: 0,
            top: "calc(100% + 4px)",
            margin: 0,
            padding: 4,
            listStyle: "none",
            background: "#ffffff",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
            boxShadow: "0 12px 30px rgba(15, 23, 42, 0.16)",
            maxHeight: 260,
            overflowY: "auto",
          }}
        >
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.placeId} role="option" aria-selected={index === highlighted}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void choose(suggestion)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  border: "none",
                  background: index === highlighted ? "#ecfdf5" : "transparent",
                  borderRadius: 8,
                  padding: "0.55rem 0.6rem",
                  cursor: "pointer",
                }}
              >
                <strong style={{ display: "block", fontSize: "0.82rem", color: "#0f172a" }}>
                  {suggestion.mainText || suggestion.description}
                </strong>
                {suggestion.secondaryText && (
                  <small style={{ display: "block", fontSize: "0.72rem", color: "#64748b", marginTop: 2 }}>
                    {suggestion.secondaryText}
                  </small>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" style={{ margin: "0.35rem 0 0", color: "#b45309", fontSize: "0.75rem" }}>
          {error}
        </p>
      )}
    </div>
  );
}
