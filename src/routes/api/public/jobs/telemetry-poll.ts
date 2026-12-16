import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Scheduled every 4 minutes; an atomic 7-minute reservation admits one poll every 8 minutes.
export const Route = createFileRoute("/api/public/jobs/telemetry-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { pollAll } = await import("@/lib/telemetry/poll.server");
        return Response.json(await pollAll());
      },
    },
  },
});
