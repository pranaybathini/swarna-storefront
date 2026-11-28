import type { GstSettings, StateCode } from "./gst";
import { bp, rupees, type Paise } from "./units";

export interface StoreSettings {
  storeName: string;
  /** Fictional, format-valid GSTIN (state code prefix must match `state`). */
  gstin: string;
  state: StateCode;
  city: string;
  gst: GstSettings;
  quoteTtlMinutes: number;
  returnWindowDays: number;
  /** PAN must be quoted above this order value (Rule 114B). */
  panThreshold: Paise;
  /** Cash of this amount or more is prohibited (s.269ST). */
  cashLimit: Paise;
  exchange: { gold: number; diamond: number; gemstone: number; polki: number };
  /** Demo only: shifts the store's clock so schemes can be shown maturing (PRD J3). */
  clockOffsetDays?: number;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "Swarna",
  gstin: "36AAACS0000A1Z5",
  state: "36",
  city: "Hyderabad",
  gst: { policy: "composite", goodsRate: bp(300), makingRate: bp(500) },
  quoteTtlMinutes: 15,
  returnWindowDays: 15,
  panThreshold: rupees(200_000),
  cashLimit: rupees(200_000),
  exchange: { gold: 100, diamond: 90, gemstone: 75, polki: 70 },
};
