import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
const schema = z.object({
  action: z.enum(["receive", "ready", "accepted", "failed"]),
  code: z.string().regex(/^ACT-[A-Z2-9]{10}$/),
  phone: z.string().max(30),
  inboundId: z.string().min(1).max(200),
  providerId: z.string().max(200).optional(),
  error: z.string().max(1000).optional(),
});
export const Route = createFileRoute("/api/public/assistant-study")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = Buffer.from(process.env["BOT_INGEST_SECRET"] ?? ""),
          got = Buffer.from(request.headers.get("x-bot-secret") ?? "");
        if (!expected.length || got.length !== expected.length || !timingSafeEqual(got, expected))
          return new Response("Unauthorized", { status: 401 });
        const raw = await request.text();
        if (raw.length > 8000) return new Response("Too large", { status: 413 });
        let input;
        try {
          input = schema.parse(JSON.parse(raw));
        } catch {
          return Response.json({ error: "طلب غير صالح" }, { status: 400 });
        }
        try {
          const { supabaseAdmin } = await import("@/lib/db.server");
          const { studyBotAction } = await import("@/lib/assistant-study-bot.server");
          return Response.json(await studyBotAction(supabaseAdmin, input), {
            headers: { "Cache-Control": "no-store" },
          });
        } catch (e) {
          console.error("Assistant study failed", e instanceof Error ? e.message : "unknown");
          return Response.json({ error: "تعذر معالجة طلب الدراسة" }, { status: 503 });
        }
      },
    },
  },
});
