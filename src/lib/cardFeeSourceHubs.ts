/** Hubs for issuer-source fee profiles with no verified tier-specific new applications. */
export const FEE_SOURCE_HUBS: Readonly<Record<string, { title: string; description: string }>> = {
  "ajman-bank": {
    title: "Ajman Bank BRight card fee profiles | DubaiPoints",
    description: "Ajman Bank’s BRight Titanium, Platinum and World fee profiles. New applications for each tier are unconfirmed.",
  },
  cbi: {
    title: "Commercial Bank International card fee profiles | DubaiPoints",
    description: "Commercial Bank International’s Mastercard Titanium, Rewards Platinum and Rewards World fee profiles. New applications for each tier are unconfirmed.",
  },
  "al-masraf": {
    title: "Al Masraf conventional and Islamic card fees | DubaiPoints",
    description: "Check Al Masraf’s separate conventional and Islamic Mastercard Platinum and World annual fees before VAT. New applications and waivers are unconfirmed.",
  },
  "sharjah-islamic-bank": {
    title: "Sharjah Islamic Bank Smiles card fee profiles | DubaiPoints",
    description: "Sharjah Islamic Bank’s published Smiles Titanium and Smiles World annual fees and the restricted World waiver. New application outcomes remain unconfirmed.",
  },
};

export const hasFeeSourceHub = (slug: string | undefined) => !!slug && Object.hasOwn(FEE_SOURCE_HUBS, slug);
