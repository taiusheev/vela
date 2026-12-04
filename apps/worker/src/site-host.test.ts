import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { PilotEnv } from "./env.ts";
import { createWorker } from "./pilot-worker.ts";
import { createFakePilotRuntime, namesOf, testEnv } from "./testing/fakes.ts";

const public_: PilotEnv = { ...testEnv, ENVIRONMENT: "staging", SITE_HOST: "vela-light.com" };

async function send(request: Request | string, env: PilotEnv = public_) {
  const fake = createFakePilotRuntime();
  const ctx = createExecutionContext();
  const response = await createWorker(fake.runtime).fetch(
    typeof request === "string" ? new Request(request) : request,
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return { response, fake };
}

describe("the website's own address", () => {
  it("serves the website, indexed, with canonical links on its own address", async () => {
    const { response } = await send("https://vela-light.com/zh-TW");
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).not.toContain('name="robots"');
    expect(body).toContain('<link rel="canonical" href="https://vela-light.com/zh-TW">');
  });

  it("keeps workers.dev out of search engines and points its canonical links at the site", async () => {
    const { response } = await send("https://vela.vela-light-staging.workers.dev/");
    const body = await response.text();

    expect(body).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(body).toContain('<link rel="canonical" href="https://vela-light.com/">');
  });

  it("sends www. to the bare domain, path and query kept", async () => {
    const { response } = await send("https://www.vela-light.com/how-vela-is-doing?ref=x");

    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://vela-light.com/how-vela-is-doing?ref=x");
  });

  // The webhooks, her phone's routes, the media LINE fetches and the API stay on workers.dev.
  it.each([
    ["POST", "/webhooks/telegram"],
    ["POST", "/webhooks/line"],
    ["POST", "/webhooks/clerk"],
    ["GET", "/v1/me"],
    ["POST", "/device/messages"],
    ["GET", "/media/a/b"],
    ["GET", "/healthz"],
    ["GET", "/admin"],
  ])("answers 404 to %s %s on the public address and runs nothing", async (method, path) => {
    const { response, fake } = await send(new Request(`https://vela-light.com${path}`, { method }));

    expect(response.status).toBe(404);
    expect(namesOf(fake.calls)).toEqual([]);
    expect(fake.built()).toBe(0);
  });

  it("still takes the waitlist and serves the privacy notice there", async () => {
    const form = await send(
      new Request("https://vela-light.com/waitlist", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ email: "a@b.co", lang: "en" }),
      }),
    );
    const privacy = await send("https://vela-light.com/privacy");

    expect(form.response.status).toBe(303);
    expect(namesOf(form.fake.calls)).toEqual(["joinWaitlist"]);
    expect(privacy.response.status).toBe(200);
  });

  it("leaves every other address as it was when no site host is set", async () => {
    const { response } = await send("https://vela-light.com/healthz", testEnv);

    expect(response.status).not.toBe(404);
  });

  it("invites crawlers on its own address and turns them away elsewhere", async () => {
    const own = await (await send("https://vela-light.com/robots.txt")).response.text();
    const other = await (
      await send("https://vela.vela-light-staging.workers.dev/robots.txt")
    ).response.text();
    const map = await (await send("https://vela-light.com/sitemap.xml")).response.text();

    expect(own).toBe("User-agent: *\nAllow: /\nSitemap: https://vela-light.com/sitemap.xml\n");
    expect(other).toBe("User-agent: *\nDisallow: /\n");
    expect(map).toContain("<loc>https://vela-light.com/zh-TW/how-vela-is-doing</loc>");
    expect(map.match(/<url>/g)).toHaveLength(6);
  });

  // Search and AI answer engines: facts that match the page, every language, and a plain summary.
  it.each([
    ["en", "https://vela-light.com/", "What is Vela?"],
    ["zh-TW", "https://vela-light.com/zh-TW", "Vela 是什麼？"],
  ])(
    "describes Vela to search engines in %s, matching what the page shows",
    async (lang, url, first) => {
      const { response } = await send(url);
      const body = await response.text();

      expect(body).toContain(
        '<link rel="alternate" hreflang="x-default" href="https://vela-light.com/">',
      );
      expect(body).toContain(
        `<meta property="og:locale" content="${lang === "en" ? "en_US" : "zh_TW"}">`,
      );
      const block = body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
      expect(block).toBeDefined();
      const facts = JSON.parse(block ?? "{}") as {
        "@graph": {
          "@type": string;
          mainEntity?: { name: string; acceptedAnswer: { text: string } }[];
        }[];
      };
      const types = facts["@graph"].map((node) => node["@type"]);
      expect(types).toEqual([
        "Organization",
        "WebSite",
        "SoftwareApplication",
        "WebPage",
        "FAQPage",
      ]);
      const faq = facts["@graph"].find((node) => node["@type"] === "FAQPage")?.mainEntity ?? [];
      expect(faq[0]?.name).toBe(first);
      // Every question in the facts is one a visitor can read on the page.
      for (const question of faq) expect(body).toContain(`<summary>${question.name}</summary>`);
    },
  );

  it("serves llms.txt on the site's address, in plain words, with its own links", async () => {
    const { response } = await send("https://vela-light.com/llms.txt");
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(text.startsWith("# Vela\n")).toBe(true);
    expect(text).toContain("](https://vela-light.com/zh-TW)");
    expect(text).not.toMatch(
      /monitor|check(s|ed|ing)? (in )?on|tracking|tracked|keep an eye|surveil/i,
    );
    expect(text).not.toMatch(/監控|監視|追蹤|定位/);
  });

  it("keeps llms.txt off addresses search engines should not read", async () => {
    const { response } = await send("https://vela.vela-light-staging.workers.dev/llms.txt");

    expect(response.status).toBe(404);
  });
});
