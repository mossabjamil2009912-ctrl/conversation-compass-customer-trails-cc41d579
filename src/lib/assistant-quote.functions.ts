import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const talkQuote = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: z.string().uuid().optional(),
        text: z.string().max(2000).default(""),
        option: z.string().max(100).optional(),
        history: z
          .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) }))
          .max(16)
          .default([]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    const { assistantQuoteTurn } = await import("./assistant-quote.server");
    return assistantQuoteTurn(data.token, data.text, data.option, data.history);
  });
