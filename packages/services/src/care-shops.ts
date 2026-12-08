/**
 * The shops a care card can open on a family member's own phone (ADR-63). Plain links, Taiwan only:
 * the member orders and pays in the shop's own app or page. No affiliate, referral or tracking
 * parameter is ever added (no commissions, research verdict of 8 Dec 2026), no pharmacy is ever
 * listed (Vela never sells or orders prescription drugs), and nothing here reaches her.
 *
 * Checked on 8 Dec 2026 to answer from Taiwan: momo's mobile search (the item prefilled), PX Mart's
 * PX Go web shop, foodpanda Taiwan, and LINE GO inside LINE (its 幫人叫車 books a car for someone).
 */
import type { ApiCareShopLink, CareKind, CareShop } from "@vela/contracts";

const SHOP_HOME: Readonly<Record<CareShop, string>> = {
  pxgo: "https://shop.pxgo.com.tw/mweb/",
  momo: "https://m.momoshop.com.tw/",
  foodpanda: "https://www.foodpanda.com.tw/",
  line_go: "https://liff.line.me/1654867680-wGKa63aV",
};

/** Which shops each kind of need opens, best first. Repairs, pickups and bills open none. */
const SHOPS_FOR: Readonly<Record<CareKind, readonly CareShop[]>> = {
  groceries: ["pxgo", "momo"],
  meal: ["foodpanda"],
  ride: ["line_go"],
  home_repair: [],
  pickup: [],
  bill: [],
};

/** The shop's link, with the item as a search where the shop takes one (momo). */
export function careShopUrl(shop: CareShop, item: string | null): string {
  if (shop === "momo" && item !== null && item.trim() !== "") {
    return `https://m.momoshop.com.tw/search.momo?searchKeyword=${encodeURIComponent(item.trim())}`;
  }
  return SHOP_HOME[shop];
}

/** The shop links for a need of `kind` in a family of `country`; none outside Taiwan for now. */
export function careShopLinks(
  country: string,
  kind: CareKind,
  item: string | null,
): ApiCareShopLink[] {
  if (country.toUpperCase() !== "TW") return [];
  return SHOPS_FOR[kind].map((shop) => ({ shop, url: careShopUrl(shop, item) }));
}
