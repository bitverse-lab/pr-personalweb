"use client";

import { FiStar } from "react-icons/fi";

/**
 * Teal-style excitement rating, 1–5. Clicking the current value clears it. Without `onChange`
 * it is display-only (cards, table).
 */
export default function StarRating({
  value,
  onChange,
  disabled,
  label = "Excitement",
  small,
}: {
  value: number | null;
  onChange?: (value: number | null) => void;
  disabled?: boolean;
  label?: string;
  small?: boolean;
}) {
  const cls = `star-rating${small ? " star-rating--sm" : ""}`;
  if (!onChange) {
    if (!value) return null;
    return (
      <span className={cls} role="img" aria-label={`${label}: ${value} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <FiStar key={n} aria-hidden className={n <= value ? "is-on" : undefined} />
        ))}
      </span>
    );
  }
  return (
    <span className={cls} role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={value !== null && n <= value ? "is-on" : undefined}
          disabled={disabled}
          onClick={() => onChange(value === n ? null : n)}
        >
          <FiStar aria-hidden />
        </button>
      ))}
    </span>
  );
}
