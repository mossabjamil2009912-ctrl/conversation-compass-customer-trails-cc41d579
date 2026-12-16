import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";

export class AiError extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg);
  }
}

export async function askAI(opts: {
  instructions: string;
  input: string;
  schema?: { name: string; schema: Record<string, unknown> };
}): Promise<string> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: opts.instructions,
      input: opts.input,
      reasoning: { effort: "low" },
      ...(opts.schema
        ? {
            text: {
              format: {
                type: "json_schema" as const,
                name: opts.schema.name,
                strict: true,
                schema: opts.schema.schema,
              },
            },
          }
        : {}),
    });
    let out = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") out += event.delta;
    }
    return out.trim();
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("AI gateway failed", error.code, error.httpStatus, error.ids);
      throw new AiError(error.httpStatus ?? 500, "تعذر إكمال الإجابة");
    }
    throw error;
  }
}
