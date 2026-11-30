const inrFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

/** Formats a number as Indian Rupees, e.g. 1499 -> "₹1,499" */
export const formatINR = (value: number): string => `₹${inrFormatter.format(value)}`;

export const isValidEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value.trim());
