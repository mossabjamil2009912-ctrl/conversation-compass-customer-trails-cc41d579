import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { issueStationPortal, revokeStationPortals } from "@/lib/station-portal.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function StationPortalShare({
  pw,
  systemId,
  phone,
}: {
  pw: string;
  systemId: string;
  phone: string;
}) {
  const issue = useServerFn(issueStationPortal),
    revoke = useServerFn(revokeStationPortals);
  const [url, setUrl] = useState(""),
    [message, setMessage] = useState("");
  const create = useMutation({
    mutationFn: () => issue({ data: { pw, systemId } }),
    onSuccess: (r) => {
      setUrl(`${window.location.origin}/station/${r.token}`);
      setMessage("الرابط صالح لمدة 30 يوماً؛ شاركه مع صاحب المحطة فقط.");
    },
  });
  const cancel = useMutation({
    mutationFn: () => revoke({ data: { pw, systemId } }),
    onSuccess: () => {
      setUrl("");
      setMessage("تم إلغاء جميع روابط العميل لهذه المحطة.");
    },
  });
  const digits = phone.replace(/\D/g, "");
  return (
    <section className="grid gap-3 rounded-2xl border border-primary/20 bg-card p-4">
      <h3 className="font-bold">بوابة العميل الخاصة</h3>
      <p className="text-xs text-muted-foreground">
        محطة واحدة فقط، دون أدوات الإدارة. من يملك الرابط يستطيع عرض المحطة.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={create.isPending || cancel.isPending} onClick={() => create.mutate()}>
          إنشاء رابط العميل
        </Button>
        <Button
          variant="outline"
          disabled={create.isPending || cancel.isPending}
          onClick={() => {
            if (confirm("إلغاء جميع روابط العميل لهذه المحطة؟")) cancel.mutate();
          }}
        >
          إلغاء روابط العميل
        </Button>
      </div>
      {url && (
        <>
          <Input dir="ltr" aria-label="رابط بوابة العميل" value={url} readOnly />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setMessage("تم نسخ الرابط");
                } catch {
                  setMessage("انسخ الرابط من الحقل أعلاه");
                }
              }}
            >
              نسخ رابط العميل
            </Button>
            {/^\d{9,15}$/.test(digits) && (
              <Button variant="outline" asChild>
                <a
                  href={`https://wa.me/${digits.length === 9 ? `967${digits}` : digits}?text=${encodeURIComponent(`بوابتك الخاصة من أكتس ACTES؛ تابع محطتك وحمّل تقريرها واطلب الخدمة:\n${url}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  مشاركة عبر واتساب
                </a>
              </Button>
            )}
          </div>
        </>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {(create.isError || cancel.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {create.error?.message || cancel.error?.message}
        </p>
      )}
    </section>
  );
}
