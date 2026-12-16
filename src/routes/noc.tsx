import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getNoc } from "@/lib/noc.functions";
import { NocWallboard } from "@/components/monitoring/NocWallboard";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/noc")({
  head: () => ({
    meta: [
      { title: "شاشة المحطات | ACTES NOC" },
      {
        name: "description",
        content: "شاشة المحطات لمراقبة المحطات والمدن والمنشآت الحيوية من القراءات المسجلة.",
      },
      { property: "og:title", content: "شاشة المحطات" },
      { property: "og:description", content: "مركز المراقبة الموحد لشبكة محطات أكتس." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: NocPage,
});
function NocPage() {
  const get = useServerFn(getNoc);
  const [initial, setInitial] = useState<Awaited<ReturnType<typeof getNoc>> | null>(null);
  const enter = useMutation({
    mutationFn: () => get({ data: {} }),
    onSuccess: setInitial,
  });
  const { mutate } = enter;
  useEffect(() => {
    mutate();
  }, [mutate]);
  if (initial) return <NocWallboard pw="" initial={initial} onLogout={() => history.back()} />;
  return (
    <main dir="rtl" className="noc-screen noc-gate">
      <div className="noc-panel">
        <span className="noc-eyebrow">ACTES NOC</span>
        <h1>شاشة المحطات</h1>
        {enter.isError ? (
          <>
            <p role="alert">تعذر تحميل المحطات؛ تحقق من الاتصال.</p>
            <Button onClick={() => mutate()}>إعادة المحاولة</Button>
          </>
        ) : (
          <p>جارٍ تحميل المحطات...</p>
        )}
        <Link to="/">الرجوع للرئيسية</Link>
      </div>
    </main>
  );
}
