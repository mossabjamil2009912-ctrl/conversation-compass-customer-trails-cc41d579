import { describe, expect, it } from "vitest";
import { mapCity } from "@/components/monitoring/NocShowcase";

describe("mapCity", () => {
  it("shows only the governorate for Khamr", () => {
    expect(mapCity("خمر_عمران")).toEqual({ point: "عمران", label: "عمران" });
    expect(mapCity("سعوان_صنعاء")).toEqual({ point: "صنعاء", label: "صنعاء" });
    expect(mapCity("باجل_الحديدة")?.point).toBe("الحديدة");
  });
  it("keeps the capital distinct from Sanaa", () => {
    expect(mapCity("أمانة العاصمة")).toEqual({ point: "أمانة العاصمة", label: "أمانة العاصمة" });
  });
  it("shows only Hodeidah for Bajil", () => {
    expect(mapCity("باجل-الحديدة")).toEqual({ point: "الحديدة", label: "الحديدة" });
  });
  it("shows Hadramout for Mukalla and Seiyun", () => {
    expect(mapCity("المكلا")).toEqual({ point: "حضرموت", label: "حضرموت" });
    expect(mapCity("سيئون")).toEqual({ point: "حضرموت", label: "حضرموت" });
  });
  it("ignores empty cities", () => {
    expect(mapCity("")).toBeNull();
  });
});
