import { cardJourneyParams } from "./readerJourneyState";
import { normaliseCardSelection } from "./cardSelectionCore";
export { MAX_CARD_SELECTION, normaliseCardSelection, updateCardSelection } from "./cardSelectionCore";

export function readCardSelection(source: URLSearchParams, known: ReadonlySet<string>): string[] {
  return cardJourneyParams(source, known).get("cards")?.split(",") ?? [];
}

export function setCardSelection(source: URLSearchParams, selection: readonly string[], known: ReadonlySet<string>): URLSearchParams {
  const state = cardJourneyParams(source, known);
  const current = normaliseCardSelection(selection, known);
  state.delete("cards");
  if (current.length) state.set("cards", current.join(","));
  return state;
}

/** A known finite minimum plus no explicit pending/conflict flag. This is
 * salary-filter suitability, not bank approval or universal verification. */
export function eligibleForSalaryFilter(provenance: Record<string, unknown> | undefined, minSalary: number | null | undefined): boolean {
  return typeof minSalary === "number" && Number.isFinite(minSalary) && minSalary >= 0
    && provenance?.eligibility !== "needs-review"
    && !Object.entries(provenance ?? {}).some(([key, state]) => state === "needs-review" && key.startsWith("eligibility."));
}
