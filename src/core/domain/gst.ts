import type { BasisPoints } from "./units";

/** GST state codes (first two digits of a GSTIN). */
export const STATES = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "26": "Dadra & Nagar Haveli and Daman & Diu", "27": "Maharashtra",
  "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar Islands", "36": "Telangana",
  "37": "Andhra Pradesh", "38": "Ladakh",
} as const;
export type StateCode = keyof typeof STATES;
export const isStateCode = (s: string): s is StateCode => s in STATES;

/** ADR-0004. Rates live in settings, not code paths. */
export interface GstSettings {
  policy: "composite" | "itemised";
  goodsRate: BasisPoints; // 3%
  makingRate: BasisPoints; // 5%, only used by the itemised policy
}

export type TaxKind = "CGST" | "SGST" | "IGST";
