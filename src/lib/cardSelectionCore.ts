// Selection without route parsing: the catalogue only needs known slugs.
export const MAX_CARD_SELECTION = 4;

export function normaliseCardSelection(selection: readonly string[], known: ReadonlySet<string>): string[] {
  return [...new Set(selection)].filter(slug => known.has(slug)).slice(0, MAX_CARD_SELECTION);
}

export function updateCardSelection(selection: readonly string[], slug: string, checked: boolean, known: ReadonlySet<string>): string[] {
  const current = normaliseCardSelection(selection, known);
  if (!known.has(slug)) return current;
  return checked ? normaliseCardSelection([...current, slug], known) : current.filter(value => value !== slug);
}
