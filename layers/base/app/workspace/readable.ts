/** An identifier such as "logistic_regression", as a person would write it. */
export function readable(id: unknown): string {
  const words = String(id ?? "").replace(/_/g, " ").trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : "–";
}
