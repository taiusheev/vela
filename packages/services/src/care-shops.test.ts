/**
 * The shops on a care card (ADR-63): the shop's own public page, opened on the family member's
 * phone. No referral, affiliate or tracking parameter (no commission, ever), no pharmacy, and none
 * outside Taiwan yet.
 */
import { CARE_KINDS } from "@vela/contracts";
import { describe, expect, it } from "vitest";
import { careShopLinks } from "./care-shops.ts";

const TRACKING = /(ref|aff|affiliate|utm_|partner|campaign|click_?id|gclid|fbclid|osm|cid)=/i;

describe("care shop links", () => {
  it("offers Taiwan's shops for groceries, a meal and a ride, and nothing for the rest", () => {
    expect(careShopLinks("TW", "groceries", "rice").map((link) => link.shop)).toEqual([
      "pxgo",
      "momo",
    ]);
    expect(careShopLinks("TW", "meal", null).map((link) => link.shop)).toEqual(["foodpanda"]);
    expect(careShopLinks("TW", "ride", null).map((link) => link.shop)).toEqual(["line_go"]);
    for (const kind of ["home_repair", "pickup", "bill"] as const) {
      expect(careShopLinks("TW", kind, null)).toEqual([]);
    }
  });

  it("offers no shop outside Taiwan", () => {
    for (const kind of CARE_KINDS) {
      expect(careShopLinks("US", kind, "rice")).toEqual([]);
    }
  });

  it("links only to the shops' own https pages, with no referral or tracking parameter", () => {
    for (const kind of CARE_KINDS) {
      for (const link of careShopLinks("TW", kind, "米")) {
        const url = new URL(link.url);
        expect(url.protocol).toBe("https:");
        expect(link.url).not.toMatch(TRACKING);
        expect(link.url).not.toMatch(/pharm|藥/i);
      }
    }
  });

  it("puts her item word in a momo search, encoded", () => {
    const [, momo] = careShopLinks("TW", "groceries", "米 & 蛋");
    expect(momo?.url).toBe(
      `https://m.momoshop.com.tw/search.momo?searchKeyword=${encodeURIComponent("米 & 蛋")}`,
    );
  });
});
