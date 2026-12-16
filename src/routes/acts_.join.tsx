import { createFileRoute } from "@tanstack/react-router";
import { JoinEngineers } from "@/components/EngineerForm";

export const Route = createFileRoute("/acts_/join")({
  head: () => ({
    meta: [
      { title: "ACTES — انضم إلى بوابة المهندسين" },
      {
        name: "description",
        content: "سجّل بياناتك المهنية أو عدّل طلب انضمامك إلى بوابة مهندسي أكتس.",
      },
      { property: "og:title", content: "ACTES — انضم إلى بوابة المهندسين" },
      {
        property: "og:description",
        content: "تسجيل المهندسين وتحديث طلبات الانضمام لدى أكتس.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: JoinEngineers,
});
