import { describe, expect, it } from "vitest";
import { noticeUrl, PRODUCTION_NOTICE_ORIGIN } from "./support.ts";

describe("noticeUrl", () => {
  // Since 13 December 2026 vela-light.com is the US website, so these links reach its privacy
  // page or a 404, not the pilot's notices (PUBLIC_SITE_ORIGIN in support.ts).
  it("points the real Vela's notice links at vela-light.com", () => {
    expect(noticeUrl("/privacy", PRODUCTION_NOTICE_ORIGIN)).toBe("https://vela-light.com/privacy");
  });

  it("opens vela-light.com when the build has no server", () => {
    expect(noticeUrl("/terms", undefined)).toBe("https://vela-light.com/terms");
  });

  it("keeps the test copy's own notices", () => {
    const staging = "https://vela.vela-light-staging.workers.dev";
    expect(noticeUrl("/privacy", staging)).toBe(`${staging}/privacy`);
  });
});
