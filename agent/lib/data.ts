// Sample data from the problem statement (all fictional). Swap this file for a
// real source (portal export, shared sheet, MCP connection) when you upgrade.

export type PosterType = "owner" | "broker" | "portal-unknown";

export interface Listing {
  id: string;
  title: string;
  bhk: number;
  rent: number;
  /** Monthly maintenance in ₹. null = not stated / "as applicable". 0 = stated as included. */
  maintenance: number | null;
  /** Deposit in months of rent. null = not stated. */
  depositMonths: number | null;
  /** Brokerage in months of rent. null = not stated. */
  brokerageMonths: number | null;
  source: string;
  posterType: PosterType;
  postedDaysAgo: number;
  /** Pin-to-office distance in km as the crow flies (fictional for test data). */
  distanceKm: number | null;
  // Optional compass bearing of the flat from the office (degrees). Used only by the
  // visit planner to estimate flat-to-flat travel. Fixture values are fictional; a maps connection would replace them.
  bearingDeg?: number | null;
  /** Commute minutes the listing claims, if any. */
  claimedCommuteMins: number | null;
  /** Stand-in for a perceptual hash of the photo set. Same value = same photos. */
  photoSet: string | null;
  lockInMonths: number | null;
  /** Months of rent deducted for painting on vacating. */
  paintingMonths: number | null;
  rentHikePct: number | null;
  rentHikeAfterMonths: number | null;
  /** Token/advance the poster is asking for, in ₹. */
  tokenAsked: number | null;
  /** The raw words of the listing or message. */
  text: string;
}

export interface Profile {
  name: string;
  /** Max all-in monthly outgo for the flat (rent + maintenance), whole flat. */
  budgetMonthly: number;
  bhkNeeded: number;
  sharing: boolean;
  /** Months he expects to stay. The agreement period in Listing E/F is 11. */
  stayMonths: number;
  workingDaysPerMonth: number;
  /** Hours he'll actually travel (24h clock). */
  commuteHours: { morning: number; evening: number };
  /** Blended ₹ per km for two-wheeler / cab / auto. An assumption. */
  commuteCostPerKm: number;
  isBachelor: boolean;
  vegOnly: boolean;
}

export const profile: Profile = {
  name: "Arjun",
  budgetMonthly: 30000,
  bhkNeeded: 2,
  sharing: true,
  stayMonths: 11,
  workingDaysPerMonth: 22,
  commuteHours: { morning: 9, evening: 18 },
  commuteCostPerKm: 8,
  isBachelor: true,
  vegOnly: false,
};

const base = {
  maintenance: null,
  depositMonths: null,
  brokerageMonths: null,
  claimedCommuteMins: null,
  photoSet: null,
  lockInMonths: null,
  paintingMonths: null,
  rentHikePct: null,
  rentHikeAfterMonths: null,
  tokenAsked: null,
} satisfies Partial<Listing>;

export const listings: Listing[] = [
  {
    ...base,
    id: "A",
    bearingDeg: 20,
    title: "1BHK, ₹24,000",
    bhk: 1,
    rent: 24000,
    source: "Property portal",
    posterType: "portal-unknown",
    postedDaysAgo: 6,
    distanceKm: 7,
    claimedCommuteMins: 10,
    photoSet: "ph-A",
    text: "10 mins from tech park. 1BHK semi-furnished. Immediate possession.",
  },
  {
    ...base,
    id: "B",
    bearingDeg: 95,
    title: "2BHK, ₹28,000",
    bhk: 2,
    rent: 28000,
    depositMonths: 10,
    source: "Property portal",
    posterType: "portal-unknown",
    postedDaysAgo: 9,
    distanceKm: 3.5,
    photoSet: "ph-BD",
    text: "2BHK fully furnished near tech park. Deposit 10 months. Maintenance as applicable. Immediate possession.",
  },
  {
    ...base,
    id: "C",
    bearingDeg: 140,
    title: "2BHK, ₹26,000",
    bhk: 2,
    rent: 26000,
    source: "Owner, direct",
    posterType: "owner",
    postedDaysAgo: 5,
    distanceKm: 4,
    photoSet: "ph-C",
    text: "Lovely 2BHK, fully furnished, balcony, near tech park. Family preferred. Veg only. No bachelors.",
  },
  {
    ...base,
    id: "D",
    bearingDeg: 95,
    title: "2BHK, ₹27,500",
    bhk: 2,
    rent: 27500,
    brokerageMonths: 1,
    source: "Broker WhatsApp",
    posterType: "broker",
    postedDaysAgo: 3,
    distanceKm: 3.5,
    photoSet: "ph-BD",
    text: "Sir one owner flat, 2BHK fully furnished near tech park, brokerage only 1 month, photos below.",
  },
  {
    ...base,
    id: "E",
    bearingDeg: 60,
    title: "2BHK, ₹27,000 + maintenance",
    bhk: 2,
    rent: 27000,
    source: "Owner, direct",
    posterType: "owner",
    postedDaysAgo: 12,
    distanceKm: 4.5,
    photoSet: "ph-E",
    lockInMonths: 11,
    paintingMonths: 2,
    // From agreement F, the draft the landlord emailed for this flat.
    rentHikePct: 10,
    rentHikeAfterMonths: 6,
    text: "2BHK fully furnished near tech park. Maintenance extra, amount not stated. 11-month lock-in. 2 months' rent deducted for painting on vacating.",
  },
  {
    ...base,
    id: "G",
    bearingDeg: 200,
    title: "2BHK, ₹29,000",
    bhk: 2,
    rent: 29000,
    source: "Broker call",
    posterType: "broker",
    postedDaysAgo: 40,
    distanceKm: 6,
    tokenAsked: 10000,
    text: "Available from 1st, sir, pay ₹10,000 token today to block it.",
  },
];

/** Agreement F: the landlord's draft for Listing E, as quoted in the brief. */
export const agreementF = {
  forListing: "E",
  text: 'Tenant to give 1 month notice. Owner may revise rent by 10% after 6 months. The agreement period is 11 months.',
};
