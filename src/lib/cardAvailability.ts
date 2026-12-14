type CardAvailability = {
  discontinuedForNewApplicants?: unknown;
  applicationAvailability?: "unconfirmed";
};

/** Current issuer listings can supersede a retained source snapshot.
 * Keep the public profile and the dependency-free monitor on one rule. */
export function hasApplicationHold(slug: string): boolean {
  return slug === "nbk-visa-gold";
}

/** Preserve the historical/source profile without counting an unconfirmed
 * application route as a currently marketed choice for new applicants. */
export function hasCurrentApplicationProfile(card: CardAvailability): boolean {
  return card.discontinuedForNewApplicants === undefined
    && card.applicationAvailability !== "unconfirmed";
}
