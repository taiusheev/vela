import { apiBaseUrl } from "./client.ts";

/** Public contact and notice destinations; these identifiers are never translated. */
export const PRODUCTION_NOTICE_ORIGIN = "https://vela.vela-light.workers.dev";
/**
 * Where the real Vela's notice links point. Since 13 December 2026 vela-light.com is the US website,
 * not this pilot's: /privacy there opens the US site's own privacy page, /privacy/zh-TW forwards to
 * it, and /terms, /security and /data-rights answer 404. The pilot's notices are still on
 * PRODUCTION_NOTICE_ORIGIN. Builds already on phones keep these links until an update changes them.
 */
export const PUBLIC_SITE_ORIGIN = "https://vela-light.com";
export const SUPPORT_EMAIL = "support@vela-light.com";
export const SUPPORT_URL =
  "mailto:support@vela-light.com?subject=Vela%20help%20or%20data%20request";

/**
 * Where a notice page opens: the test copy shows its own pages, and the real Vela, or a build with no
 * server, opens them on vela-light.com (PUBLIC_SITE_ORIGIN says what that shows now).
 */
export function noticeUrl(path: string, api: string | undefined = apiBaseUrl): string {
  const origin =
    api === undefined || api === "" || api === PRODUCTION_NOTICE_ORIGIN ? PUBLIC_SITE_ORIGIN : api;
  return `${origin}${path}`;
}
