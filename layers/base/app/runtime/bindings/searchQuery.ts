// What is kept of a case-law search, and how it is run again.
//
// The query builder ends every search "today" unless somebody chose an end
// date. Kept as it is, a search run next month would still stop at the day it
// was first made and miss everything since, which is the whole point of
// running it again. So an end date of the day it was made is dropped when it
// is kept, and filled with the day it runs.

type Query = { dataset?: string; params?: Record<string, unknown> };

/** Today's date as the query builder writes it, in local time. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The search as it is kept: open-ended when it ended on the day it was made. */
export function keptQuery(query: unknown, on = today()): unknown {
  const q = query as Query;
  if (!q?.params || q.params.dateEnd !== on) return query;
  const { dateEnd: _, ...params } = q.params;
  return { ...q, params };
}

/** The search as it runs now: an open end becomes today. */
export function queryForNow(query: unknown, on = today()): unknown {
  const q = query as Query;
  if (!q?.params || "dateEnd" in q.params) return query;
  return { ...q, params: { ...q.params, dateEnd: on } };
}

const DATASETS: Record<string, string> = { RS: "Rechtspraak", ECHR: "ECHR" };

/** A short name for a kept search, from what it looks for. */
export function describeSearch(query: unknown): string {
  const q = query as Query;
  const p = q?.params ?? {};
  const words = (key: string): string[] => {
    const v = p[key];
    if (Array.isArray(v)) return v.map((x) => (typeof x === "object" && x ? String((x as { name?: unknown }).name ?? "") : String(x)));
    return typeof v === "string" ? v.split(",") : [];
  };
  const terms = [...words("keywords"), ...words("articles"), ...words("selectedLaws"), ...words("eclis")]
    .map((t) => t.trim())
    .filter(Boolean);
  const what = terms.length ? terms.slice(0, 3).join(", ") + (terms.length > 3 ? ` +${terms.length - 3}` : "") : "everything";
  const where = DATASETS[q?.dataset ?? ""] ?? q?.dataset;
  return where ? `${what} · ${where}` : what;
}
