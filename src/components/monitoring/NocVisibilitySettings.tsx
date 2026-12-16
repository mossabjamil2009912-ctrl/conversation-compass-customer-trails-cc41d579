import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { saveNocVisibility } from "@/lib/noc.functions";
import type { NocStation } from "@/lib/noc";

export function NocVisibilitySettings({ stations, pw }: { stations: NocStation[]; pw: string }) {
  const save = useServerFn(saveNocVisibility);
  const qc = useQueryClient();
  const [chosen, setChosen] = useState("");
  const [hidden, setHidden] = useState(false);
  const [message, setMessage] = useState("");
  const mutation = useMutation({
    mutationFn: () => save({ data: { systemId: chosen, hidden, pw } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["noc"] });
      setMessage(hidden ? "تم إخفاء بطاقة المحطة" : "تم إظهار بطاقة المحطة");
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : "تعذر حفظ ظهور البطاقة"),
  });
  return (
    <section aria-label="ظهور بطاقات المحطات">
      <h2>ظهور بطاقات المحطات</h2>
      <form onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <label>
          محطة العرض
          <select aria-label="محطة العرض" value={chosen} disabled={mutation.isPending}
            onChange={(event) => {
              const station = stations.find((s) => s.id === event.target.value);
              setChosen(event.target.value);
              setHidden(station?.hidden ?? false);
              setMessage("");
            }}>
            <option value="">اختر محطة</option>
            {stations.map((station) => (
              <option key={station.id} value={station.id}>
                {station.name}{station.hidden ? " — مخفية" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="noc-check">
          <input type="checkbox" checked={hidden} disabled={!chosen || mutation.isPending}
            onChange={(event) => { setHidden(event.target.checked); setMessage(""); }} />
          إخفاء البطاقة من شاشة المحطات
        </label>
        <button type="submit" disabled={!chosen || mutation.isPending}>
          {mutation.isPending ? "جارٍ الحفظ..." : "حفظ ظهور البطاقة"}
        </button>
      </form>
      {message && <p role="status">{message}</p>}
      <p>الإخفاء يخص البطاقة فقط؛ تبقى القراءات والإجماليات محفوظة. لإعادتها اختر المحطة المخفية وألغِ الإخفاء ثم احفظ.</p>
    </section>
  );
}