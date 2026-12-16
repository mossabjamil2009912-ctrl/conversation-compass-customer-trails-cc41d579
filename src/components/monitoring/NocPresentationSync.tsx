import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getNocPresentation, saveNocPresentation } from "@/lib/noc-presentation.functions";
import {
  defaultNocPresentation,
  mergeNocPresentation,
  remainingNocChanges,
  type NocPresentation,
  type NocPresentationPatch,
} from "@/lib/noc-presentation";
import { useNocEditAccess } from "./NocEditAccess";
const Context = createContext<{
  settings: NocPresentation;
  saving: boolean;
  status: ReactNode;
  patch: (patch: NocPresentationPatch) => void;
} | null>(null);
const key = ["noc-presentation"];
export function NocPresentationSync({ children }: { children: ReactNode }) {
  const { enabled } = useNocEditAccess();
  const get = useServerFn(getNocPresentation),
    save = useServerFn(saveNocPresentation),
    qc = useQueryClient();
  const query = useQuery({ queryKey: key, queryFn: () => get(), refetchInterval: 15000 });
  const [pending, setPending] = useState<NocPresentationPatch>({});
  const [retry, setRetry] = useState(0);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const mutation = useMutation({
    mutationFn: (patch: NocPresentationPatch) => save({ data: patch }),
    onSuccess: (_result, sent) => {
      qc.setQueryData<NocPresentationPatch>(key, (old) => ({ ...old, ...sent }));
      setPending((old) => remainingNocChanges(old, sent));
      void qc.invalidateQueries({ queryKey: key });
    },
  });
  const mutate = mutation.mutate;
  useEffect(() => {
    if (!enabled || !query.isSuccess || mutation.isPending || mutation.isError || !Object.keys(pending).length)
      return;
    const timer = setTimeout(() => mutate(pendingRef.current), 300);
    return () => clearTimeout(timer);
  }, [enabled, pending, query.isSuccess, mutation.isPending, mutation.isError, mutate, retry]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void qc.invalidateQueries({ queryKey: key }), 100);
    };
    const channel = supabase
      .channel(`noc-presentation-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "noc_presentations",
          filter: "id=eq.wallboard",
        },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [qc]);
  const patch = useCallback(
    (value: NocPresentationPatch) => {
      if (enabled && query.isSuccess) setPending((old) => ({ ...old, ...value }));
    },
    [enabled, query.isSuccess],
  );
  useEffect(() => { if (!enabled) setPending({}); }, [enabled]);
  const settings = mergeNocPresentation(query.data ?? {}, pending);
  const status = (
      <p role="status" style={{ color: "var(--foreground)", background: "var(--background)", margin: 0, fontSize: 12, textAlign: "center" }}>
        {query.isPending
          ? "جارٍ تحميل إعدادات العرض المشتركة…"
          : query.isError
            ? "تعذر تحميل إعدادات العرض المشتركة"
            : mutation.isError
              ? "تعذر حفظ التعديلات؛ لم تُرسل للأجهزة الأخرى"
              : mutation.isPending || Object.keys(pending).length
                ? "جارٍ حفظ التعديلات لجميع الأجهزة…"
                : "إعدادات العرض مشتركة بين جميع الأجهزة"}
        {(query.isError || mutation.isError) && (
          <button
            type="button"
            onClick={() => {
              mutation.reset();
              setRetry((n) => n + 1);
              void query.refetch();
            }}
          >
            إعادة محاولة مزامنة العرض
          </button>
        )}
      </p>
  );
  return (
    <Context.Provider value={{ settings, patch, status, saving: mutation.isPending || Object.keys(pending).length > 0 }}>
      {children}
    </Context.Provider>
  );
}
export function useNocPresentationValue<K extends keyof NocPresentation>(
  key: K,
): [NocPresentation[K], (value: SetStateAction<NocPresentation[K]>) => void] {
  const context = useContext(Context);
  const [local, setLocal] = useState(defaultNocPresentation[key]);
  const current = context?.settings[key] ?? local;
  const currentRef = useRef(current);
  currentRef.current = current;
  const patch = context?.patch;
  const set = useCallback(
    (value: SetStateAction<NocPresentation[K]>) => {
      const next =
        typeof value === "function"
          ? (value as (old: NocPresentation[K]) => NocPresentation[K])(currentRef.current)
          : value;
      currentRef.current = next;
      if (patch) patch({ [key]: next });
      else setLocal(next);
    },
    [key, patch],
  );
  return [current, set];
}

export function useNocPresentationSaving() { return useContext(Context)?.saving ?? false; }

export function NocPresentationStatus() { return useContext(Context)?.status ?? null; }
