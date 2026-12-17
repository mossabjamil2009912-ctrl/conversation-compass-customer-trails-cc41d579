import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FRONTEND_URL, FRONTEND_ALIAS_HOSTS, LEGACY_FRONTEND_HOSTS, resolveFrontendUrl } from "../lib/server-url-rules";
import { DEFAULT_SERVICE_URL, getServiceUrl, SERVICE_URL_KEY } from "../lib/manual-update";

describe("Published service address", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("location", new URL(DEFAULT_FRONTEND_URL));
  });
  afterEach(() => vi.unstubAllGlobals());
  it("keeps a new deployment independent of the imported source service", () => {
    const destination = "https://customer-conversation-atlas.lovable.app";
    vi.stubGlobal("location", new URL(destination));
    expect(getServiceUrl()).toBe(destination);
    localStorage.setItem(SERVICE_URL_KEY, DEFAULT_SERVICE_URL);
    expect(getServiceUrl()).toBe(destination);
    localStorage.setItem(SERVICE_URL_KEY, "https://custom.example.org");
    expect(getServiceUrl()).toBe("https://custom.example.org");
  });
  it("uses this project's host for the app and updates", () => {
    expect(DEFAULT_FRONTEND_URL).toBe("https://conversation-compass-customer-trails.lovable.app");
    expect(LEGACY_FRONTEND_HOSTS).not.toContain(new URL(DEFAULT_FRONTEND_URL).host);
    expect(DEFAULT_SERVICE_URL).toBe(DEFAULT_FRONTEND_URL);
    expect(getServiceUrl()).toBe(DEFAULT_FRONTEND_URL);
  });
  it("moves saved old app addresses to the current address", () => {
    for (const host of FRONTEND_ALIAS_HOSTS) {
      localStorage.setItem(SERVICE_URL_KEY, `https://${host}`);
      expect(getServiceUrl()).toBe(DEFAULT_FRONTEND_URL);
      expect(localStorage.getItem(SERVICE_URL_KEY)).toBe(DEFAULT_FRONTEND_URL);
    }
  });
  it("preserves a separately configured service", () => {
    localStorage.setItem(SERVICE_URL_KEY, "https://custom.example.org");
    expect(getServiceUrl()).toBe("https://custom.example.org");
  });
  it("repairs a saved preview destination without treating previews as old sites", () => {
    const previewHost = "id-preview--0f7a729a-bb46-4887-b594-135cdc1b457a.lovable.app";
    expect(resolveFrontendUrl(`https://${previewHost}`)).toBe(DEFAULT_FRONTEND_URL);
    expect(LEGACY_FRONTEND_HOSTS).not.toContain(previewHost);
  });
  it("resolves the imported backup's frontend address without changing its stored value", () => {
    const imported = "https://conversation-compass-customer-trails.lovable.app";
    expect(resolveFrontendUrl(imported)).toBe(DEFAULT_FRONTEND_URL);
    expect(imported).toBe("https://conversation-compass-customer-trails.lovable.app");
    expect(resolveFrontendUrl("https://custom.example.org")).toBe("https://custom.example.org");
    expect(resolveFrontendUrl(null)).toBe(DEFAULT_FRONTEND_URL);
  });
});
