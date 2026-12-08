// The block list's search: a block stays when every word typed is somewhere
// in its name, id or description, in any case and any order.

export function matchesSearch(query: string, ...texts: (string | undefined)[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = texts.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => haystack.includes(w));
}
