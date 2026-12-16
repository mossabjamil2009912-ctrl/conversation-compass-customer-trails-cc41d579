import { createContext, useContext, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getNocEditAccess, unlockNocEditing, lockNocEditing } from "@/lib/noc-edit.functions";
import { useNocPresentationSaving } from "./NocPresentationSync";
const Context = createContext({ enabled: false });
const key = ["noc-edit-access"];
export function NocEditAccess({ children }: { children: ReactNode }) {
  const get = useServerFn(getNocEditAccess);
  const query = useQuery({ queryKey: key, queryFn: () => get(), refetchInterval: 15_000, retry: false, meta: { private: true }, gcTime: 0 });
  return <Context.Provider value={{ enabled: query.data?.enabled === true && !query.isError }}>{children}</Context.Provider>;
}
export const useNocEditAccess = () => useContext(Context);
export function NocEditSettings() {
  const { enabled } = useNocEditAccess();
  const saving = useNocPresentationSaving();
  const qc = useQueryClient();
  const unlock = useServerFn(unlockNocEditing), lock = useServerFn(lockNocEditing);
  const [asking, setAsking] = useState(false), [password, setPassword] = useState(""), [message, setMessage] = useState("");
  const mutation = useMutation({
    mutationFn: async () => enabled ? await lock() : await unlock({ data: { password } }),
    onSuccess: async (result) => {
      setPassword("");
      if (result.ok) {
        qc.setQueryData(key, { enabled: !enabled });
        setAsking(false);
        setMessage(enabled ? "تم قفل التعديل مع الاحتفاظ بجميع التغييرات" : "تم تفعيل مسؤول التعديل على هذا الجهاز");
      } else if ("message" in result) setMessage(result.message);
      await qc.invalidateQueries({ queryKey: key });
    },
    onError: () => { setPassword(""); setMessage("تعذر تفعيل التعديل؛ حاول مجددًا"); },
  });
  return <section aria-label="مسؤول التعديل">
    <h2>مسؤول التعديل</h2>
    <p>{enabled ? "التعديل مفعل على هذا الجهاز؛ التغييرات تحفظ لجميع الأجهزة." : "التعديلات الحالية محفوظة. الشاشة مقفلة ضد التعديل."}</p>
    <button type="button" aria-pressed={enabled} disabled={mutation.isPending || saving} onClick={() => {
      setMessage("");
      if (enabled) mutation.mutate(); else setAsking(true);
    }}>{enabled ? "قفل التعديل" : "تفعيل مسؤول التعديل"}</button>
    {asking && !enabled && <form aria-label="تفعيل مسؤول التعديل" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
      <label>رمز التعديل<input aria-label="رمز التعديل" type="password" autoComplete="current-password" value={password} maxLength={200} required onChange={(event) => setPassword(event.target.value)} /></label>
      <button type="submit" disabled={!password || mutation.isPending}>{mutation.isPending ? "جارٍ التحقق…" : "تفعيل التعديل"}</button>
      <button type="button" disabled={mutation.isPending} onClick={() => { setAsking(false); setPassword(""); setMessage(""); }}>إلغاء</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
