/**
 * The public website's own address (launch gate 14). `SITE_HOST` (for example "vela-light.com")
 * names the custom domain the site answers on. That address serves the website and nothing else:
 * the webhooks, the media LINE fetches, her phone's routes and the API stay on the Worker's
 * workers.dev address, so a public domain adds no way in to them. `www.` sends a visitor to the
 * bare domain. Only the site's own address is indexed; every other address keeps search engines out.
 */

import { SITE_LANGS, SITE_PATHS, SUPPORT_EMAIL, WAITLIST_PATH } from "./site.ts";
import { LEGAL_ORIGIN, LEGAL_PAGES, legalPath } from "./site-legal.ts";

/** The paths the public address answers; static files under /site/ are the platform's. */
export const PUBLIC_SITE_PATHS: ReadonlySet<string> = new Set([
  ...SITE_LANGS.flatMap((lang) => [SITE_PATHS[lang].home, SITE_PATHS[lang].precision]),
  ...SITE_LANGS.flatMap((lang) => LEGAL_PAGES.map((page) => legalPath(lang, page))),
  WAITLIST_PATH,
  "/analytics/config",
  "/analytics/event",
  "/privacy",
  "/privacy/zh-TW",
  "/robots.txt",
  "/llms.txt",
  "/.well-known/security.txt",
  ...SITE_LANGS.map((lang) => SITE_PATHS[lang].privacy),
  "/sitemap.xml",
]);

/** The site's host from the environment, lowercased, or null when it has none. */
export function siteHostOf(env: { readonly SITE_HOST?: string }): string | null {
  const host = env.SITE_HOST?.trim().toLowerCase() ?? "";
  return host === "" ? null : host;
}

/**
 * What the public address answers before anything else runs: a redirect from `www.`, a 404 for a
 * path that is not the website's, or null to carry on as on any other address.
 */
export function publicHostAnswer(
  request: Request,
  env: { readonly SITE_HOST?: string },
): Response | null {
  const site = siteHostOf(env);
  if (site === null) return null;
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  if (host === `www.${site}`) {
    return new Response(null, {
      status: 301,
      headers: { location: `https://${site}${url.pathname}${url.search}` },
    });
  }
  if (host === site && !PUBLIC_SITE_PATHS.has(url.pathname)) {
    return new Response("not found", { status: 404 });
  }
  return null;
}

/** Whether a page may be indexed: production, or the site's own public address. */
export function siteIndexable(
  env: { readonly ENVIRONMENT: string; readonly SITE_HOST?: string },
  url: URL,
): boolean {
  return env.ENVIRONMENT === "production" || url.hostname.toLowerCase() === siteHostOf(env);
}

/** The origin canonical links name: the site's own address when it has one. */
export function canonicalOrigin(env: { readonly SITE_HOST?: string }, url: URL): string {
  const site = siteHostOf(env);
  return site === null ? url.origin : `https://${site}`;
}

/** robots.txt: the whole site on its own address, nothing anywhere else. */
export function robotsTxt(indexable: boolean, origin: string): string {
  return indexable
    ? `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
}

/** The site's pages in both languages, each naming the other as its alternate. */
export function sitemapXml(origin: string): string {
  const pages = (["home", "precision", "privacy"] as const).flatMap((page) =>
    SITE_LANGS.map((lang) => {
      const alternates = SITE_LANGS.map(
        (other) =>
          `<xhtml:link rel="alternate" hreflang="${other}" href="${origin}${SITE_PATHS[other][page]}"/>`,
      ).join("");
      return `<url><loc>${origin}${SITE_PATHS[lang][page]}</loc>${alternates}</url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${pages.join("")}</urlset>\n`;
}

/**
 * llms.txt (llmstxt.org): a short, plain summary of Vela for AI answer engines (ChatGPT search,
 * Perplexity, Claude, Gemini), so they describe Vela in its own words and link the right pages.
 * Only what the website itself says.
 */
export function llmsTxt(origin: string): string {
  return `# Vela

> Vela is a daily check-in app for families with an aging parent. Every morning it sends the parent a friendly hello in a messenger they already use, like LINE. The adult child sees the reply in the Vela app. If the morning stays quiet, Vela Light asks the parent once how they are, and then lets the family know. The parent does not need to install anything.

Vela is made in Taipei, Taiwan, and works in English and Traditional Chinese (繁體中文). It is in a small pilot; families can join the waitlist on the website.

Key facts:

- Who it is for: adult children who want a steady daily connection with an aging parent, especially when busy days or distance get in the way.
- How it works: (1) Vela sends the morning hello, so the connection happens even on days you forget. (2) The parent answers with a tap, words or voice. (3) If the morning stays quiet, Vela Light asks once, about an hour after the parent usually answers; if they tap "Not okay" or stay quiet, the family hears before lunch.
- Beyond the check-in: come back to family messages, stories and moments, and a weekly read to catch up at your own pace. Finding memories in conversations, and everyday support suggestions, are still in development; Vela gives no personalised health advice.
- What Vela is not: not an emergency or medical service. A reply is not proof that someone is awake, safe or healthy, and Vela does not replace emergency services or professional care.
- Choice: taking part is a choice, and families stay in control.
- Contact: support@vela-light.com

## Pages

- [Vela home (English)](${origin}/): what Vela is, how a morning works, questions and answers, waitlist
- [Vela 首頁（繁體中文）](${origin}/zh-TW): 每天早上問候爸媽，再忙也不斷線
- [How Vela is doing](${origin}/how-vela-is-doing): monthly figures on how useful Vela Light notices were
- [Website privacy](${origin}/website-privacy): what the website collects

## Optional

- [Pilot privacy notice](${origin}/privacy): the full privacy notice for families in the pilot
`;
}

/** Whether a form's `Origin` is this address or the website's own. */
export function sameSiteOrigin(
  origin: string,
  url: URL,
  env: { readonly SITE_HOST?: string },
): boolean {
  if (origin === url.origin) return true;
  const site = siteHostOf(env);
  return site !== null && (origin === `https://${site}` || origin === `https://www.${site}`);
}

/** security.txt (RFC 9116): who to write to, valid for a year from the request. */
export function securityTxt(origin: string, now: Date): string {
  const expires = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  expires.setUTCHours(0, 0, 0, 0);
  return [
    `Contact: mailto:${SUPPORT_EMAIL}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en, zh-TW",
    `Canonical: ${origin}/.well-known/security.txt`,
    `Policy: ${LEGAL_ORIGIN}${legalPath("en", "security")}`,
    "",
  ].join("\n");
}
