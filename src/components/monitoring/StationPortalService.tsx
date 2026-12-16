import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { requestStationService } from "@/lib/station-portal.functions";
import { Button } from "@/components/ui/button";
import { useBackLayer } from "@/lib/use-back-layer";

export function StationPortalService({ token }: { token: string }) {
  const [open, setOpen] = useState(false),
    [kind, setKind] = useState<"maintenance" | "cleaning">("maintenance"),
    [notes, setNotes] = useState("");
  const [requestId, setRequestId] = useState("");
  const send = useServerFn(requestStationService);
  const m = useMutation({ mutationFn: () => send({ data: { token, kind, notes, requestId } }) });
  useBackLayer(open, () => {
    if (!m.isPending) setOpen(false);
  });
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          m.reset();
          setRequestId(crypto.randomUUID());
          setOpen(true);
        }}
      >
        طلب زيارة صيانة أو تنظيف ألواح
      </Button>
      {open && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-foreground/40 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="طلب خدمة للمحطة"
            className="grid w-full max-w-md gap-4 rounded-2xl border border-border bg-background p-5"
            onSubmit={(e) => {
              e.preventDefault();
              m.mutate();
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">طلب خدمة للمحطة</h2>
              <Button
                variant="ghost"
                type="button"
                disabled={m.isPending}
                onClick={() => setOpen(false)}
              >
                إغلاق
              </Button>
            </div>
            {m.isSuccess ? (
              <div role="status" className="grid gap-2">
                <p className="font-bold text-primary">تم تسجيل طلبك لدى دعم أكتس</p>
                <p>
                  رقم الطلب: <bdi>{m.data.ticketNo}</bdi>
                </p>
                <p className="text-sm text-muted-foreground">
                  سيتم التواصل معك لتحديد الموعد؛ هذا ليس تأكيداً لزيارة.
                </p>
              </div>
            ) : (
              <>
                <label className="grid gap-2 text-sm">
                  نوع الخدمة
                  <select
                    aria-label="نوع الخدمة"
                    disabled={m.isPending}
                    value={kind}
                    onChange={(e) => setKind(e.target.value as "maintenance" | "cleaning")}
                    className="rounded-lg border border-input bg-background p-2"
                  >
                    <option value="maintenance">زيارة صيانة</option>
                    <option value="cleaning">تنظيف ألواح</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm">
                  ملاحظات إضافية
                  <textarea
                    aria-label="ملاحظات إضافية"
                    disabled={m.isPending}
                    value={notes}
                    maxLength={1000}
                    onChange={(e) => setNotes(e.target.value)}
                    className="min-h-24 rounded-lg border border-input bg-background p-3"
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  يُحفظ الطلب مع اسم محطتك لدى فريق الدعم.
                </p>
                {m.isError && (
                  <p role="alert" className="text-sm text-destructive">
                    {m.error.message}
                  </p>
                )}
                <Button type="submit" disabled={m.isPending}>
                  {m.isPending ? "جارٍ تسجيل الطلب…" : "تأكيد طلب الخدمة"}
                </Button>
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
}
