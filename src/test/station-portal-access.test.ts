import { describe, expect, it } from "vitest";
import { portalLinkValid } from "@/lib/station-portal-access";
const now = Date.parse("2026-12-14T00:00:00Z");
const system = { id: "station-a", customer_phone: "967770000001", active: true };
const link = {
  system_id: "station-a",
  customer_phone: system.customer_phone,
  expires_at: "2026-12-15T00:00:00Z",
  revoked_at: null,
};
describe("private station link", () => {
  it("opens only its active linked station", () =>
    expect(portalLinkValid(link, system, now)).toBe(true));
  it("cannot authorize another station", () =>
    expect(portalLinkValid(link, { ...system, id: "station-b" }, now)).toBe(false));
  it("rejects expired links", () =>
    expect(portalLinkValid({ ...link, expires_at: "2026-12-14T00:00:00Z" }, system, now)).toBe(
      false,
    ));
  it("rejects revoked links", () =>
    expect(portalLinkValid({ ...link, revoked_at: "2026-12-13T00:00:00Z" }, system, now)).toBe(
      false,
    ));
  it("rejects inactive stations", () =>
    expect(portalLinkValid(link, { ...system, active: false }, now)).toBe(false));
  it("rejects links after changing the customer", () =>
    expect(portalLinkValid(link, { ...system, customer_phone: "967770000002" }, now)).toBe(false));
});
