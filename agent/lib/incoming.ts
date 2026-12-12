import type { Listing } from "./data.js";
import { listings } from "./data.js";

// Stand-in for "what the portals posted since yesterday". Fictional test data, like data.ts.
// A real source (portal export, saved-search feed, MCP connection) would replace this file;
// the digest logic only needs `postedDaysAgo` to tell what is new.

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

export const incomingListings: Listing[] = [
  {
    ...base,
    id: "H",
    title: "2BHK, ₹26,500 + ₹2,000 maintenance",
    bhk: 2,
    rent: 26500,
    maintenance: 2000,
    depositMonths: 4,
    brokerageMonths: 0,
    source: "Owner, direct",
    posterType: "owner",
    postedDaysAgo: 0,
    distanceKm: 4.2,
    bearingDeg: 80,
    photoSet: "ph-H",
    lockInMonths: 6,
    text: "2BHK semi-furnished, maintenance 2000, deposit 4 months, 6-month lock-in. Working professionals sharing welcome. Available from 1 January 2027.",
  },
  {
    ...base,
    id: "I",
    title: "2BHK, ₹27,800",
    bhk: 2,
    rent: 27800,
    brokerageMonths: 1,
    source: "Broker WhatsApp",
    posterType: "broker",
    postedDaysAgo: 1,
    distanceKm: 3.5,
    bearingDeg: 95,
    photoSet: "ph-BD", // the same photos as B and D
    text: "Urgent sir, owner flat 2BHK near tech park, brokerage 1 month, photos below.",
  },
  {
    ...base,
    id: "J",
    title: "1BHK, ₹19,000",
    bhk: 1,
    rent: 19000,
    source: "Owner, direct",
    posterType: "owner",
    postedDaysAgo: 0,
    distanceKm: 2.8,
    bearingDeg: 130,
    photoSet: "ph-J",
    text: "Neat 1BHK, 3 km from tech park, semi-furnished.",
  },
  {
    ...base,
    id: "K",
    title: "2BHK, ₹29,000",
    bhk: 2,
    rent: 29000,
    source: "Broker call",
    posterType: "broker",
    postedDaysAgo: 0,
    distanceKm: 5,
    bearingDeg: 170,
    photoSet: "ph-K",
    tokenAsked: 5000,
    text: "Super deal sir, 2BHK, many people interested, pay ₹5,000 token today to block it.",
  },
];

/** Saved listings plus anything newly posted. Used by the digest, so new flats are judged next to what he already has. */
export const allListings: Listing[] = [...listings, ...incomingListings];