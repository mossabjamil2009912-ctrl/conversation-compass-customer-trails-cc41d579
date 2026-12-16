import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MonitoringAdmin } from "@/components/monitoring/MonitoringAdmin";
const api = vi.hoisted(() => ({
  public: vi.fn(),
  admin: vi.fn(),
  sync: vi.fn(),
  mutation: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/noc-edit.functions", () => ({ renameNocStation: api.mutation }));
vi.mock("@/lib/monitoring.functions", () => ({
  publicSystems: api.public,
  adminSystems: api.admin,
  adminSyncSolis: api.sync,
  adminSyncDeye: api.sync,
  adminSyncHuawei: api.sync,
  adminLinkCustomer: api.mutation,
  adminRemoveSystem: api.mutation,
  adminSaveSystem: api.mutation,
  adminTestSystem: api.mutation,
  adminRenameSystem: api.mutation,
}));
vi.mock("@/lib/use-back-layer", () => ({ useBackLayer: () => {} }));
vi.mock("@/components/monitoring/station/StationView", () => ({ StationView: () => null }));
vi.mock("@/components/monitoring/StationPortalShare", () => ({ StationPortalShare: () => null }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("places بقالة الريان with entirely empty readings in stopped even with a recent request timestamp", async () => {
  const ts = new Date().toISOString();
  api.public.mockResolvedValue({
    systems: [
      {
        id: "rayyan",
        customer_name: "بقالة الريان",
        brand: "deye",
        last_seen_at: ts,
        customer_phone: "",
        station_id: "62759465",
      },
    ],
    latest: [
      {
        system_id: "rayyan",
        ts,
        pv_kw: null,
        load_kw: null,
        grid_kw: null,
        soc: null,
        battery_v: null,
        day_pv_kwh: null,
      },
    ],
    days: [],
    alerts: [],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  const stopped = await screen.findByRole("button", { name: /^متوقفة/ });
  expect(screen.queryByRole("button", { name: /بقالة الريان/ })).toBeNull();
  fireEvent.click(stopped);
  expect(await screen.findByRole("button", { name: /بقالة الريان/ })).toHaveTextContent(
    "غير متصلة",
  );
  client.clear();
});
it("orders station names alphabetically across brands, status lists and search results", async () => {
  const ts = new Date().toISOString();
  api.public.mockResolvedValue({
    systems: [
      { id: "z", customer_name: "محطة زيد", brand: "solis", last_seen_at: ts },
      { id: "b", customer_name: "محطة بلال", brand: "deye", last_seen_at: ts },
      { id: "a", customer_name: "محطة أحمد", brand: "solis", last_seen_at: ts },
      { id: "oz", customer_name: "متوقفة زيد", brand: "solis", last_seen_at: null },
      { id: "oa", customer_name: "متوقفة أحمد", brand: "deye", last_seen_at: null },
    ].map((s) => ({ ...s, customer_phone: "", station_id: s.id })),
    latest: ["z", "b", "a"].map((id) => ({
      system_id: id,
      ts,
      pv_kw: 2.5,
      load_kw: 1.8,
      grid_kw: null,
      soc: 60,
      battery_v: 48,
      day_pv_kwh: 4,
    })),
    days: [],
    alerts: [],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  const names = () =>
    screen
      .getAllByRole("img", { name: /^شعار / })
      .map((img) => img.getAttribute("alt")?.replace("شعار ", ""));
  await screen.findByRole("button", { name: /محطة أحمد/ });
  expect(names()).toEqual(["محطة أحمد", "محطة بلال", "محطة زيد"]);
  fireEvent.click(screen.getByRole("button", { name: "Solis" }));
  expect(names()).toEqual(["محطة أحمد", "محطة زيد"]);
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  fireEvent.change(screen.getByRole("textbox", { name: "بحث" }), { target: { value: "محطة" } });
  expect(names()).toEqual(["محطة أحمد", "محطة بلال", "محطة زيد"]);
  fireEvent.change(screen.getByRole("textbox", { name: "بحث" }), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: /^متوقفة/ }));
  expect(names()).toEqual(["متوقفة أحمد", "متوقفة زيد"]);
  client.clear();
});
it("keeps stations with supplied loads in the working list despite grid faults or zero solar generation", async () => {
  const ts = new Date().toISOString();
  api.public.mockResolvedValue({
    systems: ["battery-powered", "grid-powered", "not-supplied"].map((id) => ({
      id,
      last_seen_at: ts,
      customer_name: id,
      customer_phone: "",
      brand: "solis",
      station_id: id,
    })),
    latest: [
      { system_id: "battery-powered", ts, load_kw: 12.4, pv_kw: 0, grid_kw: 0 },
      { system_id: "grid-powered", ts, load_kw: 34.9, pv_kw: 0, grid_kw: 34.9 },
      { system_id: "not-supplied", ts, load_kw: 0, pv_kw: 0, grid_kw: 0 },
    ],
    days: [],
    alerts: ["battery-powered", "grid-powered", "not-supplied"].map((id) => ({
      id,
      system_id: id,
      kind: "fault",
      detail: "NO-Grid",
    })),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Solis" }));
  expect(await screen.findByRole("button", { name: /battery-powered/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /grid-powered/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /not-supplied/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^تنبيه/ }));
  expect(screen.queryByRole("button", { name: /battery-powered/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /grid-powered/ })).toBeNull();
  expect(screen.getByRole("button", { name: /not-supplied/ })).toBeTruthy();
  client.clear();
});
it("password-free entry uses only public readings even when staff data is cached", async () => {
  api.public.mockResolvedValue({ systems: [], latest: [], days: [], alerts: [] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["admin-systems"], { systems: [{ customer_phone: "private-phone" }] });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(api.public).toHaveBeenCalledTimes(1));
  expect(api.public.mock.calls[0]).toEqual([]);
  expect(api.admin).not.toHaveBeenCalled();
  expect(api.sync).not.toHaveBeenCalled();
  expect(api.mutation).not.toHaveBeenCalled();
  client.clear();
});
it("main list shows only working stations; stopped and red ones live in their own lists", async () => {
  const system = (id: string, last_seen_at: string | null) => ({
    id,
    last_seen_at,
    customer_name: id,
    customer_phone: "",
    brand: "solis",
    station_id: id,
  });
  api.public.mockResolvedValue({
    systems: [
      system("healthy-first", new Date().toISOString()),
      system("offline-second", null),
      system("fault-third", null),
      system("orange-fourth", new Date().toISOString()),
    ],
    latest: ["healthy-first", "orange-fourth"].map((id) => ({
      system_id: id,
      ts: new Date().toISOString(),
      pv_kw: 3.2,
      load_kw: 2.1,
      grid_kw: null,
      soc: 70,
      battery_v: 48,
      day_pv_kwh: 6,
    })),
    days: [],
    alerts: [
      { id: "fault", system_id: "fault-third", kind: "fault", detail: "" },
      { id: "low", system_id: "orange-fourth", kind: "low_output", detail: "" },
    ],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Solis" }));
  const stationOrder = () =>
    screen
      .getAllByRole("button")
      .filter((b) =>
        /healthy-first|offline-second|fault-third|orange-fourth/.test(b.textContent ?? ""),
      )
      .map(
        (b) => b.textContent?.match(/healthy-first|offline-second|fault-third|orange-fourth/)?.[0],
      );
  await waitFor(() => expect(stationOrder()).toEqual(["healthy-first", "orange-fourth"]));
  fireEvent.click(screen.getByRole("button", { name: /متوقفة/ }));
  expect(stationOrder()).toEqual(["offline-second"]);
  fireEvent.click(screen.getByRole("button", { name: /^تنبيه/ }));
  expect(stationOrder()).toEqual(["fault-third"]);
  client.clear();
});
it("shows failure details only under the alert filter", async () => {
  api.public.mockResolvedValue({
    systems: [
      {
        id: "f",
        last_seen_at: null,
        customer_name: "f",
        customer_phone: "",
        brand: "solis",
        station_id: "f",
      },
    ],
    latest: [],
    days: [],
    alerts: [{ id: "a", system_id: "f", kind: "fault", detail: "عطل الإنفرتر" }],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Solis" }));
  await screen.findByRole("button", { name: /^تنبيه/ });
  expect(screen.queryByText("عطل الإنفرتر")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^تنبيه/ }));
  expect(screen.getByText("عطل الإنفرتر")).toBeTruthy();
  client.clear();
});
it("refreshes stored readings every minute", async () => {
  api.public.mockResolvedValue({ systems: [], latest: [], days: [], alerts: [] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(api.public).toHaveBeenCalledTimes(1));
  const query = client.getQueryCache().find({ queryKey: ["public-systems"] });
  expect(query?.observers[0]?.options.refetchInterval).toBe(60_000);
  client.clear();
});
it("reads updated measurements after closing a station", async () => {
  const data = (pv_kw: number, soc: number) => ({
    systems: [
      {
        id: "s",
        customer_name: "station",
        customer_phone: "",
        brand: "solis",
        station_id: "s",
        last_seen_at: new Date().toISOString(),
      },
    ],
    latest: [{ system_id: "s", pv_kw, soc, day_pv_kwh: 0.1, ts: new Date().toISOString() }],
    days: [],
    alerts: [],
  });
  api.public.mockResolvedValueOnce(data(1.2, 32)).mockResolvedValue(data(4.4, 29));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Solis" }));
  const card = await screen.findByRole("button", { name: /station/ });
  expect(card.textContent).toContain("32 %");
  fireEvent.click(card);
  fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /station/ }).textContent).toContain("4.4 kW"),
  );
  expect(screen.getByRole("button", { name: /station/ }).textContent).toContain("29 %");
  expect(api.public).toHaveBeenCalledTimes(2);
  client.clear();
});

it("All shows both brands immediately and switches between brands without a separate screen", async () => {
  const ts = new Date().toISOString();
  api.public.mockResolvedValue({
    systems: [
      {
        id: "s",
        last_seen_at: ts,
        customer_name: "solis-station",
        customer_phone: "",
        brand: "solis",
        station_id: "s",
      },
      {
        id: "d",
        last_seen_at: ts,
        customer_name: "deye-station",
        customer_phone: "",
        brand: "deye",
        station_id: "d",
      },
    ],
    latest: ["s", "d"].map((id) => ({
      system_id: id,
      ts,
      pv_kw: 2.5,
      load_kw: 1.8,
      grid_kw: null,
      soc: 60,
      battery_v: 48,
      day_pv_kwh: 4,
    })),
    days: [],
    alerts: [],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MonitoringAdmin pw="" readOnly />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole("button", { name: /solis-station/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /deye-station/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Solis" }));
  expect(screen.getByRole("button", { name: /solis-station/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /deye-station/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Deye" }));
  expect(screen.getByRole("button", { name: /deye-station/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /solis-station/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  expect(screen.getByRole("button", { name: /solis-station/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /deye-station/ })).toBeTruthy();
  client.clear();
});

it.each([
  ["lipower", "LiPower"],
  ["sungrow", "Sungrow"],
  ["sinexcel", "Sinexcel"],
  ["pylontech", "Pylontech"],
])("filters %s by its own stored brand without including Solis", async (brand, title) => {
  const ts = new Date().toISOString();
  api.public.mockResolvedValue({
    systems: [brand, "solis"].map((id) => ({
      id, brand: id, customer_name: `${id}-station`, customer_phone: "",
      station_id: id, last_seen_at: ts,
    })),
    latest: [brand, "solis"].map((id) => ({ system_id: id, ts, load_kw: 2, pv_kw: 1 })),
    days: [], alerts: [],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>);
  const target = await screen.findByRole("button", { name: title });
  await waitFor(() => expect(target).toHaveTextContent("1"));
  fireEvent.click(target);
  expect(screen.getByRole("button", { name: new RegExp(`${brand}-station`) })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /solis-station/ })).toBeNull();
  expect(screen.getByRole("button", { name: /^المحطات/ })).toHaveTextContent("1");
  expect(api.sync).not.toHaveBeenCalled();
  client.clear();
});

it("shows zero for unconnected brands without inventing station counts", async () => {
  api.public.mockResolvedValue({ systems: [], latest: [], days: [], alerts: [] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>);
  await waitFor(() => expect(api.public).toHaveBeenCalled());
  for (const name of ["LiPower", "Sungrow", "Sinexcel", "Pylontech"]) {
    expect(screen.getByRole("button", { name })).toHaveTextContent("0");
  }
  client.clear();
});
