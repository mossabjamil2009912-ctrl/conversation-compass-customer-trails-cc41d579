import { stationBrand } from "@/lib/telemetry/types";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { readStationPortal } from "@/lib/station-portal.functions";
import { StationDisplay } from "@/components/monitoring/station/StationDisplay";
import { StationView } from "@/components/monitoring/station/StationView";
import { StationPortalService } from "@/components/monitoring/StationPortalService";
import { Button } from "@/components/ui/button";
import logo from "@/assets/actes-station-default.png.asset.json";

const options = (token: string) =>
  queryOptions({
    queryKey: ["station-portal", token],
    queryFn: () => readStationPortal({ data: { token } }),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    meta: { private: true },
  });
export const Route = createFileRoute("/station/$token")({
  head: () => ({
    meta: [
      { title: "أكتس — بوابة محطتك الخاصة" },
      { name: "description", content: "تابع محطتك الخاصة واطلب خدمات أكتس." },
      { property: "og:title", content: "أكتس — بوابة العميل" },
      { property: "og:description", content: "متابعة محطة الطاقة وخدمات الصيانة من أكتس." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(options(params.token)),
  pendingComponent: () => (
    <main dir="rtl" className="grid min-h-screen place-items-center bg-background">
      <p role="status">جارٍ فتح بوابتك الخاصة…</p>
    </main>
  ),
  errorComponent: PortalError,
  notFoundComponent: () => (
    <main dir="rtl" className="p-6">
      البوابة غير متاحة؛ اطلب رابطاً جديداً من أكتس.
    </main>
  ),
  component: Portal,
});
function PortalError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main dir="rtl" className="grid min-h-screen place-items-center bg-background p-6">
      <section className="grid max-w-md gap-4 rounded-2xl border border-border bg-card p-6">
        <h1 className="text-xl font-bold">تعذر فتح بوابة العميل</h1>
        <p role="alert">{error instanceof Error ? error.message : "اطلب رابطاً جديداً من أكتس"}</p>
        <Button
          onClick={async () => {
            await router.invalidate();
            reset();
          }}
        >
          إعادة المحاولة
        </Button>
      </section>
    </main>
  );
}
function Portal() {
  const { token } = Route.useParams();
  const { data: station } = useSuspenseQuery(options(token));
  return (
    <main
      dir="rtl"
      className="station-screen min-h-screen bg-background px-4 py-6 text-foreground lg:px-8"
    >
      <div className="mx-auto grid w-full max-w-2xl gap-5 lg:max-w-none">
        <header className="flex items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-card p-5">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-primary">
              أكتس · عناية مستمرة بمنظومتك
            </p>
            <h1 className="mt-2 break-words text-xl font-bold lg:text-3xl">{station.name}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              بوابتك الخاصة لمتابعة المحطة وطلب الخدمة
            </p>
          </div>
          <img
            src={logo.url}
            alt="ACTES أكتس"
            width={140}
            height={82}
            fetchPriority="high"
            className="h-16 w-28 shrink-0 object-contain lg:h-20 lg:w-36"
          />
        </header>
        <StationDisplay>
          <StationView
            systemId={station.id}
            name={station.name}
            brand={stationBrand(station.brand)}
            tariff={0}
            expectedDaily={station.expectedDaily}
            portalToken={token}
            serviceAction={<StationPortalService token={token} />}
          />
        </StationDisplay>
        <footer className="text-center text-xs text-muted-foreground">
          ACTES أكتس · الرابط خاص بك، لا تشاركه مع الآخرين
        </footer>
      </div>
    </main>
  );
}
