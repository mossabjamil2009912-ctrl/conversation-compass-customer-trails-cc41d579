import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { FrontendRedirect } from "@/components/FrontendRedirect";
import { DEFAULT_FRONTEND_URL } from "@/lib/server-url-rules";

const api = vi.hoisted(() => ({ getFrontendUrl: vi.fn() }));
vi.mock("@/lib/crm.functions", () => ({ getFrontendUrl: api.getFrontendUrl }));
const preview = "https://id-preview--0f7a729a-bb46-4887-b594-135cdc1b457a.lovable.app";

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  api.getFrontendUrl.mockResolvedValue({ url: DEFAULT_FRONTEND_URL });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("opens production without a move screen even with a saved preview destination", async () => {
  vi.stubGlobal("location", new URL(DEFAULT_FRONTEND_URL));
  localStorage.setItem("actes_frontend_url", preview);
  render(<FrontendRedirect />);
  await waitFor(() => expect(api.getFrontendUrl).toHaveBeenCalled());
  await waitFor(() => expect(localStorage.getItem("actes_frontend_url")).toBeNull());
  expect(screen.queryByText("جارٍ تنزيل التطبيق من الرابط الجديد")).toBeNull();
  expect(document.querySelector("iframe")).toBeNull();
});

it("keeps preview visits on the preview rather than moving them to production", () => {
  vi.stubGlobal("location", new URL(preview));
  render(<FrontendRedirect />);
  expect(api.getFrontendUrl).not.toHaveBeenCalled();
  expect(screen.queryByText("جارٍ تنزيل التطبيق من الرابط الجديد")).toBeNull();
});

it("never redirects an imported deployment to the source's saved frontend", () => {
  vi.stubGlobal("location", new URL("https://customer-conversation-atlas.lovable.app"));
  localStorage.setItem("actes_frontend_url", DEFAULT_FRONTEND_URL);
  render(<FrontendRedirect />);
  expect(api.getFrontendUrl).not.toHaveBeenCalled();
  expect(screen.queryByText("جارٍ تنزيل التطبيق من الرابط الجديد")).toBeNull();
  expect(document.querySelector("iframe")).toBeNull();
});

it("moves a legacy visit to production instead of its stale saved preview", () => {
  vi.stubGlobal("location", new URL("https://actes-crm.lovable.app"));
  localStorage.setItem("actes_frontend_url", preview);
  render(<FrontendRedirect />);
  expect(screen.getByText(DEFAULT_FRONTEND_URL)).toBeInTheDocument();
  expect(screen.queryByText(preview)).toBeNull();
  expect(document.querySelector("iframe")?.src).toBe(`${DEFAULT_FRONTEND_URL}/`);
});