import { describe, expect, it } from "vitest";
import { eventToIcs } from "@/domain/calendar";
import { EVENTS } from "@/data/events";

const now = new Date("2026-12-12T08:00:00Z");
const ics = (slug: string) =>
  eventToIcs(EVENTS.find((e) => e.slug === slug)!, `https://example.test/${slug}`, now);

describe("eventToIcs", () => {
  it("pune zile întregi pentru festivaluri, cu DTEND exclusiv", () => {
    const text = ics("beach-please-2027");
    expect(text).toContain("DTSTART;VALUE=DATE:20270707\r\n");
    expect(text).toContain("DTEND;VALUE=DATE:20270712\r\n");
    expect(text).toContain("SUMMARY:Beach\\, Please! 2027\r\n");
  });

  it("pune ore exacte în UTC pentru o seară de club", () => {
    const text = ics("manele-la-subsol");
    expect(text).toContain("DTSTART:20270213T200000Z\r\n");
    expect(text).toContain("DTEND:20270214T000000Z\r\n");
  });

  it("nu depășește 75 de octeți pe linie", () => {
    for (const event of EVENTS) {
      const lines = eventToIcs(event, `https://example.test/${"x".repeat(120)}`, now).split("\r\n");
      for (const line of lines) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});
